import { FileQuestion } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { State } from "@/components/state";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <main className="mx-auto max-w-180 px-4 py-24">
      <State
        icon={FileQuestion}
        title="Page not found"
        body="This page doesn't exist, or it belongs to another account."
        action={
          <Link href="/chat" className={buttonClass("secondary", "sm")}>
            Go to chats
          </Link>
        }
      />
    </main>
  );
}
