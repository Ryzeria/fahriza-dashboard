"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { FileText, Loader2, Monitor, Moon, Sun } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { NAV_ITEMS } from "@/components/layout/nav-config";

type SearchResult = {
  id: string;
  type: string;
  typeLabel: string;
  title: string;
  subtitle?: string | null;
  href: string;
};

const CommandMenuContext = React.createContext<{ open: () => void } | null>(null);

export function useCommandMenu() {
  const ctx = React.useContext(CommandMenuContext);
  if (!ctx) throw new Error("useCommandMenu harus dipakai di dalam CommandMenuProvider");
  return ctx;
}

export function CommandMenuProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [loading, setLoading] = React.useState(false);
  const router = useRouter();
  const { setTheme } = useTheme();

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (res.ok) {
          const json = (await res.json()) as { results: SearchResult[] };
          setResults(json.results);
        }
      } catch {
        // permintaan dibatalkan atau jaringan bermasalah
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  const onOpenChange = React.useCallback((value: boolean) => {
    setOpen(value);
    if (!value) {
      setQuery("");
      setResults([]);
    }
  }, []);

  const run = React.useCallback(
    (fn: () => void) => {
      onOpenChange(false);
      fn();
    },
    [onOpenChange],
  );

  const q = query.trim().toLowerCase();
  const pages = NAV_ITEMS.filter((item) => {
    if (!q) return true;
    const hay = [item.title, item.description, ...(item.keywords ?? [])].join(" ").toLowerCase();
    return hay.includes(q);
  });
  const visibleResults = q.length >= 2 ? results : [];

  const value = React.useMemo(() => ({ open: () => setOpen(true) }), []);

  return (
    <CommandMenuContext.Provider value={value}>
      {children}
      <CommandDialog open={open} onOpenChange={onOpenChange} shouldFilter={false}>
        <CommandInput placeholder="Cari halaman, tugas, paper, catatan..." value={query} onValueChange={setQuery} />
        <CommandList>
          {loading && (
            <div className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Mencari...
            </div>
          )}
          {!loading && pages.length === 0 && visibleResults.length === 0 && (
            <CommandEmpty>Tidak ada hasil untuk &ldquo;{query}&rdquo;.</CommandEmpty>
          )}
          {visibleResults.length > 0 && (
            <>
              <CommandGroup heading="Data">
                {visibleResults.map((r) => (
                  <CommandItem
                    key={`${r.type}-${r.id}`}
                    value={`${r.type}-${r.id}`}
                    onSelect={() => run(() => router.push(r.href))}
                  >
                    <FileText />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate">{r.title}</span>
                      {r.subtitle && <span className="truncate text-xs text-muted-foreground">{r.subtitle}</span>}
                    </div>
                    <CommandShortcut className="tracking-normal">{r.typeLabel}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
            </>
          )}
          {pages.length > 0 && (
            <CommandGroup heading="Halaman">
              {pages.map((item) => (
                <CommandItem key={item.href} value={item.href} onSelect={() => run(() => router.push(item.href))}>
                  <item.icon />
                  <span>{item.title}</span>
                  <span className="ml-auto hidden truncate text-xs text-muted-foreground sm:block">
                    {item.description}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {!q && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Tema">
                <CommandItem value="tema-terang" onSelect={() => run(() => setTheme("light"))}>
                  <Sun /> Mode terang
                </CommandItem>
                <CommandItem value="tema-gelap" onSelect={() => run(() => setTheme("dark"))}>
                  <Moon /> Mode gelap
                </CommandItem>
                <CommandItem value="tema-sistem" onSelect={() => run(() => setTheme("system"))}>
                  <Monitor /> Ikuti sistem
                </CommandItem>
              </CommandGroup>
            </>
          )}
        </CommandList>
        <div className="flex items-center justify-between border-t px-4 py-2 text-[11px] text-muted-foreground">
          <span>
            <kbd className="rounded border bg-muted px-1 font-mono">↑↓</kbd> navigasi{" "}
            <kbd className="ml-2 rounded border bg-muted px-1 font-mono">Enter</kbd> buka
          </span>
          <span>
            <kbd className="rounded border bg-muted px-1 font-mono">Esc</kbd> tutup
          </span>
        </div>
      </CommandDialog>
    </CommandMenuContext.Provider>
  );
}
