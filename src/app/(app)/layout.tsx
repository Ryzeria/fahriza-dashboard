import { cookies } from "next/headers";
import { AppShell } from "@/components/layout/app-shell";
import { createClient, requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: profile }, cookieStore] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    cookies(),
  ]);

  return (
    <AppShell
      defaultCollapsed={cookieStore.get("sidebar_collapsed")?.value === "1"}
      user={{ name: profile?.full_name ?? null, email: user.email ?? null }}
    >
      {children}
    </AppShell>
  );
}
