"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { getHealth } from "@/lib/health";

const STEPS = [
  ["Upload", "Add PDF, TXT or Markdown files. They stay private to your account."],
  ["Ask", "Ask a question in plain words, the way you would ask a colleague."],
  ["Check the source", "Every claim links to the page and passage it came from."],
];

export default function Home() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [apiDown, setApiDown] = useState(false);

  useEffect(() => {
    if (session) router.replace("/chat");
  }, [session, router]);

  useEffect(() => {
    getHealth().catch(() => setApiDown(true));
  }, []);

  if (isPending || session) return null;
  return (
    <main className="mx-auto flex max-w-180 flex-col gap-10 px-4 py-16 md:py-24">
      <div className="flex items-center gap-2">
        <Logo />
        <span className="font-semibold">DocChat</span>
      </div>
      <h1 className="text-3xl font-semibold leading-tight md:text-4xl">
        Ask your documents. Every answer shows its source.
      </h1>
      <ol className="grid gap-6 md:grid-cols-3">
        {STEPS.map(([title, body], i) => (
          <li key={title} className="flex flex-col gap-1">
            <span className="text-sm font-medium text-accent">{i + 1}</span>
            <span className="font-medium">{title}</span>
            <span className="text-sm text-muted">{body}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <Link href="/signup" className={buttonClass("primary")}>
          Sign up
        </Link>
        <Link href="/login" className={buttonClass("secondary")}>
          Log in
        </Link>
      </div>
      {apiDown && (
        <p role="status" className="text-sm text-danger">
          The server isn&apos;t reachable right now. Try again in a minute.
        </p>
      )}
    </main>
  );
}
