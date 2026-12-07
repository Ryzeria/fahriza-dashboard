export const PAPER_STAGE_PROGRESS: Record<string, number> = {
  idea: 0.05,
  literature_review: 0.15,
  data_processing: 0.3,
  writing: 0.45,
  internal_review: 0.55,
  submitted: 0.65,
  under_review: 0.7,
  revision: 0.8,
  rejected: 0.6,
  accepted: 0.95,
  published: 1,
};

export type GoalLinks = {
  projects: { status: string; total: number; done: number }[];
  habits: { consistency: number | null }[];
  papers: { status: string }[];
};

/** Progres sebuah komponen proyek: selesai/total tugas, atau 1 jika proyek berstatus selesai. */
export function projectProgress(p: GoalLinks["projects"][number]): number {
  if (p.status === "completed") return 1;
  return p.total ? p.done / p.total : 0;
}

/**
 * Progres target (0..1). Jika ada proyek, habit, atau paper yang terhubung, progres adalah
 * rata-rata komponennya; jika tidak ada, memakai progres manual (0..100).
 */
export function goalProgress(manualPercent: number, links: GoalLinks): { value: number; auto: boolean } {
  const parts = [
    ...links.projects.map(projectProgress),
    ...links.habits.map((h) => h.consistency ?? 0),
    ...links.papers.map((p) => PAPER_STAGE_PROGRESS[p.status] ?? 0),
  ];
  if (!parts.length) return { value: Math.min(1, Math.max(0, manualPercent / 100)), auto: false };
  return { value: parts.reduce((a, b) => a + b, 0) / parts.length, auto: true };
}
