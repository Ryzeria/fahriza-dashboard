"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Loader2,
  Pencil,
  Plus,
  Scale,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { ProgressRing } from "@/components/dashboard/ring";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { addDays, formatDate, formatTime, jakartaHour } from "@/lib/date";
import { formatNumber, formatPercent } from "@/lib/format";
import { bmi, bmiCategory, trailingAverage, weightGoalProgress } from "@/lib/health/calculations";
import { MEAL_LABELS, MEAL_TYPES, MET_ACTIVITIES, defaultMealType, sumMeals, type MealType } from "@/lib/health/food-parsing";
import type { Row } from "@/lib/supabase/types";
import { addWater, deleteExercise, deleteMeal, deleteWater, deleteWeight, saveExercise, saveWeight, updateMeal } from "./actions";
import { CalorieChart, WeightChart } from "./charts";
import { FoodDialog } from "./food-dialog";

export type HealthTargets = {
  bmr: number | null;
  tdee: number | null;
  kcal: number | null;
  macros: { proteinG: number; carbsG: number; fatG: number } | null;
  water: number;
  missing: string[];
};

type Meal = Row<"meal_logs">;
type Water = Row<"water_logs">;
type Exercise = Row<"exercise_logs">;
type Weight = Row<"body_weights">;
type Food = Row<"foods">;

function MacroBar({ label, value, target, color }: { label: string; value: number; target: number | null; color: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular">
          {formatNumber(value, 1)}
          {target ? ` / ${formatNumber(target)}` : ""} g
        </span>
      </div>
      <Progress value={pct} className="h-1.5" indicatorClassName={color} />
    </div>
  );
}

function MealRow({ meal, onChanged }: { meal: Meal; onChanged: () => void }) {
  const confirm = useConfirm();
  const [editing, setEditing] = React.useState(false);
  const [qty, setQty] = React.useState(String(meal.quantity_g));
  const [type, setType] = React.useState(meal.meal_type);
  const [pending, startTransition] = React.useTransition();

  const save = () =>
    startTransition(async () => {
      const res = await updateMeal(meal.id, { quantity_g: qty, meal_type: type });
      if (!res.ok) return void toast.error(res.error);
      setEditing(false);
      onChanged();
    });
  const remove = async () => {
    if (!(await confirm({ title: `Hapus ${meal.food_name}?`, confirmLabel: "Hapus" }))) return;
    const res = await deleteMeal(meal.id);
    if (!res.ok) return void toast.error(res.error);
    onChanged();
  };

  if (editing)
    return (
      <li className="flex flex-wrap items-center gap-2 py-2">
        <span className="min-w-0 flex-1 truncate text-sm">{meal.food_name}</span>
        <Input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} className="h-8 w-24" aria-label="Jumlah gram" />
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="h-8 w-36" aria-label="Waktu makan">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MEAL_TYPES.map((m) => (
              <SelectItem key={m} value={m}>
                {MEAL_LABELS[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="sm" onClick={save} disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Simpan
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
          Batal
        </Button>
      </li>
    );

  return (
    <li className="group flex items-center gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{meal.food_name}</p>
        <p className="text-xs text-muted-foreground">
          {formatNumber(Number(meal.quantity_g))} g · P {formatNumber(Number(meal.protein_g), 1)} · K {formatNumber(Number(meal.carbs_g), 1)} · L{" "}
          {formatNumber(Number(meal.fat_g), 1)}
        </p>
      </div>
      <span className="tabular text-sm font-medium">{formatNumber(Number(meal.kcal))}</span>
      <Button variant="ghost" size="icon-sm" onClick={() => setEditing(true)} aria-label="Ubah porsi">
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={remove} aria-label="Hapus">
        <Trash2 />
      </Button>
    </li>
  );
}

export function HealthClient({
  today,
  date,
  targets,
  heightCm,
  goalWeightKg,
  meals,
  water,
  exercises,
  weights,
  meals30,
  exercise30,
  recentFoods,
}: {
  today: string;
  date: string;
  targets: HealthTargets;
  heightCm: number | null;
  goalWeightKg: number | null;
  meals: Meal[];
  water: Water[];
  exercises: Exercise[];
  weights: Weight[];
  meals30: { log_date: string; kcal: number | string }[];
  exercise30: { log_date: string; kcal_burned: number | string }[];
  recentFoods: Food[];
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const [foodDialog, setFoodDialog] = React.useState<{ open: boolean; meal: MealType; key: number }>({ open: false, meal: "lunch", key: 0 });
  const [customWater, setCustomWater] = React.useState("");
  const [exercise, setExercise] = React.useState({ preset: "", activity: "", met: "", duration_min: "30", id: null as string | null });
  const [weightForm, setWeightForm] = React.useState({ weight_kg: "", body_fat_pct: "" });
  const refresh = () => router.refresh();

  const totals = sumMeals(meals);
  const burned = Math.round(exercises.reduce((a, e) => a + Number(e.kcal_burned), 0));
  const waterTotal = water.reduce((a, w) => a + w.amount_ml, 0);
  const remaining = targets.kcal != null ? targets.kcal - totals.kcal + burned : null;

  const weightPoints = trailingAverage(weights.map((w) => ({ date: w.log_date, value: Number(w.weight_kg) })));
  const latest = weightPoints.at(-1) ?? null;
  const first = weightPoints[0] ?? null;
  const bmiValue = latest && heightCm ? bmi(latest.value, heightCm) : null;
  const progress = latest && first && goalWeightKg ? weightGoalProgress(first.value, latest.average, goalWeightKg) : null;

  const days = Array.from({ length: 30 }, (_, i) => addDays(date, i - 29));
  const calorieData = days.map((d) => ({
    date: d,
    intake: Math.round(meals30.filter((m) => m.log_date === d).reduce((a, m) => a + Number(m.kcal), 0)),
    burned: Math.round(exercise30.filter((m) => m.log_date === d).reduce((a, m) => a + Number(m.kcal_burned), 0)),
  }));

  const goTo = (d: string) => router.push(d === today ? "/kesehatan" : `/kesehatan?date=${d}`);
  const openFood = (meal?: MealType) =>
    setFoodDialog((s) => ({ open: true, meal: meal ?? (date === today ? defaultMealType(jakartaHour()) : "lunch"), key: s.key + 1 }));

  const water$ = (ml: number) =>
    startTransition(async () => {
      const res = await addWater(date, ml);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`+${ml} ml air`);
      setCustomWater("");
      refresh();
    });

  const submitExercise = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveExercise(exercise.id, {
        log_date: date,
        activity: exercise.activity,
        met: exercise.met,
        duration_min: exercise.duration_min,
        notes: null,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(exercise.id ? "Olahraga diperbarui" : "Olahraga dicatat");
      setExercise({ preset: "", activity: "", met: "", duration_min: "30", id: null });
      refresh();
    });
  };

  const submitWeight = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveWeight({ log_date: date, weight_kg: weightForm.weight_kg, body_fat_pct: weightForm.body_fat_pct, note: null });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Berat badan dicatat");
      setWeightForm({ weight_kg: "", body_fat_pct: "" });
      refresh();
    });
  };

  const removeWith = async (title: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    if (!(await confirm({ title, confirmLabel: "Hapus" }))) return;
    const res = await fn();
    if (!res.ok) return void toast.error(res.error ?? "Gagal menghapus");
    refresh();
  };

  const todayWeight = weights.find((w) => w.log_date === date);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0 sm:mb-0"
        title="Diet & Olahraga"
        description="Catat makan, air, olahraga, dan berat badan. Target kalori dihitung dari BMR Mifflin-St Jeor dan TDEE."
        actions={
          <>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" onClick={() => goTo(addDays(date, -1))} aria-label="Hari sebelumnya">
                <ChevronLeft />
              </Button>
              <Input
                type="date"
                value={date}
                max={today}
                onChange={(e) => e.target.value && goTo(e.target.value)}
                className="w-40"
                aria-label="Tanggal"
              />
              <Button variant="outline" size="icon" onClick={() => goTo(addDays(date, 1))} disabled={date >= today} aria-label="Hari berikutnya">
                <ChevronRight />
              </Button>
            </div>
            <Button onClick={() => openFood()}>
              <Plus /> Makanan
            </Button>
          </>
        }
      />

      {targets.missing.length > 0 && (
        <div className="rounded-xl border border-info/30 bg-info/8 px-4 py-3 text-sm">
          Lengkapi {targets.missing.join(", ")} agar BMR, TDEE, dan target kalori bisa dihitung.{" "}
          {targets.missing.some((m) => m !== "berat badan") && (
            <Link href="/pengaturan" className="font-medium text-primary underline-offset-2 hover:underline">
              Buka pengaturan
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="size-4" /> Kalori {date === today ? "hari ini" : formatDate(date, { day: "numeric", month: "short" })}
            </CardTitle>
            <CardDescription>
              {targets.kcal ? `Target ${formatNumber(targets.kcal)} kkal` : "Target belum bisa dihitung"}
              {targets.tdee ? ` · TDEE ${formatNumber(targets.tdee)} · BMR ${formatNumber(targets.bmr)}` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-5">
              <ProgressRing value={targets.kcal ? totals.kcal / (targets.kcal + burned) : 0} color={remaining != null && remaining < 0 ? "var(--destructive)" : "var(--primary)"}>
                <div className="text-center">
                  <p className="tabular text-xl font-bold">{remaining != null ? formatNumber(remaining) : formatNumber(totals.kcal)}</p>
                  <p className="text-[11px] text-muted-foreground">{remaining != null ? (remaining >= 0 ? "sisa" : "lebih") : "masuk"}</p>
                </div>
              </ProgressRing>
              <dl className="grid flex-1 grid-cols-1 gap-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Masuk</dt>
                  <dd className="tabular font-medium">{formatNumber(totals.kcal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Olahraga</dt>
                  <dd className="tabular font-medium">+{formatNumber(burned)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Target</dt>
                  <dd className="tabular font-medium">{targets.kcal ? formatNumber(targets.kcal) : "-"}</dd>
                </div>
              </dl>
            </div>
            <MacroBar label="Protein" value={totals.protein} target={targets.macros?.proteinG ?? null} color="bg-chart-1" />
            <MacroBar label="Karbohidrat" value={totals.carbs} target={targets.macros?.carbsG ?? null} color="bg-chart-3" />
            <MacroBar label="Lemak" value={totals.fat} target={targets.macros?.fatG ?? null} color="bg-chart-4" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Droplets className="size-4" /> Air minum
            </CardTitle>
            <CardDescription>Target {formatNumber(targets.water)} ml per hari</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-5">
              <ProgressRing value={waterTotal / targets.water} color="var(--chart-5)">
                <div className="text-center">
                  <p className="tabular text-xl font-bold">{formatNumber(waterTotal)}</p>
                  <p className="text-[11px] text-muted-foreground">ml</p>
                </div>
              </ProgressRing>
              <div className="flex flex-1 flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  {[250, 500].map((ml) => (
                    <Button key={ml} variant="outline" size="sm" onClick={() => water$(ml)} disabled={pending}>
                      +{ml} ml
                    </Button>
                  ))}
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const ml = Math.round(Number(customWater));
                    if (ml > 0) water$(ml);
                  }}
                >
                  <Input type="number" min={1} max={5000} value={customWater} onChange={(e) => setCustomWater(e.target.value)} placeholder="ml" className="h-8" aria-label="Jumlah air (ml)" />
                  <Button type="submit" size="sm" variant="secondary" disabled={pending || !customWater}>
                    Tambah
                  </Button>
                </form>
              </div>
            </div>
            {water.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {water.map((w) => (
                  <li key={w.id} className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs">
                    {formatTime(w.logged_at)} · {w.amount_ml} ml
                    <button
                      type="button"
                      onClick={() => removeWith(`Hapus ${w.amount_ml} ml air?`, () => deleteWater(w.id))}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="Hapus catatan air"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scale className="size-4" /> Tubuh
            </CardTitle>
            <CardDescription>
              {latest ? `Terakhir ${formatDate(latest.date, { day: "numeric", month: "short" })}` : "Belum ada catatan berat"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Berat</p>
                <p className="tabular text-2xl font-bold">{latest ? `${formatNumber(latest.value, 1)}` : "-"}<span className="text-sm font-normal text-muted-foreground"> kg</span></p>
                {latest && <p className="text-xs text-muted-foreground">Rata-rata 7 hari {formatNumber(latest.average, 1)} kg</p>}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">BMI (Asia)</p>
                <p className="tabular text-2xl font-bold">{bmiValue ? formatNumber(bmiValue, 1) : "-"}</p>
                {bmiValue && <p className="text-xs text-muted-foreground">{bmiCategory(bmiValue, "asia")}</p>}
              </div>
            </div>
            {progress != null && goalWeightKg && (
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Menuju target {formatNumber(goalWeightKg, 1)} kg</span>
                  <span className="tabular">{formatPercent(progress)}</span>
                </div>
                <Progress value={progress * 100} className="h-1.5" indicatorClassName="bg-success" />
              </div>
            )}
            <form onSubmit={submitWeight} className="flex items-end gap-2">
              <div className="flex flex-1 flex-col gap-1.5">
                <Label htmlFor="w-kg" className="text-xs">
                  Berat {formatDate(date, { day: "numeric", month: "short" })} (kg)
                </Label>
                <Input
                  id="w-kg"
                  type="number"
                  min={1}
                  step="0.1"
                  value={weightForm.weight_kg}
                  onChange={(e) => setWeightForm((f) => ({ ...f, weight_kg: e.target.value }))}
                  placeholder={todayWeight ? String(todayWeight.weight_kg) : "70.0"}
                  className="h-8"
                />
              </div>
              <div className="flex w-24 flex-col gap-1.5">
                <Label htmlFor="w-fat" className="text-xs">
                  Lemak (%)
                </Label>
                <Input id="w-fat" type="number" min={0} max={80} step="0.1" value={weightForm.body_fat_pct} onChange={(e) => setWeightForm((f) => ({ ...f, body_fat_pct: e.target.value }))} className="h-8" />
              </div>
              <Button type="submit" size="sm" disabled={pending || !weightForm.weight_kg}>
                {todayWeight ? "Perbarui" : "Simpan"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <UtensilsCrossed className="size-4" /> Makan
              </CardTitle>
              <CardDescription>
                {meals.length ? `${meals.length} catatan · ${formatNumber(totals.kcal)} kkal` : "Belum ada catatan makan untuk tanggal ini"}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {MEAL_TYPES.map((m) => {
              const list = meals.filter((x) => x.meal_type === m);
              const sum = sumMeals(list);
              return (
                <section key={m}>
                  <div className="flex items-center justify-between border-b pb-1.5">
                    <h3 className="text-sm font-semibold">
                      {MEAL_LABELS[m]} <span className="font-normal text-muted-foreground">{list.length ? `${formatNumber(sum.kcal)} kkal` : ""}</span>
                    </h3>
                    <Button variant="ghost" size="sm" onClick={() => openFood(m)}>
                      <Plus /> Tambah
                    </Button>
                  </div>
                  {list.length > 0 && (
                    <ul className="divide-y">
                      {list.map((x) => (
                        <MealRow key={x.id} meal={x} onChanged={refresh} />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Dumbbell className="size-4" /> Olahraga
            </CardTitle>
            <CardDescription>Kalori = MET × berat (kg) × durasi (jam), nilai MET dari Compendium of Physical Activities.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form onSubmit={submitExercise} className="grid grid-cols-2 gap-3">
              <div className="col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="ex-preset" className="text-xs">
                  Aktivitas
                </Label>
                <Select
                  value={exercise.preset}
                  onValueChange={(v) => {
                    const a = MET_ACTIVITIES.find((x) => x.name === v);
                    setExercise((f) => ({ ...f, preset: v, activity: a?.name ?? f.activity, met: a ? String(a.met) : f.met }));
                  }}
                >
                  <SelectTrigger id="ex-preset">
                    <SelectValue placeholder="Pilih aktivitas atau isi manual" />
                  </SelectTrigger>
                  <SelectContent>
                    {MET_ACTIVITIES.map((a) => (
                      <SelectItem key={a.name} value={a.name}>
                        {a.name} · {formatNumber(a.met, 1)} MET
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="ex-name" className="text-xs">
                  Nama aktivitas
                </Label>
                <Input id="ex-name" value={exercise.activity} onChange={(e) => setExercise((f) => ({ ...f, activity: e.target.value }))} required maxLength={200} className="h-8" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ex-met" className="text-xs">
                  MET
                </Label>
                <Input id="ex-met" type="number" min={0.5} max={25} step="0.1" value={exercise.met} onChange={(e) => setExercise((f) => ({ ...f, met: e.target.value }))} required className="h-8" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ex-dur" className="text-xs">
                  Durasi (menit)
                </Label>
                <Input id="ex-dur" type="number" min={1} max={1440} value={exercise.duration_min} onChange={(e) => setExercise((f) => ({ ...f, duration_min: e.target.value }))} required className="h-8" />
              </div>
              <div className="col-span-2 flex justify-end gap-2">
                {exercise.id && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setExercise({ preset: "", activity: "", met: "", duration_min: "30", id: null })}>
                    Batal
                  </Button>
                )}
                <Button type="submit" size="sm" disabled={pending}>
                  {pending && <Loader2 className="animate-spin" />}
                  {exercise.id ? "Simpan perubahan" : "Catat olahraga"}
                </Button>
              </div>
            </form>
            {exercises.length > 0 ? (
              <ul className="divide-y border-t">
                {exercises.map((x) => (
                  <li key={x.id} className="flex items-center gap-2 py-2">
                    <Activity className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{x.activity}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatNumber(Number(x.duration_min))} menit · {formatNumber(Number(x.met), 1)} MET · {formatNumber(Number(x.weight_kg), 1)} kg
                      </p>
                    </div>
                    <span className="tabular text-sm font-medium">{formatNumber(Number(x.kcal_burned))} kkal</span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Ubah olahraga"
                      onClick={() => setExercise({ preset: "", activity: x.activity, met: String(x.met), duration_min: String(x.duration_min), id: x.id })}
                    >
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Hapus olahraga" onClick={() => removeWith(`Hapus ${x.activity}?`, () => deleteExercise(x.id))}>
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Belum ada olahraga untuk tanggal ini.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Berat badan</CardTitle>
            <CardDescription>Titik = pengukuran, garis = rata-rata 7 hari kalender.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {weightPoints.length >= 2 ? (
              <WeightChart data={weightPoints} goal={goalWeightKg} />
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">Catat berat minimal dua hari untuk melihat grafik.</p>
            )}
            {weights.length > 0 && (
              <ul className="flex max-h-40 flex-col divide-y overflow-y-auto text-sm">
                {[...weights].reverse().slice(0, 30).map((w) => (
                  <li key={w.id} className="flex items-center gap-2 py-1.5">
                    <span className="flex-1 text-muted-foreground">{formatDate(w.log_date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                    <span className="tabular font-medium">{formatNumber(Number(w.weight_kg), 1)} kg</span>
                    {w.body_fat_pct != null && <span className="tabular text-xs text-muted-foreground">{formatNumber(Number(w.body_fat_pct), 1)}%</span>}
                    <Button variant="ghost" size="icon-sm" aria-label="Hapus berat" onClick={() => removeWith("Hapus catatan berat ini?", () => deleteWeight(w.id))}>
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Kalori 30 hari</CardTitle>
            <CardDescription>Kalori masuk dan terbakar per hari{targets.kcal ? `, garis putus-putus = target ${formatNumber(targets.kcal)} kkal` : ""}.</CardDescription>
          </CardHeader>
          <CardContent>
            {calorieData.some((d) => d.intake || d.burned) ? (
              <CalorieChart data={calorieData} target={targets.kcal} />
            ) : (
              <p className={cn("py-10 text-center text-sm text-muted-foreground")}>Belum ada data kalori 30 hari terakhir.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {foodDialog.open && (
        <FoodDialog
          key={foodDialog.key}
          open={foodDialog.open}
          onOpenChange={(open) => setFoodDialog((s) => ({ ...s, open }))}
          date={date}
          defaultMeal={foodDialog.meal}
          recentFoods={recentFoods}
        />
      )}
    </div>
  );
}
