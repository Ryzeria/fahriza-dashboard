import { WifiOff } from "lucide-react";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <span className="grid size-12 place-items-center rounded-xl bg-accent text-accent-foreground">
          <WifiOff className="size-6" />
        </span>
        <h1 className="text-xl font-bold">Sedang offline</h1>
        <p className="text-sm text-muted-foreground">
          Koneksi internet terputus. Data pribadimu tidak disimpan di perangkat, jadi sambungkan kembali internet lalu
          muat ulang halaman.
        </p>
      </div>
    </main>
  );
}
