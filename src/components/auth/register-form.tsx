"use client";

import { useActionState } from "react";
import { LockKeyhole, Mail, UserRound } from "lucide-react";
import { registerAction, type AuthState } from "@/actions/auth";
import { FormMessage } from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";

export function RegisterForm() {
  const [state, formAction] = useActionState<AuthState, FormData>(registerAction, null);

  return (
    <form action={formAction} className="mt-7 space-y-4">
      <FormMessage message={state?.error} />

      <div className="space-y-2">
        <Label htmlFor="name">Full name</Label>
        <div className="relative">
          <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Your name"
            className="pl-9"
            required
          />
        </div>
        {state?.fieldErrors?.name ? (
          <p className="text-xs text-rose-600">{state.fieldErrors.name[0]}</p>
        ) : null}
      </div>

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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="8+ characters"
              className="pl-9"
              required
              minLength={8}
            />
          </div>
          {state?.fieldErrors?.password ? (
            <p className="text-xs text-rose-600">{state.fieldErrors.password[0]}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm</Label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat password"
              className="pl-9"
              required
              minLength={8}
            />
          </div>
          {state?.fieldErrors?.confirmPassword ? (
            <p className="text-xs text-rose-600">
              {state.fieldErrors.confirmPassword[0]}
            </p>
          ) : null}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Your password is hashed with bcrypt before it is stored. DAYWISE never sends
        your data to an external account provider.
      </p>

      <SubmitButton className="w-full" size="lg" pendingText="Creating account...">
        Create account
      </SubmitButton>
    </form>
  );
}
