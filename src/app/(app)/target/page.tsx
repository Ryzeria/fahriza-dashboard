import type { Metadata } from "next";
import { Target } from "lucide-react";
import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export const metadata: Metadata = { title: "Target Jangka Panjang" };

export default function TargetPage() {
  return (
    <ModulePlaceholder
      icon={Target}
      title="Target Jangka Panjang"
      description="Target besar yang terhubung ke proyek, habit, dan paper."
      stage={3}
      features={[
        "Target dengan tenggat dan progres",
        "Progres otomatis dari proyek dan habit terkait",
        "Area hidup (karier, riset, kesehatan, keuangan)",
        "Tinjauan berkala",
      ]}
    />
  );
}
