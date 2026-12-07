import { test } from "node:test";
import assert from "node:assert/strict";
import { extractIssns, isValidIssn, looksLikeIssn, normalizeDoi, normalizeIssn } from "./issn";
import { parseCsv, rowsToObjects, toCsv } from "./csv";
import {
  coverageEndYear,
  dedupeByIssn,
  detectImportKind,
  detectSjrYear,
  mapScopusRow,
  mapSjrRow,
  parseCategories,
} from "./import";
import {
  authorsToText,
  filterPapers,
  manuscriptPath,
  nonScopusGate,
  paperStats,
  parseAuthors,
  shortAuthors,
  sortPapers,
  toAuthors,
} from "./papers";

test("Normalisasi dan validasi ISSN", () => {
  assert.equal(normalizeIssn("03787753"), "0378-7753");
  assert.equal(normalizeIssn("2049-3630"), "2049-3630");
  assert.equal(normalizeIssn("12345"), null);
  assert.equal(isValidIssn("0378-5955"), true);
  assert.equal(isValidIssn("2049-3630"), true);
  assert.equal(isValidIssn("0378-5954"), false);
  assert.equal(looksLikeIssn("1234-567x"), true);
  assert.deepEqual(extractIssns("15424863, 00079235"), ["1542-4863", "0007-9235"]);
});

test("Normalisasi DOI", () => {
  assert.equal(normalizeDoi("https://doi.org/10.1016/j.jag.2023.103456"), "10.1016/j.jag.2023.103456");
  assert.equal(normalizeDoi("doi: 10.3390/rs15010001"), "10.3390/rs15010001");
  assert.equal(normalizeDoi("bukan doi"), null);
});

test("Parser CSV dengan titik koma, kutipan, dan BOM", () => {
  const text = '﻿Rank;Title;Issn;SJR\r\n1;"Remote; Sensing";"15424863, 00079235";"12,345"\r\n2;"Kutip ""ganda""";20493630;1,5\r\n';
  const rows = parseCsv(text);
  assert.equal(rows.length, 3);
  assert.equal(rows[1][1], "Remote; Sensing");
  assert.equal(rows[2][1], 'Kutip "ganda"');
  const objs = rowsToObjects(rows);
  assert.equal(objs[0].SJR, "12,345");
});

test("Ekspor CSV memberi kutipan bila perlu", () => {
  assert.equal(toCsv([["a", 'b"c', "d,e"], [1, null, true]]), 'a,"b""c","d,e"\r\n1,,true');
});

test("Pemetaan baris SJR", () => {
  const header = ["Rank", "Sourceid", "Title", "Type", "Issn", "SJR", "SJR Best Quartile", "H index", "Publisher", "Categories"];
  assert.equal(detectImportKind(header), "sjr");
  const rec = mapSjrRow(
    {
      Rank: "1",
      Sourceid: "28773",
      Title: "Remote Sensing of Environment",
      Type: "journal",
      Issn: "00344257, 18790704",
      SJR: "3,522",
      "SJR Best Quartile": "Q1",
      "H index": "381",
      Publisher: "Elsevier Inc.",
      Categories: "Geology (Q1)",
    },
    2024,
  );
  assert.deepEqual(
    { issn: rec?.issn, eissn: rec?.eissn, q: rec?.sjr_quartile, sjr: rec?.sjr_score, h: rec?.h_index },
    { issn: "0034-4257", eissn: "1879-0704", q: "Q1", sjr: 3.522, h: 381 },
  );
});

test("Pemetaan baris Scopus Source List", () => {
  const header = ["Sourcerecord ID", "Source Title", "Print-ISSN", "E-ISSN", "Active or Inactive", "Coverage", "Publisher"];
  assert.equal(detectImportKind(header), "scopus");
  const rec = mapScopusRow({
    "Sourcerecord ID": "12345",
    "Source Title": "Jurnal Contoh",
    "Print-ISSN": "20493630",
    "E-ISSN": "",
    "Active or Inactive": "Active",
    Coverage: "2015-2025",
    Publisher: "Penerbit",
  });
  assert.equal(rec?.issn, "2049-3630");
  assert.equal(rec?.scopus_indexed, true);
  assert.equal(rec?.scopus_status, "active");
  const inactive = mapScopusRow({ "Source Title": "Lama", "Print-ISSN": "03785955", "Active or Inactive": "Inactive" });
  assert.equal(inactive?.scopus_indexed, false);
});

test("Penulis dari teks: satu per baris, tanda * untuk corresponding", () => {
  const list = parseAuthors("Achmad Fahriza*\nDanar Guruh Pratomo; \n  ");
  assert.deepEqual(list, [{ name: "Achmad Fahriza", corresponding: true }, { name: "Danar Guruh Pratomo" }]);
  assert.equal(authorsToText(list), "Achmad Fahriza*\nDanar Guruh Pratomo");
  assert.equal(shortAuthors([{ name: "A" }, { name: "B" }, { name: "C" }]), "A, B, dkk.");
  assert.deepEqual(toAuthors(["X", { name: "Y" }, 3, null]), [{ name: "X" }, { name: "Y" }]);
});

test("Gerbang jurnal non-Scopus mengikuti kebijakan", () => {
  assert.deepEqual(nonScopusGate(true, "block", false), { allowed: true });
  assert.deepEqual(nonScopusGate(null, "block", false), { allowed: true });
  assert.deepEqual(nonScopusGate(false, "warn", false), { allowed: false, reason: "needs_confirmation" });
  assert.deepEqual(nonScopusGate(false, "warn", true), { allowed: true });
  assert.deepEqual(nonScopusGate(false, "block", true), { allowed: false, reason: "blocked" });
});

test("Filter, urutan, dan statistik paper", () => {
  const base = { journal_name: null, field: null, target_date: null, authors: [], doi: null, open_access: null };
  const papers = [
    { ...base, id: "1", title: "Heave correction", status: "under_review", quartile: "Q2", scopus_indexed: true, target_date: "2027-01-10" },
    { ...base, id: "2", title: "Seamount habitat", status: "published", quartile: "Q1", scopus_indexed: true, open_access: true },
    { ...base, id: "3", title: "Tsunami game", status: "writing", quartile: null, scopus_indexed: false, target_date: "2026-12-20" },
    { ...base, id: "4", title: "Rejected one", status: "rejected", quartile: "Q3", scopus_indexed: null },
  ];
  assert.deepEqual(filterPapers(papers, { q: "seamount" }).map((p) => p.id), ["2"]);
  assert.deepEqual(filterPapers(papers, { status: "active" }).map((p) => p.id), ["1", "3"]);
  assert.deepEqual(filterPapers(papers, { quartile: "none" }).map((p) => p.id), ["3"]);
  assert.deepEqual(filterPapers(papers, { scopus: "not_indexed" }).map((p) => p.id), ["3"]);
  assert.deepEqual(filterPapers(papers, { oa: "yes" }).map((p) => p.id), ["2"]);
  assert.deepEqual(sortPapers(papers, "target_date", "asc").map((p) => p.id), ["3", "1", "2", "4"]);
  assert.deepEqual(sortPapers(papers, "status", "asc").map((p) => p.id), ["3", "1", "4", "2"]);
  const s = paperStats(papers);
  assert.equal(s.total, 4);
  assert.equal(s.inProgress, 2);
  assert.equal(s.underReview, 1);
  assert.equal(s.acceptanceRate, 0.5);
  assert.equal(s.nonScopus, 1);
  assert.equal(s.q1q2, 2);
});

test("Path naskah aman untuk Storage", () => {
  assert.equal(
    manuscriptPath("u1", "p1", "Draft Final (v2).DOCX", 1700000000000),
    "u1/p1/1700000000000-Draft-Final-v2.docx",
  );
  assert.equal(manuscriptPath("u1", "p1", "...", 1), "u1/p1/1-naskah");
});

test("Baris asli SCImago 2025: titik koma, desimal koma, dua ISSN, kolom Publisher ganda", () => {
  const text =
    "﻿Rank;Sourceid;Title;Type;Issn;Publisher;Open Access;Open Access Diamond;SJR;SJR Best Quartile;H index;Total Docs. (2025);Total Docs. (3years);Total Refs.;Total Citations (3years);Citable Docs. (3years);Citations / Doc. (2years);Ref. / Doc.;%Female;Overton;Country;Region;Publisher;Coverage;Categories;Areas\n" +
    '1;28773;"Ca-A Cancer Journal for Clinicians";journal;"15424863, 00079235";"John Wiley and Sons Inc";No;No;104,065;Q1;236;48;127;4331;29333;76;285,55;90,23;46,34;2;United States;Northern America;"John Wiley and Sons Inc";"1950-2026";"Hematology (Q1); Oncology (Q1)";"Medicine"\n' +
    '9;1;"Tanpa ISSN";journal;"-";"X";Yes;Yes;1,0;-;1;1;1;1;1;1;1;1;1;1;Indonesia;Asiatic Region;"X";"2020-2021";"A";"B"\n';
  const rows = parseCsv(text);
  assert.equal(detectImportKind(rows[0]), "sjr");
  assert.equal(detectSjrYear(rows[0]), 2025);
  const objs = rowsToObjects(rows);
  const rec = mapSjrRow(objs[0], 2025);
  assert.equal(rec?.issn, "1542-4863");
  assert.equal(rec?.eissn, "0007-9235");
  assert.equal(rec?.sjr_score, 104.065);
  assert.equal(rec?.h_index, 236);
  assert.equal(rec?.open_access, false);
  assert.equal(rec?.publisher, "John Wiley and Sons Inc");
  assert.equal(rec?.country, "United States");
  assert.equal(rec?.scopus_indexed, true);
  assert.equal(rec?.sjr_coverage, "1950-2026");
  assert.deepEqual(parseCategories(rec?.categories), [
    { name: "Hematology", quartile: "Q1" },
    { name: "Oncology", quartile: "Q1" },
  ]);
  assert.equal(mapSjrRow(objs[1], 2025), null);
  assert.equal(coverageEndYear("1999-2003, 2005-2024"), 2024);
  const a = mapSjrRow(objs[0], 2025)!;
  assert.equal(dedupeByIssn([a, { ...a, sjr_score: 1 }]).length, 1);
});
