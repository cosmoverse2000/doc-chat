"use client";

import { signInSchema, signUpSchema } from "@doc-chat/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SyntheticEvent } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isSignup = mode === "signup";

  async function submit(form: Record<string, unknown>): Promise<string | null> {
    const invalid = "Enter a name, a valid email and a password of 8+ characters.";
    if (isSignup) {
      const parsed = signUpSchema.safeParse(form);
      if (!parsed.success) return invalid;
      const { error: err } = await authClient.signUp.email(parsed.data);
      return err ? (err.message ?? "Something went wrong.") : null;
    }
    const parsed = signInSchema.safeParse(form);
    if (!parsed.success) return invalid;
    const { error: err } = await authClient.signIn.email(parsed.data);
    return err ? (err.message ?? "Something went wrong.") : null;
  }

  async function onSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const message = await submit(
      Object.fromEntries(new FormData(e.currentTarget)),
    );
    setPending(false);
    if (message) {
      setError(message);
      return;
    }
    router.push("/chat");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-95 rounded-panel border border-line bg-canvas p-6">
        <Link href="/" aria-label="DocChat home" className="inline-block">
          <Logo className="size-8" />
        </Link>
        <h1 className="mt-4 text-xl font-semibold">{isSignup ? "Create your account" : "Log in"}</h1>
        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
          {isSignup && <Input label="Name" name="name" autoComplete="name" />}
          <Input label="Email" name="email" type="email" autoComplete="email" />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
          />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button type="submit" loading={pending}>
            {isSignup ? "Sign up" : "Log in"}
          </Button>
        </form>
        <p className="mt-4 text-sm text-muted">
          {isSignup ? "Have an account? " : "New here? "}
          <Link className="text-accent underline" href={isSignup ? "/login" : "/signup"}>
            {isSignup ? "Log in" : "Sign up"}
          </Link>
        </p>
      </div>
    </main>
  );
}
