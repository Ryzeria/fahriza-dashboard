import {
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarDays,
  CandlestickChart,
  FlaskConical,
  FolderKanban,
  GraduationCap,
  HeartPulse,
  LayoutDashboard,
  NotebookPen,
  Repeat,
  Settings,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
  keywords?: string[];
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Ikhtisar",
    items: [
      {
        title: "Beranda",
        href: "/",
        icon: LayoutDashboard,
        description: "Ringkasan hari ini",
        keywords: ["home", "dashboard"],
      },
      {
        title: "Statistik",
        href: "/statistik",
        icon: BarChart3,
        description: "Statistik gabungan lintas modul",
        keywords: ["analitik"],
      },
    ],
  },
  {
    label: "Kerja",
    items: [
      {
        title: "Proyek & Tugas",
        href: "/proyek",
        icon: FolderKanban,
        description: "Proyek, tugas, kanban, timeline, pomodoro",
        keywords: ["task", "todo", "kanban", "gantt"],
      },
      {
        title: "Kalender",
        href: "/kalender",
        icon: CalendarDays,
        description: "Agenda dan semua tenggat",
        keywords: ["jadwal", "agenda"],
      },
      {
        title: "Target",
        href: "/target",
        icon: Target,
        description: "Target jangka panjang",
        keywords: ["goal", "okr"],
      },
    ],
  },
  {
    label: "Riset & Akademik",
    items: [
      {
        title: "Riset",
        href: "/riset",
        icon: FlaskConical,
        description: "Pelacak paper dan jurnal Scopus",
        keywords: ["paper", "jurnal", "scopus", "publikasi"],
      },
      {
        title: "Akademik",
        href: "/akademik",
        icon: GraduationCap,
        description: "Jadwal kuliah, tugas, dan nilai S2",
        keywords: ["kuliah", "s2", "nilai"],
      },
      {
        title: "Daftar Bacaan",
        href: "/bacaan",
        icon: BookMarked,
        description: "Buku, artikel, dan paper untuk dibaca",
        keywords: ["buku", "reading"],
      },
    ],
  },
  {
    label: "Diri",
    items: [
      {
        title: "Habit",
        href: "/habit",
        icon: Repeat,
        description: "Kebiasaan harian dan mingguan",
        keywords: ["kebiasaan", "streak"],
      },
      {
        title: "Kesehatan",
        href: "/kesehatan",
        icon: HeartPulse,
        description: "Diet, olahraga, air, dan berat badan",
        keywords: ["diet", "kalori", "olahraga", "berat"],
      },
      {
        title: "Jurnal & Catatan",
        href: "/jurnal",
        icon: NotebookPen,
        description: "Jurnal harian dan catatan",
        keywords: ["catatan", "note", "diary"],
      },
    ],
  },
  {
    label: "Keuangan",
    items: [
      {
        title: "Keuangan",
        href: "/keuangan",
        icon: Wallet,
        description: "Pemasukan, pengeluaran, anggaran",
        keywords: ["uang", "budget", "anggaran"],
      },
      {
        title: "Trading",
        href: "/trading",
        icon: CandlestickChart,
        description: "Watchlist, sinyal, backtest, paper trading",
        keywords: ["saham", "crypto", "sinyal"],
      },
    ],
  },
  {
    label: "Sistem",
    items: [
      {
        title: "Pengaturan",
        href: "/pengaturan",
        icon: Settings,
        description: "Profil, satuan, API key, backup",
        keywords: ["setting", "profil", "api"],
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Ikon bantu untuk kartu "bacaan" agar tidak tabrakan dengan ikon BookMarked. */
export const ReadingIcon = BookOpen;
