import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Akademik S2" };

export default function AkademikPage() {
  return (
    <ModulePlaceholder
      icon={GraduationCap}
      title="Akademik S2"
      description="Jadwal kuliah, tugas, dan nilai yang terhubung ke kalender."
      stage={5}
      features={[
        "Mata kuliah dengan dosen, SKS, ruang, jadwal",
        "Tugas, kuis, UTS, UAS dengan bobot",
        "Perhitungan nilai akhir dan IPK",
        "Terhubung otomatis ke kalender",
      ]}
    />
  );
}
