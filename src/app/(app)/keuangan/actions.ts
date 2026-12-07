"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";
import { createClient, requireUser } from "@/lib/supabase/server";
import { DEFAULT_CATEGORIES } from "@/lib/finance/summary";

const uuid = z.uuid("ID tidak valid");
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna tidak valid");
const money = (msg: string) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : Number(String(v).replace(/[^\d.-]/g, ""))), z.number({ error: msg }));

function refresh() {
  revalidatePath("/keuangan");
  revalidatePath("/");
}

async function remove(table: "fin_accounts" | "fin_categories" | "transactions" | "budgets", id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// --- Akun ---------------------------------------------------------------
const accountSchema = z.object({
  name: z.string().trim().min(1, "Nama akun wajib diisi").max(80),
  kind: z.enum(["cash", "bank", "ewallet", "credit", "investment", "other"]),
  opening_balance: money("Saldo awal tidak valid"),
  archived: z.boolean().default(false),
});

export async function saveAccount(id: string | null, input: z.input<typeof accountSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("fin_accounts").update(parsed.data).eq("id", id)
    : await supabase.from("fin_accounts").insert(parsed.data);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
export const deleteAccount = async (id: string) => remove("fin_accounts", id);

// --- Kategori -----------------------------------------------------------
const categorySchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi").max(60),
  kind: z.enum(["income", "expense"]),
  color,
});

export async function saveCategory(id: string | null, input: z.input<typeof categorySchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("fin_categories").update(parsed.data).eq("id", id)
    : await supabase.from("fin_categories").insert(parsed.data);
  if (error) return fail(error.code === "23505" ? "Kategori dengan nama itu sudah ada" : error.message);
  refresh();
  return { ok: true };
}
export const deleteCategory = async (id: string) => remove("fin_categories", id);

/** Membuat kategori umum sekaligus (yang sudah ada dilewati). */
export async function createDefaultCategories(): Promise<ActionResult<{ count: number }>> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("fin_categories")
    .upsert(DEFAULT_CATEGORIES, { onConflict: "user_id,kind,name", ignoreDuplicates: true })
    .select("id");
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { count: data?.length ?? 0 } };
}

// --- Transaksi ----------------------------------------------------------
const txnSchema = z
  .object({
    kind: z.enum(["income", "expense", "transfer"]),
    amount: money("Nominal tidak valid").pipe(z.number().positive("Nominal harus lebih dari 0").max(1e13)),
    occurred_on: z.iso.date("Tanggal tidak valid"),
    account_id: z.preprocess(emptyToNull, z.uuid().nullable()),
    transfer_account_id: z.preprocess(emptyToNull, z.uuid().nullable()),
    category_id: z.preprocess(emptyToNull, z.uuid().nullable()),
    description: z.preprocess(emptyToNull, z.string().trim().max(500).nullable()),
  })
  .superRefine((t, ctx) => {
    if (t.kind === "transfer") {
      if (!t.account_id || !t.transfer_account_id) ctx.addIssue({ code: "custom", message: "Transfer butuh akun asal dan tujuan" });
      else if (t.account_id === t.transfer_account_id) ctx.addIssue({ code: "custom", message: "Akun asal dan tujuan harus berbeda" });
    }
  });

export type TxnInput = z.input<typeof txnSchema>;

export async function saveTransaction(id: string | null, input: TxnInput): Promise<ActionResult> {
  await requireUser();
  const parsed = txnSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const row = {
    ...parsed.data,
    category_id: parsed.data.kind === "transfer" ? null : parsed.data.category_id,
    transfer_account_id: parsed.data.kind === "transfer" ? parsed.data.transfer_account_id : null,
  };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("transactions").update(row).eq("id", id) : await supabase.from("transactions").insert(row);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
export const deleteTransaction = async (id: string) => remove("transactions", id);

// --- Anggaran -----------------------------------------------------------
export async function setBudget(categoryId: string, month: string, amount: number | string): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ categoryId: uuid, month: z.string().regex(/^\d{4}-\d{2}$/), amount: money("Nominal tidak valid").pipe(z.number().min(0)) })
    .safeParse({ categoryId, month, amount });
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase
    .from("budgets")
    .upsert({ category_id: categoryId, month: `${month}-01`, amount: parsed.data.amount }, { onConflict: "user_id,category_id,month" });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
export const deleteBudget = async (id: string) => remove("budgets", id);

/** Menyalin anggaran bulan sebelumnya ke bulan ini (yang sudah ada tidak ditimpa). */
export async function copyBudgets(fromMonth: string, toMonth: string): Promise<ActionResult<{ count: number }>> {
  await requireUser();
  if (!/^\d{4}-\d{2}$/.test(fromMonth) || !/^\d{4}-\d{2}$/.test(toMonth)) return fail("Bulan tidak valid");
  const supabase = await createClient();
  const { data: prev, error } = await supabase.from("budgets").select("category_id, amount").eq("month", `${fromMonth}-01`);
  if (error) return fail(error.message);
  if (!prev?.length) return fail("Bulan sebelumnya belum punya anggaran");
  const { data, error: insError } = await supabase
    .from("budgets")
    .upsert(
      prev.map((b) => ({ category_id: b.category_id, amount: b.amount, month: `${toMonth}-01` })),
      { onConflict: "user_id,category_id,month", ignoreDuplicates: true },
    )
    .select("id");
  if (insError) return fail(insError.message);
  refresh();
  return { ok: true, data: { count: data?.length ?? 0 } };
}
