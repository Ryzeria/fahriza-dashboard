/**
 * Rentang acuan umum untuk hasil cek darah mandiri (mg/dL) beserta sumbernya.
 * Ini catatan pribadi untuk dipantau dan ditunjukkan ke dokter, bukan alat diagnosis.
 * Hasil alat pribadi (darah kapiler) bisa berbeda dari pemeriksaan laboratorium (plasma vena).
 */

export type CheckKind = "glucose" | "cholesterol" | "uric_acid";
export type GlucoseContext = "fasting" | "random" | "post_meal_2h";
export type Sex = "male" | "female";

export const KIND_LABELS: Record<CheckKind, string> = {
  glucose: "Gula darah",
  cholesterol: "Kolesterol total",
  uric_acid: "Asam urat",
};

export const CONTEXT_LABELS: Record<GlucoseContext, string> = {
  fasting: "Puasa",
  random: "Sewaktu",
  post_meal_2h: "2 jam setelah makan",
};

export type Source = { label: string; url: string };

export const SOURCES: Record<"ada" | "ncep" | "kemenkes", Source> = {
  ada: {
    label: "American Diabetes Association, Standards of Care in Diabetes 2026, bagian 2 (Diagnosis and Classification of Diabetes)",
    url: "https://doi.org/10.2337/dc26-S002",
  },
  ncep: {
    label: "NHLBI National Cholesterol Education Program, ATP III Guidelines At-A-Glance",
    url: "https://www.nhlbi.nih.gov/files/docs/guidelines/atglance.pdf",
  },
  kemenkes: {
    label: "Kementerian Kesehatan RI, kadar asam urat normal (dikutip detikHealth, 3 April 2023)",
    url: "https://health.detik.com/berita-detikhealth/d-6653812/perlu-tahu-segini-kadar-asam-urat-normal-pria-dan-wanita",
  },
};

export type Level = "low" | "normal" | "borderline" | "high";
export type Band = { level: Level; label: string; min?: number; max?: number };
export type Reference = { bands: Band[]; summary: string; source: Source };

/** Batas: min inklusif, max eksklusif. */
export function reference(kind: CheckKind, ctx: GlucoseContext | null, sex: Sex | null): Reference {
  if (kind === "glucose") {
    const low: Band = { level: "low", label: "Rendah (hipoglikemia)", max: 70 };
    if (ctx === "fasting")
      return {
        bands: [low, { level: "normal", label: "Normal", min: 70, max: 100 }, { level: "borderline", label: "Prediabetes", min: 100, max: 126 }, { level: "high", label: "Rentang diabetes", min: 126 }],
        summary: "Puasa: normal < 100, prediabetes 100-125, rentang diabetes >= 126 mg/dL; < 70 tergolong rendah.",
        source: SOURCES.ada,
      };
    if (ctx === "post_meal_2h")
      return {
        bands: [low, { level: "normal", label: "Normal", min: 70, max: 140 }, { level: "borderline", label: "Prediabetes", min: 140, max: 200 }, { level: "high", label: "Rentang diabetes", min: 200 }],
        summary: "2 jam setelah makan (acuan TTGO 75 g): normal < 140, prediabetes 140-199, rentang diabetes >= 200 mg/dL.",
        source: SOURCES.ada,
      };
    return {
      bands: [low, { level: "normal", label: "Di bawah batas diabetes", min: 70, max: 200 }, { level: "high", label: "Tinggi (>= 200)", min: 200 }],
      summary: "Sewaktu: >= 200 mg/dL disertai gejala klasik masuk kriteria diabetes; < 70 tergolong rendah.",
      source: SOURCES.ada,
    };
  }
  if (kind === "cholesterol")
    return {
      bands: [
        { level: "normal", label: "Diinginkan", max: 200 },
        { level: "borderline", label: "Batas tinggi", min: 200, max: 240 },
        { level: "high", label: "Tinggi", min: 240 },
      ],
      summary: "Kolesterol total: diinginkan < 200, batas tinggi 200-239, tinggi >= 240 mg/dL.",
      source: SOURCES.ncep,
    };
  const [lo, hi] = sex === "female" ? [2.4, 6.0] : [3.4, 7.0];
  return {
    bands: [
      { level: "low", label: "Di bawah rentang", max: lo },
      { level: "normal", label: "Normal", min: lo, max: hi + 0.05 },
      { level: "high", label: "Tinggi (hiperurisemia)", min: hi + 0.05 },
    ],
    summary: sex
      ? `Asam urat ${sex === "female" ? "perempuan" : "laki-laki"}: ${lo.toLocaleString("id-ID")}-${hi.toLocaleString("id-ID")} mg/dL.`
      : "Asam urat: laki-laki 3,4-7,0 mg/dL, perempuan 2,4-6,0 mg/dL. Isi jenis kelamin di Pengaturan agar rentang yang tepat dipakai (sementara memakai rentang laki-laki).",
    source: SOURCES.kemenkes,
  };
}

export function classify(kind: CheckKind, value: number, ctx: GlucoseContext | null, sex: Sex | null): Band {
  const ref = reference(kind, ctx, sex);
  return ref.bands.find((b) => (b.min == null || value >= b.min) && (b.max == null || value < b.max)) ?? ref.bands[ref.bands.length - 1];
}

export type CheckRow = { kind: string; value_mg_dl: number | string; glucose_context: string | null; measured_at: string };

/** Ringkasan per parameter (dan per kondisi untuk gula darah). */
export function summarize(rows: CheckRow[], sex: Sex | null) {
  const groups = new Map<string, CheckRow[]>();
  for (const r of rows) {
    const key = r.kind === "glucose" ? `glucose:${r.glucose_context}` : r.kind;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.entries()].map(([key, list]) => {
    const sorted = [...list].sort((a, b) => a.measured_at.localeCompare(b.measured_at));
    const values = sorted.map((r) => Number(r.value_mg_dl));
    const [kind, ctx] = key.split(":") as [CheckKind, GlucoseContext | undefined];
    const outOfRange = sorted.filter((r) => classify(kind, Number(r.value_mg_dl), (ctx ?? null) as GlucoseContext | null, sex).level !== "normal").length;
    return {
      key,
      kind,
      context: (ctx ?? null) as GlucoseContext | null,
      count: values.length,
      min: Math.min(...values),
      max: Math.max(...values),
      avg: Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10,
      latest: sorted.at(-1)!,
      outOfRange,
    };
  });
}

export const DISCLAIMER =
  "Catatan pribadi dari alat cek mandiri, bukan diagnosis. Hasil alat pribadi bisa berbeda dari laboratorium. Konsultasikan hasil yang di luar rentang atau keluhan apa pun dengan dokter.";

/** Varian Badge per tingkat. */
export const LEVEL_TONE: Record<Level, "success" | "warning" | "destructive" | "info"> = {
  normal: "success",
  borderline: "warning",
  high: "destructive",
  low: "info",
};
