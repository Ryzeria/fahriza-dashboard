import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Result = { id: string; type: string; typeLabel: string; title: string; subtitle?: string | null; href: string };

/** Pencarian global lintas modul untuk command palette (Ctrl+K). */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (raw.length < 2) return NextResponse.json({ results: [] });

  // Hilangkan karakter yang bermakna khusus di filter PostgREST.
  const q = raw.replace(/[%,()*\\]/g, " ").slice(0, 80);
  const pattern = `%${q}%`;
  const supabase = await createClient();

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });

  const [tasks, projects, papers, notes, courses, reading, goals, habits] = await Promise.all([
    supabase.from("tasks").select("id, title, status").ilike("title", pattern).limit(6),
    supabase.from("projects").select("id, name, status").ilike("name", pattern).limit(4),
    supabase
      .from("papers")
      .select("id, title, journal_name")
      .or(`title.ilike.${pattern},journal_name.ilike.${pattern},doi.ilike.${pattern}`)
      .limit(5),
    supabase
      .from("notes")
      .select("id, title, content, kind")
      .or(`title.ilike.${pattern},content.ilike.${pattern}`)
      .limit(5),
    supabase.from("courses").select("id, name, code").or(`name.ilike.${pattern},code.ilike.${pattern}`).limit(4),
    supabase
      .from("reading_items")
      .select("id, title, author")
      .or(`title.ilike.${pattern},author.ilike.${pattern}`)
      .limit(4),
    supabase.from("goals").select("id, title").ilike("title", pattern).limit(3),
    supabase.from("habits").select("id, name").ilike("name", pattern).limit(3),
  ]);

  const results: Result[] = [
    ...(tasks.data ?? []).map((t) => ({
      id: t.id,
      type: "task",
      typeLabel: "Tugas",
      title: t.title,
      href: `/proyek?task=${t.id}`,
    })),
    ...(projects.data ?? []).map((p) => ({
      id: p.id,
      type: "project",
      typeLabel: "Proyek",
      title: p.name,
      href: `/proyek?project=${p.id}`,
    })),
    ...(papers.data ?? []).map((p) => ({
      id: p.id,
      type: "paper",
      typeLabel: "Paper",
      title: p.title,
      subtitle: p.journal_name,
      href: `/riset?paper=${p.id}`,
    })),
    ...(notes.data ?? []).map((n) => ({
      id: n.id,
      type: "note",
      typeLabel: n.kind === "journal" ? "Jurnal" : "Catatan",
      title: n.title || n.content.slice(0, 60) || "Tanpa judul",
      href: `/jurnal?note=${n.id}`,
    })),
    ...(courses.data ?? []).map((c) => ({
      id: c.id,
      type: "course",
      typeLabel: "Kuliah",
      title: c.name,
      subtitle: c.code,
      href: `/akademik?course=${c.id}`,
    })),
    ...(reading.data ?? []).map((r) => ({
      id: r.id,
      type: "reading",
      typeLabel: "Bacaan",
      title: r.title,
      subtitle: r.author,
      href: `/bacaan?item=${r.id}`,
    })),
    ...(goals.data ?? []).map((g) => ({
      id: g.id,
      type: "goal",
      typeLabel: "Target",
      title: g.title,
      href: `/target?goal=${g.id}`,
    })),
    ...(habits.data ?? []).map((h) => ({
      id: h.id,
      type: "habit",
      typeLabel: "Habit",
      title: h.name,
      href: `/habit?habit=${h.id}`,
    })),
  ];

  return NextResponse.json({ results });
}
