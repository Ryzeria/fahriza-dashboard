import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <span className="grid size-12 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Compass className="size-6" />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold">Halaman tidak ditemukan</h1>
          <p className="text-sm text-muted-foreground">Alamat yang kamu buka tidak ada atau sudah dipindahkan.</p>
        </div>
        <Button asChild>
          <Link href="/">Kembali ke beranda</Link>
        </Button>
      </div>
    </main>
  );
}
