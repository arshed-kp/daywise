import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Create account"
};

export default async function RegisterPage() {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">
        Start fresh
      </p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy-950">
        Create your private space
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        One account for your tasks, documents, money, learning and family.
      </p>

      <RegisterForm />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
