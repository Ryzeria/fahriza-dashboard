"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock,
  GraduationCap,
  MapPin,
  Plus,
  Sigma,
  Trophy,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { addDays, dayOfWeek, formatDate, formatTime, relativeDue, toJakartaDateString } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import {
  ASSIGNMENT_KIND_LABELS,
  ASSIGNMENT_STATUSES,
  ASSIGNMENT_STATUS_LABELS,
  DAY_NAMES,
  courseScore,
  letterFromScore,
  scheduleConflicts,
  semesterSummary,
} from "@/lib/academic/grades";
import { setAssignmentStatus } from "./actions";
import { AssignmentDialog, CourseDialog, type Assignment, type Course } from "./dialogs";

export type AcademicView = "jadwal" | "tugas" | "nilai";

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DONE = ["submitted", "graded"];

function CourseDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ backgroundColor: color }} />;
}

export function AcademicClient({
  today,
  courses,
  assignments,
  initialView,
  initialCourseId,
  initialAssignmentId,
}: {
  today: string;
  courses: Course[];
  assignments: Assignment[];
  initialView: AcademicView;
  initialCourseId: string | null;
  initialAssignmentId: string | null;
}) {
  const router = useRouter();
  const [, startTransition] = React.useTransition();
  const [view, setView] = React.useState<AcademicView>(initialView);
  const semesters = React.useMemo(
    () => [...new Set(courses.map((c) => c.semester?.trim()).filter((s): s is string => Boolean(s)))].sort((a, b) => b.localeCompare(a, "id", { numeric: true })),
    [courses],
  );
  const [semester, setSemester] = React.useState<string>(semesters[0] ?? "all");
  const [courseDialog, setCourseDialog] = React.useState<{ open: boolean; course: Course | null; key: number }>(() => {
    const c = initialCourseId ? (courses.find((x) => x.id === initialCourseId) ?? null) : null;
    return { open: Boolean(c), course: c, key: 0 };
  });
  const [assignmentDialog, setAssignmentDialog] = React.useState<{
    open: boolean;
    assignment: Assignment | null;
    courseId: string | null;
    key: number;
  }>(() => {
    const a = initialAssignmentId ? (assignments.find((x) => x.id === initialAssignmentId) ?? null) : null;
    return { open: Boolean(a), assignment: a, courseId: null, key: 0 };
  });
  const [optimistic, applyStatus] = React.useOptimistic(assignments, (state: Assignment[], m: { id: string; status: string }) =>
    state.map((a) => (a.id === m.id ? { ...a, status: m.status } : a)),
  );

  const courseById = React.useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const activeCourses = semester === "all" ? courses : courses.filter((c) => (c.semester?.trim() ?? "") === semester);
  const activeIds = new Set(activeCourses.map((c) => c.id));
  const activeAssignments = optimistic.filter((a) => activeIds.has(a.course_id));
  const pending = activeAssignments.filter((a) => !DONE.includes(a.status));
  const summary = semesterSummary(courses);
  const currentSem = summary.semesters.find((s) => s.semester === semester);
  const conflicts = scheduleConflicts(activeCourses);
  const todayDow = dayOfWeek(today);
  const todayClasses = activeCourses
    .filter((c) => c.day_of_week === todayDow && (!c.start_date || c.start_date <= today) && (!c.end_date || c.end_date >= today))
    .sort((a, b) => (a.start_time ?? "").localeCompare(b.start_time ?? ""));

  const changeView = (v: string) => {
    setView(v as AcademicView);
    const url = new URL(window.location.href);
    url.searchParams.set("view", v);
    url.searchParams.delete("assignment");
    url.searchParams.delete("course");
    window.history.replaceState(null, "", url);
  };

  const openCourse = (course: Course | null) => setCourseDialog((d) => ({ open: true, course, key: d.key + 1 }));
  const openAssignment = (assignment: Assignment | null, courseId: string | null = null) => {
    if (!assignment && !courses.length) return void toast.error("Tambahkan mata kuliah terlebih dahulu");
    setAssignmentDialog((d) => ({ open: true, assignment, courseId, key: d.key + 1 }));
  };

  const changeStatus = (a: Assignment, status: string) =>
    startTransition(async () => {
      applyStatus({ id: a.id, status });
      const res = await setAssignmentStatus(a.id, status);
      if (!res.ok) toast.error(res.error);
      router.refresh();
    });

  // Pengelompokan tugas berdasarkan tenggat (tanggal WIB).
  const weekEnd = addDays(today, 7);
  const groups: { key: string; label: string; items: Assignment[]; tone?: "destructive" }[] = [
    { key: "late", label: "Terlambat", items: [], tone: "destructive" },
    { key: "week", label: "7 hari ke depan", items: [] },
    { key: "later", label: "Nanti", items: [] },
    { key: "none", label: "Tanpa tenggat", items: [] },
    { key: "done", label: "Selesai", items: [] },
  ];
  for (const a of activeAssignments) {
    const d = a.due_at ? toJakartaDateString(new Date(a.due_at)) : null;
    const g = DONE.includes(a.status) ? "done" : !d ? "none" : d < today ? "late" : d <= weekEnd ? "week" : "later";
    groups.find((x) => x.key === g)!.items.push(a);
  }
  groups.find((g) => g.key === "done")!.items.reverse();

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Akademik S2"
        description="Jadwal kuliah, tugas, dan nilai. Jadwal dan tenggat otomatis tampil di kalender."
        actions={
          <>
            {semesters.length > 0 && (
              <Select value={semester} onValueChange={setSemester}>
                <SelectTrigger className="w-48" aria-label="Pilih semester">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua semester</SelectItem>
                  {semesters.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button variant="outline" onClick={() => openAssignment(null)}>
              <ClipboardList /> Tugas
            </Button>
            <Button onClick={() => openCourse(null)}>
              <Plus /> Mata kuliah
            </Button>
          </>
        }
      />

      {courses.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="Belum ada mata kuliah"
          description="Tambahkan mata kuliah semester ini beserta hari dan jamnya. Jadwal akan langsung tampil di kalender."
          action={
            <Button onClick={() => openCourse(null)}>
              <Plus /> Mata kuliah
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              label="Mata kuliah"
              value={activeCourses.length}
              hint={`${formatNumber(activeCourses.reduce((a, c) => a + (c.credits ?? 0), 0))} SKS`}
              icon={BookOpen}
            />
            <StatTile
              label="Tugas belum selesai"
              value={pending.length}
              hint={`${groups[0].items.length} terlambat`}
              icon={ClipboardList}
              tone={groups[0].items.length ? "destructive" : "info"}
            />
            <StatTile
              label={semester === "all" ? "IPS terakhir" : "IPS"}
              value={currentSem?.gpa != null ? formatNumber(currentSem.gpa, 2) : (summary.semesters.at(-1)?.gpa?.toFixed(2) ?? "-")}
              hint={currentSem ? `${currentSem.credits} SKS bernilai` : "Dari nilai huruf"}
              icon={Sigma}
            />
            <StatTile
              label="IPK"
              value={summary.cumulative.gpa != null ? formatNumber(summary.cumulative.gpa, 2) : "-"}
              hint={`${summary.cumulative.credits} SKS bernilai`}
              icon={Trophy}
              tone="success"
            />
          </div>

          <Tabs value={view} onValueChange={changeView}>
            <TabsList>
              <TabsTrigger value="jadwal">
                <CalendarDays /> Jadwal
              </TabsTrigger>
              <TabsTrigger value="tugas">
                <ClipboardList /> Tugas
              </TabsTrigger>
              <TabsTrigger value="nilai">
                <Sigma /> Nilai
              </TabsTrigger>
            </TabsList>

            <TabsContent value="jadwal" className="flex flex-col gap-4">
              {conflicts.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                  <span>
                    Jadwal bentrok:{" "}
                    {conflicts.map(([a, b]) => `${a.name} dan ${b.name} (${DAY_NAMES[a.day_of_week ?? 0]})`).join("; ")}
                  </span>
                </div>
              )}
              {todayClasses.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Hari ini: {todayClasses.map((c) => `${c.name}${c.start_time ? ` ${c.start_time.slice(0, 5)}` : ""}`).join(", ")}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {DAY_ORDER.filter((d) => d !== 0 || activeCourses.some((c) => c.day_of_week === 0)).map((d) => {
                  const list = activeCourses
                    .filter((c) => c.day_of_week === d)
                    .sort((a, b) => (a.start_time ?? "").localeCompare(b.start_time ?? ""));
                  return (
                    <div key={d} className={cn("flex flex-col gap-2 rounded-2xl bg-muted/40 p-2.5", d === todayDow && "ring-2 ring-primary/40")}>
                      <p className="px-1 text-sm font-semibold">
                        {DAY_NAMES[d]}
                        {d === todayDow && <span className="ml-1.5 text-xs font-normal text-primary">hari ini</span>}
                      </p>
                      {list.length === 0 && <p className="px-1 py-3 text-xs text-muted-foreground">Kosong</p>}
                      {list.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => openCourse(c)}
                          className="flex flex-col gap-1 rounded-xl border bg-card p-3 text-left shadow-card transition-shadow hover:shadow-card-hover"
                          style={{ borderLeft: `4px solid ${c.color}` }}
                        >
                          <span className="text-sm leading-snug font-medium">{c.name}</span>
                          {c.start_time && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="size-3" />
                              {c.start_time.slice(0, 5)}
                              {c.end_time && `-${c.end_time.slice(0, 5)}`}
                            </span>
                          )}
                          {c.room && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="size-3" />
                              {c.room}
                            </span>
                          )}
                          {c.lecturer && (
                            <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                              <User className="size-3 shrink-0" />
                              <span className="truncate">{c.lecturer}</span>
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
              {activeCourses.some((c) => c.day_of_week == null) && (
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs text-muted-foreground">Tanpa jadwal:</span>
                  {activeCourses
                    .filter((c) => c.day_of_week == null)
                    .map((c) => (
                      <button key={c.id} type="button" onClick={() => openCourse(c)} className="flex items-center gap-1.5 text-xs hover:underline">
                        <CourseDot color={c.color} className="size-2" />
                        {c.name}
                      </button>
                    ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="tugas" className="flex flex-col gap-5">
              {activeAssignments.length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title="Belum ada tugas"
                  description="Catat tugas, kuis, UTS, dan UAS lengkap dengan tenggat dan bobotnya."
                  action={
                    <Button onClick={() => openAssignment(null)}>
                      <Plus /> Tugas
                    </Button>
                  }
                />
              ) : (
                groups
                  .filter((g) => g.items.length)
                  .map((g) => (
                    <section key={g.key} className="flex flex-col gap-2">
                      <h3 className={cn("text-sm font-semibold", g.tone === "destructive" && "text-destructive")}>
                        {g.label} <span className="font-normal text-muted-foreground">{g.items.length}</span>
                      </h3>
                      <ul className="flex flex-col divide-y rounded-2xl border bg-card shadow-card">
                        {g.items.map((a) => {
                          const c = courseById.get(a.course_id);
                          const d = a.due_at ? toJakartaDateString(new Date(a.due_at)) : null;
                          return (
                            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3">
                              {c && <CourseDot color={c.color} />}
                              <button type="button" onClick={() => openAssignment(a)} className="min-w-0 flex-1 text-left">
                                <span className={cn("block truncate text-sm font-medium hover:underline", DONE.includes(a.status) && "text-muted-foreground")}>
                                  {a.title}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                  {c?.name}
                                  {a.weight != null && ` · bobot ${formatNumber(Number(a.weight), 1)}%`}
                                  {a.score != null && ` · nilai ${formatNumber(Number(a.score), 2)}/${formatNumber(Number(a.max_score ?? 100))}`}
                                </span>
                              </button>
                              <Badge variant="soft">{ASSIGNMENT_KIND_LABELS[a.kind] ?? a.kind}</Badge>
                              {d && (
                                <span
                                  className={cn(
                                    "w-36 text-right text-xs text-muted-foreground tabular-nums",
                                    g.key === "late" && "text-destructive",
                                  )}
                                  title={formatDate(d)}
                                >
                                  {relativeDue(d, today)}
                                  {a.due_at && ` · ${formatTime(a.due_at)}`}
                                </span>
                              )}
                              <Select value={a.status} onValueChange={(v) => changeStatus(a, v)}>
                                <SelectTrigger className="h-8 w-36" aria-label={`Status ${a.title}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {ASSIGNMENT_STATUSES.map((s) => (
                                    <SelectItem key={s} value={s}>
                                      {ASSIGNMENT_STATUS_LABELS[s]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))
              )}
            </TabsContent>

            <TabsContent value="nilai" className="flex flex-col gap-6">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {activeCourses.map((c) => {
                  const items = optimistic.filter((a) => a.course_id === c.id);
                  const score = courseScore(
                    items.map((a) => ({
                      score: a.score == null ? null : Number(a.score),
                      max_score: a.max_score == null ? null : Number(a.max_score),
                      weight: a.weight == null ? null : Number(a.weight),
                    })),
                  );
                  const projected = letterFromScore(score.score);
                  return (
                    <Card key={c.id}>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <CourseDot color={c.color} />
                          <button type="button" onClick={() => openCourse(c)} className="truncate text-left hover:underline">
                            {c.name}
                          </button>
                        </CardTitle>
                        <CardDescription>
                          {[c.code, c.credits != null ? `${c.credits} SKS` : null, c.semester].filter(Boolean).join(" · ")}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-3">
                        <div className="flex items-end justify-between gap-3">
                          <div>
                            <p className="text-xs text-muted-foreground">Nilai berjalan</p>
                            <p className="tabular text-2xl font-bold">
                              {score.score != null ? formatNumber(score.score, 2) : "-"}
                              {projected && <span className="ml-2 text-base font-semibold text-muted-foreground">{projected}</span>}
                            </p>
                            {score.totalWeight > 0 && (
                              <p className="text-[11px] text-muted-foreground">
                                {formatNumber(score.coveredWeight, 1)}% dari {formatNumber(score.totalWeight, 1)}% bobot sudah dinilai
                              </p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground">Nilai akhir</p>
                            <p className="text-2xl font-bold">{c.final_grade ?? "-"}</p>
                          </div>
                        </div>
                        {items.length > 0 ? (
                          <ul className="flex flex-col gap-1 text-sm">
                            {items.map((a) => (
                              <li key={a.id} className="flex items-center gap-2">
                                <button type="button" onClick={() => openAssignment(a)} className="min-w-0 flex-1 truncate text-left hover:underline">
                                  {a.title}
                                </button>
                                <span className="text-xs text-muted-foreground">{a.weight != null ? `${formatNumber(Number(a.weight), 1)}%` : ""}</span>
                                <span className="tabular w-16 text-right">
                                  {a.score != null ? `${formatNumber(Number(a.score), 1)}/${formatNumber(Number(a.max_score ?? 100))}` : "-"}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">Belum ada komponen nilai.</p>
                        )}
                        <Button variant="ghost" size="sm" className="w-fit" onClick={() => openAssignment(null, c.id)}>
                          <Plus /> Komponen nilai
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Indeks prestasi</CardTitle>
                  <CardDescription>
                    Skala ITS: A (86-100) 4,0; AB (76-85) 3,5; B (66-75) 3,0; BC (61-65) 2,5; C (56-60) 2,0; D (41-55) 1,0; E (0-40) 0.
                    IP dihitung dari nilai huruf akhir yang sudah keluar.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs text-muted-foreground">
                        <th className="py-2 font-medium">Semester</th>
                        <th className="py-2 text-right font-medium">Mata kuliah</th>
                        <th className="py-2 text-right font-medium">SKS bernilai</th>
                        <th className="py-2 text-right font-medium">IPS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.semesters.map((s) => (
                        <tr key={s.semester} className="border-b last:border-0">
                          <td className="py-2">{s.semester}</td>
                          <td className="tabular py-2 text-right">{s.courses}</td>
                          <td className="tabular py-2 text-right">{s.credits}</td>
                          <td className="tabular py-2 text-right font-medium">{s.gpa != null ? formatNumber(s.gpa, 2) : "-"}</td>
                        </tr>
                      ))}
                      <tr className="font-semibold">
                        <td className="pt-3">IPK</td>
                        <td />
                        <td className="tabular pt-3 text-right">{summary.cumulative.credits}</td>
                        <td className="tabular pt-3 text-right">{summary.cumulative.gpa != null ? formatNumber(summary.cumulative.gpa, 2) : "-"}</td>
                      </tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      {courseDialog.open && (
        <CourseDialog
          key={`c${courseDialog.key}`}
          open={courseDialog.open}
          onOpenChange={(open) => setCourseDialog((d) => ({ ...d, open }))}
          course={courseDialog.course}
          defaultSemester={semester === "all" ? (semesters[0] ?? "") : semester}
        />
      )}
      {assignmentDialog.open && (
        <AssignmentDialog
          key={`a${assignmentDialog.key}`}
          open={assignmentDialog.open}
          onOpenChange={(open) => setAssignmentDialog((d) => ({ ...d, open }))}
          assignment={assignmentDialog.assignment}
          courses={activeCourses.length ? activeCourses : courses}
          defaultCourseId={assignmentDialog.courseId}
        />
      )}
    </div>
  );
}
