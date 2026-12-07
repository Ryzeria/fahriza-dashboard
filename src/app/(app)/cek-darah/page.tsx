import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { BloodClient } from "./blood-client";

export const metadata: Metadata = { title: "Cek Darah" };

export default async function CekDarahPage() {
  const supabase = await createClient();
  const [checks, profile] = await Promise.all([
    supabase.from("health_checks").select("*").order("measured_at", { ascending: false }).limit(2000),
    supabase.from("profiles").select("sex").maybeSingle(),
  ]);
  if (checks.error) throw new Error(checks.error.message);
  const sex = profile.data?.sex === "female" ? "female" : profile.data?.sex === "male" ? "male" : null;
  return <BloodClient checks={checks.data ?? []} sex={sex} />;
}
