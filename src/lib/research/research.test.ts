import { test } from "node:test";
import assert from "node:assert/strict";
import { extractIssns, isValidIssn, looksLikeIssn, normalizeDoi, normalizeIssn } from "./issn";
import { parseCsv, rowsToObjects, toCsv } from "./csv";
import { detectImportKind, mapScopusRow, mapSjrRow } from "./import";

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
