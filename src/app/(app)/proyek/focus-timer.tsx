"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Coffee, Loader2, Play, Square, Timer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatClock, formatDuration } from "@/lib/tasks/dates";
import { nextPhase, phaseSeconds, type PomodoroPhase } from "@/lib/tasks/pomodoro";
import { toJakartaDateString } from "@/lib/date";
import { startTimer, stopTimer } from "./actions";
import type { Task, TimeEntry } from "./types";

type Running = { id: string; started_at: string; kind: string; task_id: string | null };
type BreakState = { phase: Exclude<PomodoroPhase, "work">; endsAt: number } | null;

/** Jam yang berdetik setiap detik selama `active`. */
function useNow(active: boolean) {
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [active]);
  return now;
}

function notify(title: string, body: string) {
  toast.info(title, { description: body });
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body, icon: "/icons/icon-192.png" });
    }
  } catch {
    // Notifikasi tidak didukung di perangkat ini.
  }
}

export function FocusTimer({
  tasks,
  entries,
  pomodoro,
  requestedTaskId,
  onRequestHandled,
  today,
}: {
  today: string;
  tasks: Task[];
  entries: TimeEntry[];
  pomodoro: { workMin: number; breakMin: number };
  requestedTaskId: string | null;
  onRequestHandled: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const serverRunning = entries.find((e) => !e.ended_at) ?? null;
  const [override, setOverride] = React.useState<Running | null | undefined>(undefined);
  const running: Running | null = override === undefined ? serverRunning : override;

  const [mode, setMode] = React.useState<"timer" | "pomodoro">("pomodoro");
  const [taskId, setTaskId] = React.useState<string>("none");
  const [breakState, setBreakState] = React.useState<BreakState>(null);
  const [completedWork, setCompletedWork] = React.useState(0);
  const finishingRef = React.useRef(false);

  const effectiveTaskId = requestedTaskId ?? taskId;
  const now = useNow(Boolean(running) || Boolean(breakState));
  const openTasks = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled");
  const runningTask = running?.task_id ? tasks.find((t) => t.id === running.task_id) : null;
  const workTotal = phaseSeconds("work", pomodoro);

  const elapsed = running && now ? Math.max(0, Math.floor((now - Date.parse(running.started_at)) / 1000)) : 0;
  const isPomodoro = running?.kind === "pomodoro";
  const remaining = isPomodoro ? Math.max(0, workTotal - elapsed) : 0;
  const breakRemaining = breakState && now ? Math.max(0, Math.ceil((breakState.endsAt - now) / 1000)) : 0;

  const todaySeconds = entries
    .filter((e) => e.ended_at && toJakartaDateString(new Date(e.started_at)) === today)
    .reduce((acc, e) => acc + (e.duration_seconds ?? 0), 0);

  const start = React.useCallback(
    (kind: "timer" | "pomodoro", task: string) => {
      if ("Notification" in window && Notification.permission === "default") {
        void Notification.requestPermission();
      }
      startTransition(async () => {
        const res = await startTimer({ kind, task_id: task === "none" ? null : task, note: null });
        if (!res.ok || !res.data) return void toast.error(res.ok ? "Gagal memulai" : res.error);
        setBreakState(null);
        setOverride({ id: res.data.id, started_at: res.data.started_at, kind, task_id: task === "none" ? null : task });
        router.refresh();
      });
    },
    [router],
  );

  const stop = React.useCallback(
    (reason: "manual" | "complete") => {
      if (!running) return;
      const current = running;
      startTransition(async () => {
        const res = await stopTimer(current.id);
        finishingRef.current = false;
        if (!res.ok) return void toast.error(res.error);
        setOverride(null);
        if (current.kind === "pomodoro" && reason === "complete") {
          const done = completedWork + 1;
          setCompletedWork(done);
          const phase = nextPhase("work", done, pomodoro) as Exclude<PomodoroPhase, "work">;
          setBreakState({ phase, endsAt: Date.now() + phaseSeconds(phase, pomodoro) * 1000 });
          notify(
            "Sesi fokus selesai",
            phase === "long_break" ? "Waktunya istirahat panjang." : "Waktunya istirahat sebentar.",
          );
        } else if (res.data && res.data.seconds < 30) {
          toast.message("Sesi di bawah 30 detik tidak dicatat");
        } else if (res.data) {
          toast.success(`Tercatat ${formatDuration(res.data.seconds)}`);
        }
        router.refresh();
      });
    },
    [running, completedWork, pomodoro, router],
  );

  // Selesaikan sesi pomodoro otomatis ketika waktunya habis.
  React.useEffect(() => {
    if (isPomodoro && now && remaining === 0 && !finishingRef.current && !pending) {
      finishingRef.current = true;
      stop("complete");
    }
  }, [isPomodoro, now, remaining, pending, stop]);

  // Akhir istirahat.
  React.useEffect(() => {
    if (!breakState || !now || breakRemaining > 0) return;
    notify("Istirahat selesai", "Siap untuk sesi fokus berikutnya?");
    const id = window.setTimeout(() => setBreakState(null), 0);
    return () => window.clearTimeout(id);
  }, [breakState, now, breakRemaining]);

  // Permintaan "Mulai fokus" dari menu tugas.
  React.useEffect(() => {
    if (!requestedTaskId) return;
    const id = window.setTimeout(() => {
      setTaskId(requestedTaskId);
      onRequestHandled();
      document.getElementById("focus-timer")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
    return () => window.clearTimeout(id);
  }, [requestedTaskId, onRequestHandled]);

  const progress = isPomodoro
    ? 1 - remaining / workTotal
    : breakState
      ? 1 - breakRemaining / phaseSeconds(breakState.phase, pomodoro)
      : 0;

  return (
    <div id="focus-timer" className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Timer className="size-4 text-muted-foreground" /> Fokus
        </span>
        <span className="text-xs text-muted-foreground">Hari ini {formatDuration(todaySeconds)}</span>
      </div>

      <div className="flex flex-col items-center gap-1 py-1">
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full transition-all duration-1000", breakState ? "bg-success" : "bg-primary")}
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <span
          className={cn("tabular mt-2 font-mono text-4xl font-semibold tracking-tight", breakState && "text-success")}
        >
          {running
            ? formatClock(isPomodoro ? remaining : elapsed)
            : breakState
              ? formatClock(breakRemaining)
              : formatClock(mode === "pomodoro" ? workTotal : 0)}
        </span>
        <span className="text-xs text-muted-foreground">
          {running
            ? `${isPomodoro ? "Pomodoro" : "Stopwatch"}${runningTask ? ` · ${runningTask.title}` : ""}`
            : breakState
              ? breakState.phase === "long_break"
                ? "Istirahat panjang"
                : "Istirahat"
              : `Sesi pomodoro selesai hari ini: ${completedWork}`}
        </span>
      </div>

      {!running && !breakState && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-[3px]">
            {(["pomodoro", "timer"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-md py-1 text-xs font-medium transition-all",
                  mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                {m === "pomodoro" ? `Pomodoro ${pomodoro.workMin}m` : "Stopwatch"}
              </button>
            ))}
          </div>
          <Select value={effectiveTaskId} onValueChange={setTaskId}>
            <SelectTrigger aria-label="Tugas yang dikerjakan">
              <SelectValue placeholder="Pilih tugas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Tanpa tugas tertentu</SelectItem>
              {openTasks.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {running ? (
        <Button variant="outline" onClick={() => stop("manual")} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Square />} Hentikan dan simpan
        </Button>
      ) : breakState ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => setBreakState(null)}>
            <Coffee /> Lewati
          </Button>
          <Button onClick={() => start("pomodoro", effectiveTaskId)} disabled={pending}>
            <Play /> Fokus lagi
          </Button>
        </div>
      ) : (
        <Button onClick={() => start(mode, effectiveTaskId)} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Play />} Mulai fokus
        </Button>
      )}
    </div>
  );
}
