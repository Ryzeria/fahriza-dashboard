"use client";

import { MoreHorizontal, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Task } from "./types";
import type { TaskHandlers } from "./workspace";

export function TaskMenu({ task, handlers }: { task: Task; handlers: TaskHandlers }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Menu tugas ${task.title}`}
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={() => handlers.onEdit(task)}>
          <Pencil /> Ubah
        </DropdownMenuItem>
        {!task.parent_id && (
          <DropdownMenuItem onSelect={() => handlers.onAddSubtask(task)}>
            <Plus /> Tambah subtugas
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => handlers.onStartTimer(task)}>
          <Play /> Mulai fokus
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => handlers.onDelete(task)}>
          <Trash2 /> Hapus
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
