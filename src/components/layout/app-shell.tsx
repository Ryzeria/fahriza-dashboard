"use client";

import * as React from "react";
import { Menu, Search } from "lucide-react";
import { AppSidebar, SidebarNav } from "@/components/layout/app-sidebar";
import { CommandMenuProvider, useCommandMenu } from "@/components/layout/command-menu";
import { ConfirmProvider } from "@/components/layout/confirm-dialog";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";

const SIDEBAR_COOKIE = "sidebar_collapsed";

function SearchButton() {
  const { open } = useCommandMenu();
  return (
    <>
      <button
        type="button"
        onClick={open}
        className="hidden h-9 w-full max-w-md items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground shadow-xs transition-colors hover:bg-accent/60 md:flex"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Cari apa saja...</span>
        <kbd className="pointer-events-none rounded-md border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium">
          Ctrl K
        </kbd>
      </button>
      <Button variant="ghost" size="icon" className="md:hidden" onClick={open} aria-label="Cari">
        <Search className="size-[18px]" />
      </Button>
    </>
  );
}

export function AppShell({
  children,
  defaultCollapsed,
  user,
}: {
  children: React.ReactNode;
  defaultCollapsed: boolean;
  user: { name: string | null; email: string | null };
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const toggle = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  }, []);

  return (
    <TooltipProvider>
      <CommandMenuProvider>
        <ConfirmProvider>
          <div className="flex min-h-dvh">
            <AppSidebar collapsed={collapsed} onToggle={toggle} />

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetContent side="left" className="w-72 bg-sidebar p-0">
                <SheetHeader className="h-16 justify-center px-4">
                  <SheetTitle className="sr-only">Menu navigasi</SheetTitle>
                  <SheetDescription className="sr-only">Pilih modul yang ingin dibuka</SheetDescription>
                  <Logo />
                </SheetHeader>
                <div className="overflow-y-auto px-3 pb-6">
                  <SidebarNav onNavigate={() => setMobileOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>

            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-30 flex h-16 print:hidden items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 sm:px-6">
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Buka menu"
                >
                  <Menu className="size-5" />
                </Button>
                <div className="lg:hidden">
                  <Logo compact />
                </div>
                <div className="flex flex-1 items-center justify-end gap-1 md:justify-between md:gap-4">
                  <SearchButton />
                  <div className="flex items-center gap-1">
                    <ThemeToggle />
                    <UserMenu name={user.name} email={user.email} />
                  </div>
                </div>
              </header>
              <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0">{children}</main>
            </div>
          </div>
        </ConfirmProvider>
      </CommandMenuProvider>
    </TooltipProvider>
  );
}
