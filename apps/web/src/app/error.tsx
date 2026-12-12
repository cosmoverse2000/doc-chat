"use client";

import { AlertCircle } from "lucide-react";

import { State } from "@/components/state";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-180 px-4 py-24">
      <State
        tone="error"
        icon={AlertCircle}
        title="Something went wrong"
        body="This page hit an unexpected error. Try again, or go back to your chats."
        action={
          <Button variant="secondary" size="sm" onClick={reset}>
            Try again
          </Button>
        }
      />
    </main>
  );
}
