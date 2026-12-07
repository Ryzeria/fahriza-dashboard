import type { Metadata } from "next";
import { Repeat } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Habit Tracker" };

export default function HabitPage() {
  return (
    <ModulePlaceholder
      icon={Repeat}
      title="Habit Tracker"
      description="Kebiasaan harian atau mingguan dengan streak dan heatmap."
      stage={3}
      features={[
        "Habit harian dan mingguan dengan target hitungan",
        "Streak saat ini dan terpanjang",
        "Heatmap setahun",
        "Persentase konsistensi",
        "Centang cepat dari beranda",
      ]}
    />
  );
}
