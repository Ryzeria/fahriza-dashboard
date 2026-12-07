"use client";

import { useActionState, useEffect } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { updateProfile, type SettingsState } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACTIVITY_LABELS } from "@/lib/health/calculations";

export type ProfileFormValues = {
  full_name: string | null;
  sex: string | null;
  birth_date: string | null;
  height_cm: number | null;
  activity_level: string;
  goal_weight_kg: number | null;
  weekly_weight_change_kg: number;
  calorie_target_override: number | null;
  water_target_ml: number;
  currency: string;
  weight_unit: string;
  energy_unit: string;
  week_starts_on: number;
  pomodoro_work_min: number;
  pomodoro_break_min: number;
  email_reminders: boolean;
  reminder_hours_before: number;
};

const initialState: SettingsState = {};

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ProfileForm({ values }: { values: ProfileFormValues }) {
  const [state, action, pending] = useActionState(updateProfile, initialState);

  useEffect(() => {
    if (state.ok) toast.success("Pengaturan tersimpan");
    if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Profil</CardTitle>
          <CardDescription>Nama yang tampil di beranda dan menu akun.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap" htmlFor="full_name">
            <Input id="full_name" name="full_name" defaultValue={values.full_name ?? ""} maxLength={120} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Profil kesehatan</CardTitle>
          <CardDescription>
            Dipakai untuk menghitung BMR (Mifflin-St Jeor), TDEE, dan target kalori harian.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Jenis kelamin" htmlFor="sex">
            <Select name="sex" defaultValue={values.sex ?? undefined}>
              <SelectTrigger id="sex">
                <SelectValue placeholder="Pilih" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="male">Laki-laki</SelectItem>
                <SelectItem value="female">Perempuan</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Tanggal lahir" htmlFor="birth_date">
            <Input id="birth_date" name="birth_date" type="date" defaultValue={values.birth_date ?? ""} />
          </Field>
          <Field label="Tinggi badan (cm)" htmlFor="height_cm">
            <Input
              id="height_cm"
              name="height_cm"
              type="number"
              step="0.1"
              min={50}
              max={260}
              defaultValue={values.height_cm ?? ""}
            />
          </Field>
          <Field label="Tingkat aktivitas" htmlFor="activity_level">
            <Select name="activity_level" defaultValue={values.activity_level}>
              <SelectTrigger id="activity_level">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(ACTIVITY_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Berat target (kg)" htmlFor="goal_weight_kg">
            <Input
              id="goal_weight_kg"
              name="goal_weight_kg"
              type="number"
              step="0.1"
              defaultValue={values.goal_weight_kg ?? ""}
            />
          </Field>
          <Field
            label="Perubahan berat per minggu (kg)"
            htmlFor="weekly_weight_change_kg"
            hint="Negatif untuk menurunkan berat, misal -0.5"
          >
            <Input
              id="weekly_weight_change_kg"
              name="weekly_weight_change_kg"
              type="number"
              step="0.05"
              min={-1.5}
              max={1}
              defaultValue={values.weekly_weight_change_kg}
            />
          </Field>
          <Field
            label="Target kalori manual (opsional)"
            htmlFor="calorie_target_override"
            hint="Kosongkan agar dihitung otomatis"
          >
            <Input
              id="calorie_target_override"
              name="calorie_target_override"
              type="number"
              min={800}
              max={6000}
              defaultValue={values.calorie_target_override ?? ""}
            />
          </Field>
          <Field label="Target air harian (ml)" htmlFor="water_target_ml">
            <Input
              id="water_target_ml"
              name="water_target_ml"
              type="number"
              step="50"
              min={500}
              max={8000}
              defaultValue={values.water_target_ml}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Satuan & preferensi</CardTitle>
          <CardDescription>Zona waktu aplikasi tetap Asia/Jakarta (WIB).</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Mata uang" htmlFor="currency">
            <Select name="currency" defaultValue={values.currency}>
              <SelectTrigger id="currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="IDR">Rupiah (IDR)</SelectItem>
                <SelectItem value="USD">Dolar AS (USD)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Satuan berat" htmlFor="weight_unit">
            <Select name="weight_unit" defaultValue={values.weight_unit}>
              <SelectTrigger id="weight_unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="kg">Kilogram (kg)</SelectItem>
                <SelectItem value="lb">Pound (lb)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Satuan energi" htmlFor="energy_unit">
            <Select name="energy_unit" defaultValue={values.energy_unit}>
              <SelectTrigger id="energy_unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="kcal">Kilokalori (kkal)</SelectItem>
                <SelectItem value="kj">Kilojoule (kJ)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Minggu dimulai hari" htmlFor="week_starts_on">
            <Select name="week_starts_on" defaultValue={String(values.week_starts_on)}>
              <SelectTrigger id="week_starts_on">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Senin</SelectItem>
                <SelectItem value="0">Minggu</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Durasi fokus pomodoro (menit)" htmlFor="pomodoro_work_min">
            <Input
              id="pomodoro_work_min"
              name="pomodoro_work_min"
              type="number"
              min={5}
              max={120}
              defaultValue={values.pomodoro_work_min}
            />
          </Field>
          <Field label="Durasi istirahat (menit)" htmlFor="pomodoro_break_min">
            <Input
              id="pomodoro_break_min"
              name="pomodoro_break_min"
              type="number"
              min={1}
              max={60}
              defaultValue={values.pomodoro_break_min}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pengingat</CardTitle>
          <CardDescription>
            Pengingat tenggat tampil sebagai notifikasi di dalam aplikasi. Pengiriman email disiapkan untuk ditambahkan
            nanti.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="email_reminders"
              defaultChecked={values.email_reminders}
              className="size-4 rounded border-input accent-[var(--primary)]"
            />
            Kirim juga lewat email (aktif setelah layanan email dipasang)
          </label>
          <Field label="Ingatkan sebelum tenggat (jam)" htmlFor="reminder_hours_before">
            <Input
              id="reminder_hours_before"
              name="reminder_hours_before"
              type="number"
              min={1}
              max={168}
              defaultValue={values.reminder_hours_before}
            />
          </Field>
        </CardContent>
      </Card>

      <div className="sticky bottom-4 z-10 flex justify-end">
        <Button type="submit" size="lg" disabled={pending} className="shadow-lg">
          {pending ? <Loader2 className="animate-spin" /> : <Save />}
          Simpan pengaturan
        </Button>
      </div>
    </form>
  );
}
