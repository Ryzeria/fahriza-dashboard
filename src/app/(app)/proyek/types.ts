import type { Row } from "@/lib/supabase/types";

export type Project = Row<"projects">;
export type Label = Row<"labels">;
export type Task = Row<"tasks"> & { label_ids: string[] };
export type TimeEntry = Row<"time_entries">;
export type GoalOption = { id: string; title: string };
export type View = "list" | "kanban" | "timeline" | "stats";
