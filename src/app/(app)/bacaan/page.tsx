import type { Metadata } from "next";
import { BookMarked } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Daftar Bacaan" };

export default function BacaanPage() {
  return (
    <ModulePlaceholder
      icon={BookMarked}
      title="Daftar Bacaan"
      description="Buku, artikel, dan paper yang ingin atau sedang dibaca."
      stage={8}
      features={["Status ingin dibaca, sedang dibaca, selesai", "Rating dan catatan", "Isi otomatis dari DOI"]}
    />
  );
}
