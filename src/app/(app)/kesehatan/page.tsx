import type { Metadata } from "next";
import { HeartPulse } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Diet & Olahraga" };

export default function KesehatanPage() {
  return (
    <ModulePlaceholder
      icon={HeartPulse}
      title="Diet & Olahraga"
      description="Kalori, makronutrien, air, olahraga, dan berat badan."
      stage={5}
      features={[
        "Catatan makan per waktu makan",
        "Pencarian makanan Open Food Facts dan USDA",
        "Target kalori dari BMR Mifflin-St Jeor dan TDEE",
        "Catatan minum air",
        "Olahraga dengan kalori terbakar berbasis MET",
        "Grafik berat badan dengan rata-rata 7 hari, BMI, dan progres target",
      ]}
    />
  );
}
