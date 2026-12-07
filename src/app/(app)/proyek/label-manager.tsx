"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ColorPicker } from "@/components/layout/color-picker";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { deleteLabel, saveLabel } from "./actions";
import type { Label } from "./types";

export function LabelManager({ labels }: { labels: Label[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState("#6366f1");
  const [pending, startTransition] = React.useTransition();

  const add = () =>
    startTransition(async () => {
      const res = await saveLabel(null, { name, color });
      if (!res.ok) return void toast.error(res.error);
      setName("");
      toast.success("Label ditambahkan");
      router.refresh();
    });

  const remove = async (l: Label) => {
    if (!(await confirm({ title: `Hapus label "${l.name}"?`, description: "Label akan dilepas dari semua tugas." })))
      return;
    startTransition(async () => {
      const res = await deleteLabel(l.id);
      if (!res.ok) return void toast.error(res.error);
      router.refresh();
    });
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-9">
          <Tags /> Label
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold">Kelola label</p>
          {labels.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada label. Buat label seperti &ldquo;Klien&rdquo; atau &ldquo;Tesis&rdquo;.
            </p>
          ) : (
            <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
              {labels.map((l) => (
                <li key={l.id} className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-accent/60">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                  <span className="flex-1 truncate text-sm">{l.name}</span>
                  <Button variant="ghost" size="icon-sm" onClick={() => remove(l)} aria-label={`Hapus label ${l.name}`}>
                    <Trash2 className="text-muted-foreground" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex flex-col gap-2 border-t pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) add();
            }}
          >
            <div className="flex gap-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama label baru"
                maxLength={40}
                aria-label="Nama label baru"
              />
              <Button type="submit" size="icon" disabled={pending || !name.trim()} aria-label="Tambah label">
                {pending ? <Loader2 className="animate-spin" /> : <Plus />}
              </Button>
            </div>
            <ColorPicker value={color} onChange={setColor} />
          </form>
        </div>
      </PopoverContent>
    </Popover>
  );
}
