"use client";

import Link from "next/link";

import { authClient } from "@/lib/auth-client";

export function SessionBar() {
  const { data, isPending } = authClient.useSession();

  if (isPending) return null;
  if (!data) {
    return (
      <p className="mt-4 text-sm">
        <Link className="underline" href="/login">
          Log in
        </Link>{" "}
        or{" "}
        <Link className="underline" href="/signup">
          sign up
        </Link>
      </p>
    );
  }
  return (
    <p className="mt-4 text-sm">
      Signed in as {data.user.email}{" "}
      <Link className="underline" href="/documents">
        Documents
      </Link>{" "}
      <Link className="underline" href="/chat">
        Chat
      </Link>{" "}
      <button className="underline" onClick={() => authClient.signOut()}>
        Sign out
      </button>
    </p>
  );
}
