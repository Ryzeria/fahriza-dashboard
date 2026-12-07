/** Menormalkan ISSN menjadi format "1234-567X". Mengembalikan null jika tidak valid. */
export function normalizeIssn(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const clean = raw.toUpperCase().replace(/[^0-9X]/g, "");
  if (clean.length !== 8) return null;
  if (clean.slice(0, 7).includes("X")) return null;
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}

/** Memeriksa digit kontrol ISSN (modulus 11). */
export function isValidIssn(raw: string | null | undefined): boolean {
  const issn = normalizeIssn(raw);
  if (!issn) return false;
  const digits = issn.replace("-", "");
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += Number(digits[i]) * (8 - i);
  const check = (11 - (sum % 11)) % 11;
  const expected = check === 10 ? "X" : String(check);
  return digits[7] === expected;
}

/** Mengambil semua ISSN yang ada di sebuah teks (misal "15424863, 00079235"). */
export function extractIssns(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const matches = raw.toUpperCase().match(/\d{4}-?\d{3}[\dX]/g) ?? [];
  return [...new Set(matches.map((m) => normalizeIssn(m)).filter((v): v is string => Boolean(v)))];
}

export function looksLikeIssn(q: string): boolean {
  return /^\s*\d{4}-?\d{3}[\dxX]\s*$/.test(q);
}

/** Menormalkan DOI: membuang prefiks URL dan spasi. */
export function normalizeDoi(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const doi = raw
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
  return /^10\.\d{4,9}\/\S+$/.test(doi) ? doi : null;
}
