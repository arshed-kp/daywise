"use client";

import { useActionState } from "react";
import { Mail, LockKeyhole } from "lucide-react";
import { loginAction, type AuthState } from "@/actions/auth";
import { FormMessage } from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";

export function LoginForm() {
  const [state, formAction] = useActionState<AuthState, FormData>(loginAction, null);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <FormMessage message={state?.error} />

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="pl-9"
            required
          />
        </div>
        {state?.fieldErrors?.email ? (
          <p className="text-xs text-rose-600">{state.fieldErrors.email[0]}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            className="pl-9"
            required
          />
        </div>
        {state?.fieldErrors?.password ? (
          <p className="text-xs text-rose-600">{state.fieldErrors.password[0]}</p>
        ) : null}
      </div>

      <SubmitButton className="w-full" size="lg" pendingText="Signing in...">
        Sign in
      </SubmitButton>
    </form>
  );
}
