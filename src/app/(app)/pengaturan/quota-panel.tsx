import { Gauge } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { quotaSnapshot, serviceKey } from "@/lib/api/client";
import { SERVICES, SERVICE_ORDER, WINDOW_LABELS, effectiveLimits } from "@/lib/api/services";
import { formatDateTime, formatNumber } from "@/lib/format";

/** Panel sisa kuota tiap API. Hanya membaca penghitung di database, tidak memanggil penyedia. */
export async function QuotaPanel() {
  const snapshot = await quotaSnapshot();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gauge className="size-4" /> Kuota API
        </CardTitle>
        <CardDescription>
          Dihitung dari setiap panggilan yang benar-benar dikirim ke penyedia. Data dari cache tidak memakai kuota.
          Jendela waktu memakai UTC, sama seperti reset kuota penyedia.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
          {SERVICE_ORDER.map((id) => {
            const config = SERVICES[id];
            const usage = snapshot[id];
            const limits = effectiveLimits(config, Boolean(serviceKey(id)));
            const tone = usage.blockedUntil || usage.ratio >= 0.95 ? "destructive" : usage.ratio >= 0.85 ? "warning" : "success";
            return (
              <li key={id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{config.name}</span>
                  {!usage.configured ? (
                    <Badge variant="secondary">Key belum diisi</Badge>
                  ) : usage.blockedUntil ? (
                    <Badge variant="destructive">Dibatasi</Badge>
                  ) : (
                    <Badge variant={tone}>{tone === "success" ? "Aman" : tone === "warning" ? "Hampir habis" : "Habis"}</Badge>
                  )}
                </div>
                {limits
                  .filter((l) => !(id === "openalex" && l.window === "minute"))
                  .map((l) => {
                    const used = usage.used[l.window] ?? 0;
                    const pct = Math.min(100, (used / l.limit) * 100);
                    return (
                      <div key={l.window} className="flex flex-col gap-1">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>{WINDOW_LABELS[l.window]}</span>
                          <span className="tabular-nums">
                            {formatNumber(used)} / {formatNumber(l.limit)} {config.unit}
                          </span>
                        </div>
                        <Progress
                          value={pct}
                          className="h-1.5"
                          indicatorClassName={pct >= 95 ? "bg-destructive" : pct >= 85 ? "bg-warning" : "bg-success"}
                        />
                      </div>
                    );
                  })}
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {usage.reportedRemaining != null && (
                    <>
                      Sisa menurut penyedia: {formatNumber(usage.reportedRemaining)}
                      {usage.reportedLimit != null ? ` dari ${formatNumber(usage.reportedLimit)}` : ""}
                      {usage.resetAt ? `, reset ${formatDateTime(usage.resetAt)}` : ""}.{" "}
                    </>
                  )}
                  {usage.blockedUntil && <>Dibatasi sampai {formatDateTime(usage.blockedUntil)}. </>}
                  {usage.lastCallAt ? `Panggilan terakhir ${formatDateTime(usage.lastCallAt)}.` : "Belum pernah dipanggil."}
                  {usage.lastError && <span className="text-destructive"> Galat terakhir: {usage.lastError}</span>}
                </p>
                <p className="text-[11px] leading-snug text-muted-foreground/80">Batas resmi: {config.official}.</p>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
