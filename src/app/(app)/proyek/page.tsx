import type { Metadata } from "next";
import { FolderKanban } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Proyek & Tugas" };

export default function ProyekPage() {
  return (
    <ModulePlaceholder
      icon={FolderKanban}
      title="Proyek & Tugas"
      description="Kelola proyek, tugas, subtugas, prioritas, label, dan tenggat."
      stage={2}
      features={["Proyek dengan warna, status, dan tautan ke target", "Tugas, subtugas, prioritas, label, tenggat", "Tampilan list, kanban (drag and drop), dan timeline Gantt", "Pencatat waktu dan pomodoro", "Statistik produktivitas mingguan", "Ekspor dan impor CSV"]}
    />
  );
}
