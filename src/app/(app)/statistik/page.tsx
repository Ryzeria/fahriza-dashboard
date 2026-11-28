import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Statistik" };

export default function StatistikPage() {
  return (
    <ModulePlaceholder
      icon={BarChart3}
      title="Statistik"
      description="Ringkasan gabungan lintas modul."
      stage={8}
      features={["Produktivitas dan waktu fokus", "Konsistensi habit", "Progres riset", "Tren kesehatan dan keuangan"]}
    />
  );
}
