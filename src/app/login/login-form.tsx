"use client";

import { useActionState, useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { sendMagicLink, signInWithPassword, type LoginState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

const initialState: LoginState = {};

export function LoginForm({ next, callbackError }: { next: string; callbackError?: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [passwordState, passwordAction, passwordPending] = useActionState(signInWithPassword, initialState);
  const [magicState, magicAction, magicPending] = useActionState(sendMagicLink, initialState);

  const state = mode === "password" ? passwordState : magicState;
  const error = state.error ?? callbackError;

  return (
    <div className="flex flex-col gap-5">
      <form action={mode === "password" ? passwordAction : magicAction} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="nama@email.com"
            required
            autoFocus
          />
        </div>
        {mode === "password" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Kata sandi</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={6}
            />
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        {mode === "magic" && magicState.message && (
          <p role="status" className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
            {magicState.message}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={passwordPending || magicPending}>
          {(passwordPending || magicPending) && <Loader2 className="animate-spin" />}
          {mode === "password" ? "Masuk" : "Kirim tautan masuk"}
        </Button>
      </form>

      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">atau</span>
        <Separator className="flex-1" />
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => setMode((m) => (m === "password" ? "magic" : "password"))}
      >
        <Mail />
        {mode === "password" ? "Masuk dengan tautan email" : "Masuk dengan kata sandi"}
      </Button>
    </div>
  );
}
