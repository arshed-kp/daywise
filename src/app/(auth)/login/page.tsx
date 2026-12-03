import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in"
};

export default async function LoginPage() {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">
        Welcome back
      </p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy-950">
        Sign in to DAYWISE
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Pick up where you left off. Your data is waiting locally.
      </p>

      <LoginForm />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to DAYWISE?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
