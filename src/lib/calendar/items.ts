import { addDays, toJakartaDateString } from "@/lib/date";
import { expandOccurrences } from "./recurrence";

export type CalendarSource = "event" | "task" | "course" | "assignment" | "paper" | "revision" | "project";

export type CalendarItem = {
  key: string; // unik per kemunculan
  id: string; // id baris sumber
  source: CalendarSource;
  title: string;
  subtitle?: string | null;
  start: string; // ISO
  end: string; // ISO
  allDay: boolean;
  date: string; // tanggal WIB kemunculan
  color: string;
  draggable: boolean;
  recurring: boolean;
  href?: string;
  done?: boolean;
};

export const SOURCE_LABELS: Record<CalendarSource, string> = {
  event: "Acara",
  task: "Tugas",
  course: "Jadwal kuliah",
  assignment: "Tugas kuliah",
  paper: "Target paper",
  revision: "Revisi paper",
  project: "Tenggat proyek",
};

type EventRow = {
  id: string;
  title: string;
  location: string | null;
  start_at: string;
  end_at: string;
  all_day: boolean;
  color: string;
  recurrence: string | null;
  recurrence_until: string | null;
};
type TaskRow = { id: string; title: string; due_at: string | null; status: string; project_color?: string | null };
type CourseRow = {
  id: string;
  name: string;
  room: string | null;
  color: string;
  day_of_week: number | null;
  start_time: string | null;
  end_time: string | null;
  start_date: string | null;
  end_date: string | null;
};
type AssignmentRow = {
  id: string;
  title: string;
  due_at: string | null;
  status: string;
  course_name: string | null;
  course_color: string | null;
};
type DatedRow = { id: string; title: string; date: string | null; color?: string; status?: string };

const day = (iso: string) => toJakartaDateString(new Date(iso));
const allDayRange = (date: string) => ({
  start: new Date(`${date}T00:00:00+07:00`).toISOString(),
  end: new Date(`${date}T23:59:00+07:00`).toISOString(),
});

/** Menggabungkan semua sumber menjadi item kalender untuk rentang [rangeStart, rangeEnd]. */
export function buildCalendarItems(
  input: {
    events: EventRow[];
    tasks: TaskRow[];
    courses: CourseRow[];
    assignments: AssignmentRow[];
    papers: DatedRow[];
    revisions: DatedRow[];
    projects: DatedRow[];
  },
  rangeStart: string,
  rangeEnd: string,
): CalendarItem[] {
  const items: CalendarItem[] = [];

  for (const e of input.events) {
    for (const o of expandOccurrences(e, rangeStart, rangeEnd)) {
      items.push({
        key: `event:${e.id}:${o.index}`,
        id: e.id,
        source: "event",
        title: e.title,
        subtitle: e.location,
        start: o.start,
        end: o.end,
        allDay: e.all_day,
        date: o.date,
        color: e.color,
        draggable: true,
        recurring: Boolean(e.recurrence),
      });
    }
  }

  for (const t of input.tasks) {
    if (!t.due_at) continue;
    const d = day(t.due_at);
    if (d < rangeStart || d > rangeEnd) continue;
    const time = new Date(t.due_at);
    items.push({
      key: `task:${t.id}`,
      id: t.id,
      source: "task",
      title: t.title,
      start: new Date(time.getTime() - 30 * 60_000).toISOString(),
      end: t.due_at,
      allDay: false,
      date: d,
      color: t.project_color ?? "#64748b",
      draggable: true,
      recurring: false,
      href: `/proyek?task=${t.id}`,
      done: t.status === "done",
    });
  }

  for (const c of input.courses) {
    if (c.day_of_week === null || c.day_of_week === undefined) continue;
    for (let d = rangeStart; d <= rangeEnd; d = addDays(d, 1)) {
      if (new Date(`${d}T00:00:00Z`).getUTCDay() !== c.day_of_week) continue;
      if ((c.start_date && d < c.start_date) || (c.end_date && d > c.end_date)) continue;
      const allDay = !c.start_time;
      const start = c.start_time
        ? new Date(`${d}T${c.start_time.slice(0, 5)}:00+07:00`).toISOString()
        : allDayRange(d).start;
      const end = c.end_time
        ? new Date(`${d}T${c.end_time.slice(0, 5)}:00+07:00`).toISOString()
        : c.start_time
          ? new Date(Date.parse(start) + 100 * 60_000).toISOString()
          : allDayRange(d).end;
      items.push({
        key: `course:${c.id}:${d}`,
        id: c.id,
        source: "course",
        title: c.name,
        subtitle: c.room,
        start,
        end,
        allDay,
        date: d,
        color: c.color,
        draggable: false,
        recurring: true,
        href: `/akademik?course=${c.id}`,
      });
    }
  }

  for (const a of input.assignments) {
    if (!a.due_at) continue;
    const d = day(a.due_at);
    if (d < rangeStart || d > rangeEnd) continue;
    items.push({
      key: `assignment:${a.id}`,
      id: a.id,
      source: "assignment",
      title: a.title,
      subtitle: a.course_name,
      start: new Date(Date.parse(a.due_at) - 30 * 60_000).toISOString(),
      end: a.due_at,
      allDay: false,
      date: d,
      color: a.course_color ?? "#0ea5e9",
      draggable: true,
      recurring: false,
      href: `/akademik?view=tugas&assignment=${a.id}`,
      done: a.status === "submitted" || a.status === "graded",
    });
  }

  const pushDated = (rows: DatedRow[], source: CalendarSource, defaultColor: string, href: (id: string) => string) => {
    for (const r of rows) {
      if (!r.date || r.date < rangeStart || r.date > rangeEnd) continue;
      const range = allDayRange(r.date);
      items.push({
        key: `${source}:${r.id}`,
        id: r.id,
        source,
        title: r.title,
        start: range.start,
        end: range.end,
        allDay: true,
        date: r.date,
        color: r.color ?? defaultColor,
        draggable: false,
        recurring: false,
        href: href(r.id),
      });
    }
  };
  pushDated(input.papers, "paper", "#8b5cf6", (id) => `/riset?paper=${id}`);
  pushDated(input.revisions, "revision", "#f97316", () => "/riset");
  pushDated(input.projects, "project", "#6366f1", (id) => `/proyek?project=${id}`);

  return items.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}

/** Item yang tampil pada tanggal tertentu (acara multi-hari tampil di setiap harinya). */
export function itemsOnDate(items: CalendarItem[], date: string): CalendarItem[] {
  return items.filter((i) => {
    if (!i.allDay && i.source !== "event") return i.date === date;
    const s = day(i.start);
    const e = day(new Date(Date.parse(i.end) - 1).toISOString());
    return s <= date && date <= e;
  });
}
