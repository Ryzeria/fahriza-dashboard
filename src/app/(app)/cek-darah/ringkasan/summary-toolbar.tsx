"use client";

import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toCsv } from "@/lib/research/csv";

export type CsvRow = (string | number)[];

export function SummaryToolbar({ rows, filename, days }: { rows: CsvRow[]; filename: string; days: number }) {
  const download = () => {
    const blob = new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button variant="ghost" asChild>
        <Link href="/cek-darah">
          <ArrowLeft /> Kembali
        </Link>
      </Button>
      <div className="flex rounded-lg border p-0.5 text-sm">
        {[30, 90, 180, 365].map((d) => (
          <Link key={d} href={`/cek-darah/ringkasan?d=${d}`} className={`rounded-md px-2.5 py-1 ${d === days ? "bg-accent font-medium" : "text-muted-foreground hover:text-foreground"}`}>
            {d} hari
          </Link>
        ))}
      </div>
      <span className="flex-1" />
      <Button variant="outline" onClick={download} disabled={rows.length <= 1}>
        <Download /> CSV
      </Button>
      <Button onClick={() => window.print()}>
        <Printer /> Cetak / PDF
      </Button>
    </div>
  );
}
