"use client";

import { signInSchema, signUpSchema } from "@doc-chat/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SyntheticEvent } from "react";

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
    router.push("/");
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="text-2xl font-semibold">
        {isSignup ? "Create account" : "Log in"}
      </h1>
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-3">
        {isSignup && (
          <input
            name="name"
            placeholder="Name"
            autoComplete="name"
            className="rounded border border-neutral-300 px-3 py-2"
          />
        )}
        <input
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          className="rounded border border-neutral-300 px-3 py-2"
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          className="rounded border border-neutral-300 px-3 py-2"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          disabled={pending}
          className="rounded bg-neutral-900 px-3 py-2 text-white disabled:opacity-50"
        >
          {isSignup ? "Sign up" : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-sm text-neutral-600">
        {isSignup ? "Have an account? " : "New here? "}
        <Link className="underline" href={isSignup ? "/login" : "/signup"}>
          {isSignup ? "Log in" : "Sign up"}
        </Link>
      </p>
    </main>
  );
}
