import "server-only";
import { cachedCall, httpJson, reportedFromHeaders, serviceKey, type ApiOutcome } from "@/lib/api/client";
import { TTL } from "@/lib/api/services";
import { fromOffProduct, fromUsdaFood, type FoodCandidate, type OffProduct, type UsdaFood } from "./food-parsing";

type Opts = { force?: boolean };

/** Pencarian USDA FoodData Central (Foundation, SR Legacy, Survey, Branded). */
export function searchUsda(query: string, opts: Opts = {}): Promise<ApiOutcome<FoodCandidate[]>> {
  const q = query.trim().toLowerCase();
  return cachedCall<FoodCandidate[]>({
    service: "usda",
    cacheKey: `search:${q}`,
    ttlMs: TTL.foodSearch,
    force: opts.force,
    fetcher: async (key) => {
      const params = new URLSearchParams({ query: q, pageSize: "12", dataType: "Foundation,SR Legacy,Survey (FNDDS),Branded" });
      const { status, data, headers } = await httpJson<{ foods?: UsdaFood[] }>(
        `https://api.nal.usda.gov/fdc/v1/foods/search?${params}`,
        { headers: { "X-Api-Key": key ?? "" } },
      );
      const reported = reportedFromHeaders(headers);
      if (status !== 200 || !data) return { ok: false, status, error: `HTTP ${status}`, reported };
      return {
        ok: true,
        data: (data.foods ?? []).map(fromUsdaFood).filter((f): f is FoodCandidate => f !== null),
        reported,
      };
    },
  });
}

const OFF_FIELDS = "code,product_name,product_name_id,product_name_en,brands,nutriments,serving_size,serving_quantity";

/** Pencarian Open Food Facts (batas 10 per menit per IP). */
export function searchOff(query: string, opts: Opts = {}): Promise<ApiOutcome<FoodCandidate[]>> {
  const q = query.trim().toLowerCase();
  return cachedCall<FoodCandidate[]>({
    service: "off_search",
    cacheKey: `search:${q}`,
    ttlMs: TTL.foodSearch,
    force: opts.force,
    fetcher: async () => {
      const params = new URLSearchParams({
        search_terms: q,
        search_simple: "1",
        action: "process",
        json: "1",
        page_size: "12",
        fields: OFF_FIELDS,
      });
      const { status, data } = await httpJson<{ products?: OffProduct[] }>(`https://world.openfoodfacts.org/cgi/search.pl?${params}`);
      if (status !== 200 || !data) return { ok: false, status, error: `HTTP ${status}` };
      return { ok: true, data: (data.products ?? []).map(fromOffProduct).filter((f): f is FoodCandidate => f !== null) };
    },
  });
}

/** Produk Open Food Facts berdasarkan barcode. */
export function offByBarcode(code: string, opts: Opts = {}): Promise<ApiOutcome<FoodCandidate | null>> {
  return cachedCall<FoodCandidate | null>({
    service: "off_product",
    cacheKey: `product:${code}`,
    ttlMs: TTL.food,
    force: opts.force,
    fetcher: async () => {
      const { status, data } = await httpJson<{ status?: number; product?: OffProduct }>(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`,
      );
      if (status === 404) return { ok: true, data: null };
      if (status !== 200 || !data) return { ok: false, status, error: `HTTP ${status}` };
      return { ok: true, data: data.product ? fromOffProduct({ ...data.product, code }) : null };
    },
  });
}

export function usdaConfigured(): boolean {
  return Boolean(serviceKey("usda"));
}
