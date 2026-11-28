import type { Metadata } from "next";
import { NotebookPen } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Jurnal & Catatan" };

export default function JurnalPage() {
  return (
    <ModulePlaceholder
      icon={NotebookPen}
      title="Jurnal & Catatan"
      description="Jurnal harian dan catatan bebas."
      stage={8}
      features={["Jurnal harian dengan mood", "Catatan dengan tag dan pin", "Pencarian dari Ctrl+K"]}
    />
  );
}
