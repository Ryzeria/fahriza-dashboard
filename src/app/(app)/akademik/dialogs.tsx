"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ColorPicker } from "@/components/layout/color-picker";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { splitDueAt } from "@/lib/tasks/dates";
import {
  ASSIGNMENT_KINDS,
  ASSIGNMENT_KIND_LABELS,
  ASSIGNMENT_STATUSES,
  ASSIGNMENT_STATUS_LABELS,
  DAY_NAMES,
  GRADE_LETTERS,
} from "@/lib/academic/grades";
import type { Row } from "@/lib/supabase/types";
import { deleteAssignment, deleteCourse, saveAssignment, saveCourse } from "./actions";

export type Course = Row<"courses">;
export type Assignment = Row<"course_assignments">;

function Field({ label, htmlFor, children, className }: { label: string; htmlFor?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function CourseDialog({
  open,
  onOpenChange,
  course,
  defaultSemester,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  course: Course | null;
  defaultSemester: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const [form, setForm] = React.useState({
    code: course?.code ?? "",
    name: course?.name ?? "",
    lecturer: course?.lecturer ?? "",
    semester: course?.semester ?? defaultSemester,
    credits: course?.credits != null ? String(course.credits) : "3",
    room: course?.room ?? "",
    color: course?.color ?? "#0ea5e9",
    day_of_week: course?.day_of_week != null ? String(course.day_of_week) : "none",
    start_time: course?.start_time?.slice(0, 5) ?? "",
    end_time: course?.end_time?.slice(0, 5) ?? "",
    start_date: course?.start_date ?? "",
    end_date: course?.end_date ?? "",
    final_grade: course?.final_grade ?? "none",
    final_score: course?.final_score != null ? String(course.final_score) : "",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCourse(course?.id ?? null, form);
      if (!res.ok) return void toast.error(res.error);
      toast.success(course ? "Mata kuliah diperbarui" : "Mata kuliah ditambahkan");
      onOpenChange(false);
      router.refresh();
    });
  };

  const remove = async () => {
    if (!course) return;
    const ok = await confirm({
      title: `Hapus ${course.name}?`,
      description: "Semua tugas dan nilai mata kuliah ini ikut terhapus.",
      confirmLabel: "Hapus",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteCourse(course.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Mata kuliah dihapus");
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{course ? "Ubah mata kuliah" : "Mata kuliah baru"}</DialogTitle>
          <DialogDescription>Jadwal mingguan otomatis tampil di kalender selama rentang perkuliahan.</DialogDescription>
        </DialogHeader>
        <form id="course-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-4">
          <Field label="Nama mata kuliah" htmlFor="c-name" className="sm:col-span-3">
            <Input id="c-name" value={form.name} onChange={(e) => set("name", e.target.value)} required maxLength={200} autoFocus={!course} />
          </Field>
          <Field label="Kode" htmlFor="c-code">
            <Input id="c-code" value={form.code} onChange={(e) => set("code", e.target.value)} maxLength={30} />
          </Field>
          <Field label="Dosen" htmlFor="c-lecturer" className="sm:col-span-2">
            <Input id="c-lecturer" value={form.lecturer} onChange={(e) => set("lecturer", e.target.value)} maxLength={200} />
          </Field>
          <Field label="Semester" htmlFor="c-semester">
            <Input
              id="c-semester"
              value={form.semester}
              onChange={(e) => set("semester", e.target.value)}
              maxLength={60}
              placeholder="2026/2027 Gasal"
            />
          </Field>
          <Field label="SKS" htmlFor="c-credits">
            <Input id="c-credits" type="number" min={0} max={12} value={form.credits} onChange={(e) => set("credits", e.target.value)} />
          </Field>
          <Field label="Hari" htmlFor="c-day">
            <Select value={form.day_of_week} onValueChange={(v) => set("day_of_week", v)}>
              <SelectTrigger id="c-day">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Tidak terjadwal</SelectItem>
                {DAY_ORDER.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {DAY_NAMES[d]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Mulai" htmlFor="c-start">
            <Input id="c-start" type="time" value={form.start_time} onChange={(e) => set("start_time", e.target.value)} className="w-full" />
          </Field>
          <Field label="Selesai" htmlFor="c-end">
            <Input id="c-end" type="time" value={form.end_time} onChange={(e) => set("end_time", e.target.value)} className="w-full" />
          </Field>
          <Field label="Ruang" htmlFor="c-room">
            <Input id="c-room" value={form.room} onChange={(e) => set("room", e.target.value)} maxLength={100} />
          </Field>
          <Field label="Awal perkuliahan" htmlFor="c-sd" className="sm:col-span-2">
            <Input id="c-sd" type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} />
          </Field>
          <Field label="Akhir perkuliahan" htmlFor="c-ed" className="sm:col-span-2">
            <Input id="c-ed" type="date" value={form.end_date} onChange={(e) => set("end_date", e.target.value)} />
          </Field>
          <Field label="Nilai akhir (huruf)" htmlFor="c-grade" className="sm:col-span-2">
            <Select value={form.final_grade} onValueChange={(v) => set("final_grade", v)}>
              <SelectTrigger id="c-grade">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Belum keluar</SelectItem>
                {GRADE_LETTERS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Nilai akhir (angka)" htmlFor="c-score" className="sm:col-span-2">
            <Input
              id="c-score"
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={form.final_score}
              onChange={(e) => set("final_score", e.target.value)}
            />
          </Field>
          <Field label="Warna" className="sm:col-span-4">
            <ColorPicker value={form.color} onChange={(v) => set("color", v)} />
          </Field>
        </form>
        <DialogFooter className="gap-2 sm:justify-between">
          {course ? (
            <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={remove} disabled={pending}>
              <Trash2 /> Hapus
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" form="course-form" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Simpan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AssignmentDialog({
  open,
  onOpenChange,
  assignment,
  courses,
  defaultCourseId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  assignment: Assignment | null;
  courses: Course[];
  defaultCourseId: string | null;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const due = splitDueAt(assignment?.due_at);
  const [form, setForm] = React.useState({
    course_id: assignment?.course_id ?? defaultCourseId ?? courses[0]?.id ?? "",
    title: assignment?.title ?? "",
    description: assignment?.description ?? "",
    kind: assignment?.kind ?? "assignment",
    due_date: due.date,
    due_time: due.time,
    status: assignment?.status ?? "todo",
    score: assignment?.score != null ? String(assignment.score) : "",
    max_score: assignment?.max_score != null ? String(assignment.max_score) : "100",
    weight: assignment?.weight != null ? String(assignment.weight) : "",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveAssignment(assignment?.id ?? null, form as Parameters<typeof saveAssignment>[1]);
      if (!res.ok) return void toast.error(res.error);
      toast.success(assignment ? "Tugas diperbarui" : "Tugas ditambahkan");
      onOpenChange(false);
      router.refresh();
    });
  };

  const remove = async () => {
    if (!assignment) return;
    const ok = await confirm({ title: `Hapus ${assignment.title}?`, confirmLabel: "Hapus" });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteAssignment(assignment.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Tugas dihapus");
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{assignment ? "Ubah tugas kuliah" : "Tugas kuliah baru"}</DialogTitle>
          <DialogDescription>Tenggat tampil di kalender. Isi nilai dan bobot agar nilai akhir dihitung otomatis.</DialogDescription>
        </DialogHeader>
        <form id="assignment-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-4">
          <Field label="Judul" htmlFor="a-title" className="sm:col-span-4">
            <Input id="a-title" value={form.title} onChange={(e) => set("title", e.target.value)} required maxLength={300} autoFocus={!assignment} />
          </Field>
          <Field label="Mata kuliah" htmlFor="a-course" className="sm:col-span-2">
            <Select value={form.course_id} onValueChange={(v) => set("course_id", v)}>
              <SelectTrigger id="a-course">
                <SelectValue placeholder="Pilih mata kuliah" />
              </SelectTrigger>
              <SelectContent>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Jenis" htmlFor="a-kind">
            <Select value={form.kind} onValueChange={(v) => set("kind", v)}>
              <SelectTrigger id="a-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ASSIGNMENT_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {ASSIGNMENT_KIND_LABELS[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status" htmlFor="a-status">
            <Select value={form.status} onValueChange={(v) => set("status", v)}>
              <SelectTrigger id="a-status">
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
          </Field>
          <Field label="Tenggat" htmlFor="a-date" className="sm:col-span-2">
            <Input id="a-date" type="date" value={form.due_date} onChange={(e) => set("due_date", e.target.value)} />
          </Field>
          <Field label="Jam (WIB)" htmlFor="a-time" className="sm:col-span-2">
            <Input id="a-time" type="time" value={form.due_time} onChange={(e) => set("due_time", e.target.value)} />
          </Field>
          <Field label="Nilai" htmlFor="a-score">
            <Input id="a-score" type="number" min={0} step="0.01" value={form.score} onChange={(e) => set("score", e.target.value)} />
          </Field>
          <Field label="Nilai maks" htmlFor="a-max">
            <Input id="a-max" type="number" min={0.01} step="0.01" value={form.max_score} onChange={(e) => set("max_score", e.target.value)} />
          </Field>
          <Field label="Bobot (%)" htmlFor="a-weight" className="sm:col-span-2">
            <Input id="a-weight" type="number" min={0} max={100} step="0.5" value={form.weight} onChange={(e) => set("weight", e.target.value)} />
          </Field>
          <Field label="Catatan" htmlFor="a-desc" className="sm:col-span-4">
            <Textarea id="a-desc" rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={10000} />
          </Field>
        </form>
        <DialogFooter className="gap-2 sm:justify-between">
          {assignment ? (
            <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={remove} disabled={pending}>
              <Trash2 /> Hapus
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" form="assignment-form" disabled={pending || !form.course_id}>
              {pending && <Loader2 className="animate-spin" />}
              Simpan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
