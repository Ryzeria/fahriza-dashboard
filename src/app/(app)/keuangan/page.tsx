import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Keuangan Pribadi" };

export default function KeuanganPage() {
  return (
    <ModulePlaceholder
      icon={Wallet}
      title="Keuangan Pribadi"
      description="Pemasukan, pengeluaran, anggaran, dan arus kas."
      stage={7}
      features={[
        "Akun (tunai, bank, e-wallet)",
        "Kategori pemasukan dan pengeluaran",
        "Anggaran bulanan per kategori",
        "Grafik arus kas",
        "Impor dan ekspor CSV",
      ]}
    />
  );
}
