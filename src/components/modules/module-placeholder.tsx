import { CheckCircle2, Hammer } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Tampilan sementara untuk modul yang dijadwalkan pada tahap berikutnya.
 * Skema database modul ini sudah tersedia sehingga data yang nanti diisi langsung tersimpan.
 */
export function ModulePlaceholder({
  icon: Icon,
  title,
  description,
  stage,
  features,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  stage: number;
  features: string[];
}) {
  return (
    <div className="animate-fade-in">
      <PageHeader title={title} description={description} actions={<Badge variant="soft">Tahap {stage}</Badge>} />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
              <Icon className="size-5" />
            </span>
            <div className="flex flex-col gap-1">
              <CardTitle>Modul sedang dibangun</CardTitle>
              <CardDescription>
                Tabel database untuk modul ini sudah siap dan terlindungi RLS. Antarmukanya hadir pada tahap {stage}.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {features.map((f) => (
              <li key={f} className="flex items-start gap-2.5 text-sm">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" />
                <span className="text-muted-foreground">{f}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
            <Hammer className="size-3.5" /> Ketik &ldquo;lanjut&rdquo; di percakapan untuk melanjutkan pembangunan
            modul.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
