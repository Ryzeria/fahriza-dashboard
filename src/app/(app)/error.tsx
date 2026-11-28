"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Terjadi kesalahan</h2>
        <p className="text-sm text-muted-foreground">
          Halaman ini gagal dimuat. Coba muat ulang. Jika masalah berlanjut, periksa koneksi ke Supabase.
        </p>
        {error.digest && <p className="font-mono text-xs text-muted-foreground">Kode: {error.digest}</p>}
      </div>
      <Button onClick={reset}>
        <RotateCcw /> Coba lagi
      </Button>
    </div>
  );
}
