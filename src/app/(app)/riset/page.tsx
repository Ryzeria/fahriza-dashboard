import type { Metadata } from "next";
import { FlaskConical } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Research Tracker" };

export default function RisetPage() {
  return (
    <ModulePlaceholder
      icon={FlaskConical}
      title="Research Tracker"
      description="Lacak paper dari ide sampai terbit, lengkap dengan data jurnal."
      stage={4}
      features={[
        "11 status dari ide sampai published",
        "Kanban per status dan tabel berfilter",
        "Isi otomatis data jurnal dari ISSN (Scopus, SJR, DOAJ, Crossref/OpenAlex)",
        "Peringatan jelas untuk jurnal non-Scopus",
        "Impor CSV SJR dan Scopus Source List",
        "Unggah naskah ke Supabase Storage",
        "Catatan reviewer dan riwayat revisi",
        "Jumlah sitasi setelah terbit",
      ]}
    />
  );
}
