import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Kalender" };

export default function KalenderPage() {
  return (
    <ModulePlaceholder
      icon={CalendarDays}
      title="Kalender"
      description="Agenda pribadi digabung dengan tenggat dari semua modul."
      stage={3}
      features={[
        "Tampilan bulan, minggu, dan hari",
        "Acara pribadi dengan pengulangan",
        "Tenggat tugas, kuliah, paper otomatis tampil",
        "Drag and drop untuk menjadwal ulang",
        "Jadwal kuliah mingguan",
        "Zona waktu Asia/Jakarta",
      ]}
    />
  );
}
