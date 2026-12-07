"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Globe, Info, Loader2, Search, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";
import { nutrientsForQuantity } from "@/lib/health/calculations";
import { MEAL_LABELS, MEAL_TYPES, type FoodCandidate, type MealType } from "@/lib/health/food-parsing";
import type { Row } from "@/lib/supabase/types";
import { deleteFood, logMeal, saveCustomFood, searchFoodsOnline, searchLocalFoods, toggleFavorite } from "./actions";

type Food = Row<"foods">;

type Picked =
  | { kind: "local"; food: Food }
  | { kind: "online"; candidate: FoodCandidate };

function per100Of(p: Picked) {
  if (p.kind === "online") return p.candidate.per100;
  const f = p.food;
  return {
    kcal: Number(f.kcal_per_100g),
    protein: Number(f.protein_per_100g),
    carbs: Number(f.carbs_per_100g),
    fat: Number(f.fat_per_100g),
  };
}

const SOURCE_LABEL: Record<string, string> = { usda: "USDA", off: "Open Food Facts", custom: "Kustom" };

function Macro({ label, value, unit = "g" }: { label: string; value: number; unit?: string }) {
  return (
    <div className="flex flex-col items-center rounded-lg bg-muted/50 px-2 py-1.5">
      <span className="tabular text-sm font-semibold">
        {formatNumber(value, 1)}
        <span className="text-xs font-normal text-muted-foreground"> {unit}</span>
      </span>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

export function FoodDialog({
  open,
  onOpenChange,
  date,
  defaultMeal,
  recentFoods,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  date: string;
  defaultMeal: MealType;
  recentFoods: Food[];
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const [query, setQuery] = React.useState("");
  const [local, setLocal] = React.useState<Food[]>(recentFoods);
  const [online, setOnline] = React.useState<FoodCandidate[]>([]);
  const [notices, setNotices] = React.useState<string[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [picked, setPicked] = React.useState<Picked | null>(null);
  const [quantity, setQuantity] = React.useState("100");
  const [meal, setMeal] = React.useState<MealType>(defaultMeal);
  const [custom, setCustom] = React.useState({
    name: "",
    brand: "",
    serving_size_g: "100",
    serving_label: "",
    kcal_per_100g: "",
    protein_per_100g: "",
    carbs_per_100g: "",
    fat_per_100g: "",
  });

  // Pencarian lokal dengan debounce: tanpa kuota API.
  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const handle = window.setTimeout(async () => {
      const res = await searchLocalFoods(q);
      if (res.ok) setLocal(res.data ?? []);
    }, 350);
    return () => window.clearTimeout(handle);
  }, [query]);

  const runOnline = async () => {
    const q = query.trim();
    if (q.length < 3) return void toast.error("Ketik minimal 3 huruf");
    setSearching(true);
    const res = await searchFoodsOnline(q);
    setSearching(false);
    if (!res.ok) return void toast.error(res.error);
    setOnline(res.data!.results);
    setNotices(res.data!.notices);
    if (!res.data!.results.length) toast.info("Tidak ada hasil dari USDA maupun Open Food Facts");
  };

  const pick = (p: Picked) => {
    setPicked(p);
    const serving = p.kind === "local" ? Number(p.food.serving_size_g) : p.candidate.servingSizeG;
    setQuantity(String(serving || 100));
  };

  const qty = Number(quantity) || 0;
  const preview = picked && qty > 0 ? nutrientsForQuantity(per100Of(picked), qty) : null;

  const save = () =>
    startTransition(async () => {
      if (!picked) return;
      const res = await logMeal(
        picked.kind === "local" ? { foodId: picked.food.id } : { candidate: picked.candidate },
        { log_date: date, meal_type: meal, quantity_g: quantity },
      );
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${MEAL_LABELS[meal]}: makanan dicatat`);
      onOpenChange(false);
      router.refresh();
    });

  const saveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCustomFood(null, { ...custom, fiber_per_100g: null, sugar_per_100g: null, sodium_mg_per_100g: null });
      if (!res.ok) return void toast.error(res.error);
      const r = await searchLocalFoods(custom.name);
      const food = r.ok ? r.data?.find((f) => f.id === res.data!.id) : undefined;
      toast.success("Makanan kustom disimpan");
      if (food) pick({ kind: "local", food });
    });
  };

  const favorite = (f: Food) =>
    startTransition(async () => {
      const res = await toggleFavorite(f.id, !f.favorite);
      if (!res.ok) return void toast.error(res.error);
      setLocal((list) => list.map((x) => (x.id === f.id ? { ...x, favorite: !f.favorite } : x)));
    });

  const removeFood = async (f: Food) => {
    const ok = await confirm({
      title: `Hapus ${f.name} dari daftar makanan?`,
      description: "Catatan makan yang sudah ada tetap tersimpan.",
      confirmLabel: "Hapus",
    });
    if (!ok) return;
    const res = await deleteFood(f.id);
    if (!res.ok) return void toast.error(res.error);
    setLocal((list) => list.filter((x) => x.id !== f.id));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{picked ? "Catat makanan" : "Tambah makanan"}</DialogTitle>
          <DialogDescription>
            Cari di daftar makanan sendiri dulu. Pencarian online (USDA dan Open Food Facts) hanya berjalan saat tombol
            ditekan atau Enter, dan hasilnya disimpan di cache.
          </DialogDescription>
        </DialogHeader>

        {picked ? (
          <div className="flex flex-col gap-4">
            <Button variant="ghost" size="sm" className="w-fit" onClick={() => setPicked(null)}>
              <ArrowLeft /> Kembali
            </Button>
            <div>
              <p className="font-medium">{picked.kind === "local" ? picked.food.name : picked.candidate.name}</p>
              <p className="text-sm text-muted-foreground">
                {(picked.kind === "local" ? picked.food.brand : picked.candidate.brand) ?? ""}{" "}
                {formatNumber(per100Of(picked).kcal)} kkal per 100 g
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="f-qty">Jumlah (gram)</Label>
                <Input id="f-qty" type="number" min={1} step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} autoFocus />
                {(picked.kind === "local" ? picked.food.serving_label : picked.candidate.servingLabel) && (
                  <p className="text-xs text-muted-foreground">
                    Takaran saji: {picked.kind === "local" ? picked.food.serving_label : picked.candidate.servingLabel}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="f-meal">Waktu makan</Label>
                <Select value={meal} onValueChange={(v) => setMeal(v as MealType)}>
                  <SelectTrigger id="f-meal">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MEAL_TYPES.map((m) => (
                      <SelectItem key={m} value={m}>
                        {MEAL_LABELS[m]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {preview && (
              <div className="grid grid-cols-4 gap-2">
                <Macro label="Kalori" value={preview.kcal} unit="kkal" />
                <Macro label="Protein" value={preview.protein} />
                <Macro label="Karbo" value={preview.carbs} />
                <Macro label="Lemak" value={preview.fat} />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              <Button onClick={save} disabled={pending || qty <= 0}>
                {pending && <Loader2 className="animate-spin" />}
                Catat
              </Button>
            </div>
          </div>
        ) : (
          <Tabs defaultValue="cari">
            <TabsList>
              <TabsTrigger value="cari">Cari</TabsTrigger>
              <TabsTrigger value="kustom">Makanan kustom</TabsTrigger>
            </TabsList>
            <TabsContent value="cari" className="flex flex-col gap-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      if (e.target.value.trim().length < 2) setLocal(recentFoods);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void runOnline();
                      }
                    }}
                    placeholder="Nama makanan, merek, atau barcode"
                    className="pl-9"
                    aria-label="Cari makanan"
                    autoFocus
                  />
                </div>
                <Button variant="outline" onClick={runOnline} disabled={searching || query.trim().length < 3}>
                  {searching ? <Loader2 className="animate-spin" /> : <Globe />}
                  Cari online
                </Button>
              </div>

              <section className="flex flex-col gap-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  {query.trim().length >= 2 ? "Daftar makanan saya" : "Favorit dan terakhir dipakai"}
                </p>
                {local.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-3 text-center text-sm text-muted-foreground">
                    Belum ada. Cari online atau buat makanan kustom.
                  </p>
                ) : (
                  <ul className="flex flex-col divide-y rounded-lg border">
                    {local.map((f) => (
                      <li key={f.id} className="flex items-center gap-2 px-3 py-2">
                        <button type="button" onClick={() => pick({ kind: "local", food: f })} className="min-w-0 flex-1 text-left">
                          <span className="block truncate text-sm font-medium">{f.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[f.brand, `${formatNumber(Number(f.kcal_per_100g))} kkal/100 g`].filter(Boolean).join(" · ")}
                          </span>
                        </button>
                        <Badge variant="soft">{SOURCE_LABEL[f.source] ?? f.source}</Badge>
                        <Button variant="ghost" size="icon-sm" onClick={() => favorite(f)} aria-label={f.favorite ? "Hapus dari favorit" : "Jadikan favorit"}>
                          <Star className={cn(f.favorite && "fill-warning text-warning")} />
                        </Button>
                        <Button variant="ghost" size="icon-sm" onClick={() => removeFood(f)} aria-label="Hapus dari daftar">
                          <Trash2 />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {notices.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {notices.map((n, i) => (
                    <li key={i} className="flex items-start gap-2 rounded-lg bg-info/10 px-3 py-2 text-xs">
                      <Info className="mt-0.5 size-3.5 shrink-0 text-info" />
                      {n}
                    </li>
                  ))}
                </ul>
              )}

              {online.length > 0 && (
                <section className="flex flex-col gap-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Hasil online</p>
                  <ul className="flex max-h-80 flex-col divide-y overflow-y-auto rounded-lg border">
                    {online.map((c) => (
                      <li key={`${c.source}-${c.externalId}`}>
                        <button
                          type="button"
                          onClick={() => pick({ kind: "online", candidate: c })}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-accent"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{c.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {[c.brand, `${formatNumber(c.per100.kcal)} kkal/100 g`, `P ${formatNumber(c.per100.protein, 1)} g`].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          <Badge variant="soft">{SOURCE_LABEL[c.source]}</Badge>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </TabsContent>

            <TabsContent value="kustom">
              <form onSubmit={saveCustom} className="grid gap-4 sm:grid-cols-4">
                <div className="flex flex-col gap-2 sm:col-span-3">
                  <Label htmlFor="cf-name">Nama makanan</Label>
                  <Input id="cf-name" value={custom.name} onChange={(e) => setCustom((c) => ({ ...c, name: e.target.value }))} required maxLength={300} placeholder="Nasi pecel" />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="cf-serving">Takaran saji (g)</Label>
                  <Input id="cf-serving" type="number" min={1} value={custom.serving_size_g} onChange={(e) => setCustom((c) => ({ ...c, serving_size_g: e.target.value }))} />
                </div>
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label htmlFor="cf-brand">Merek / sumber</Label>
                  <Input id="cf-brand" value={custom.brand} onChange={(e) => setCustom((c) => ({ ...c, brand: e.target.value }))} maxLength={200} />
                </div>
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label htmlFor="cf-label">Keterangan takaran</Label>
                  <Input id="cf-label" value={custom.serving_label} onChange={(e) => setCustom((c) => ({ ...c, serving_label: e.target.value }))} maxLength={100} placeholder="1 piring" />
                </div>
                {(
                  [
                    ["kcal_per_100g", "Kalori / 100 g (kkal)"],
                    ["protein_per_100g", "Protein / 100 g"],
                    ["carbs_per_100g", "Karbohidrat / 100 g"],
                    ["fat_per_100g", "Lemak / 100 g"],
                  ] as const
                ).map(([k, label]) => (
                  <div key={k} className="flex flex-col gap-2">
                    <Label htmlFor={`cf-${k}`}>{label}</Label>
                    <Input
                      id={`cf-${k}`}
                      type="number"
                      min={0}
                      step="0.1"
                      required={k === "kcal_per_100g"}
                      value={custom[k]}
                      onChange={(e) => setCustom((c) => ({ ...c, [k]: e.target.value }))}
                    />
                  </div>
                ))}
                <div className="flex justify-end sm:col-span-4">
                  <Button type="submit" disabled={pending}>
                    {pending && <Loader2 className="animate-spin" />}
                    Simpan lalu catat
                  </Button>
                </div>
              </form>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
