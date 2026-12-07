export type PomodoroPhase = "work" | "short_break" | "long_break";

export type PomodoroConfig = { workMin: number; breakMin: number; longBreakMin?: number; cyclesBeforeLong?: number };

/** Durasi fase dalam detik. */
export function phaseSeconds(phase: PomodoroPhase, config: PomodoroConfig): number {
  if (phase === "work") return config.workMin * 60;
  if (phase === "short_break") return config.breakMin * 60;
  return (config.longBreakMin ?? config.breakMin * 3) * 60;
}

/** Fase berikutnya setelah fase selesai. completedWork = jumlah sesi kerja yang sudah selesai. */
export function nextPhase(current: PomodoroPhase, completedWork: number, config: PomodoroConfig): PomodoroPhase {
  if (current !== "work") return "work";
  const cycles = config.cyclesBeforeLong ?? 4;
  return completedWork > 0 && completedWork % cycles === 0 ? "long_break" : "short_break";
}

/** Sisa detik dari fase yang dimulai pada startedAtMs. */
export function remainingSeconds(startedAtMs: number, nowMs: number, totalSeconds: number): number {
  return Math.max(0, totalSeconds - Math.floor((nowMs - startedAtMs) / 1000));
}
