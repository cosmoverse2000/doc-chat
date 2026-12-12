import { FileText, LogOut, Menu, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type MouseEvent, type ReactNode } from "react";

import { Logo } from "@/components/logo";
import { Button, buttonClass } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

type AppShellProps = {
  children: ReactNode;
  chats?: ReactNode;
  documentCount?: number;
  onNewChat?: () => void;
};

export function AppShell({ children, chats, documentCount, onNewChat }: AppShellProps) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);

  async function signOut() {
    await authClient.signOut();
    router.push("/");
  }

  // On small screens the rail is an overlay: close it once something inside is picked
  function closeOnPick(e: MouseEvent) {
    if (e.target instanceof Element && e.target.closest("a,button")) setOpen(false);
  }

  return (
    <div className="min-h-screen md:flex">
      <header className="flex items-center gap-2 border-b border-line px-3 py-2 md:hidden">
        <Button variant="ghost" size="sm" aria-label="Open menu" onClick={() => setOpen(true)}>
          <Menu className="size-5" />
        </Button>
        <Logo className="size-5" />
        <span className="font-semibold">DocChat</span>
      </header>
      <aside
        onClick={closeOnPick}
        className={`${open ? "flex" : "hidden"} fixed inset-0 z-20 w-full flex-col gap-4 bg-surface p-3 md:sticky md:top-0 md:flex md:h-screen md:w-65 md:shrink-0 md:border-r md:border-line`}
      >
        <div className="flex items-center gap-2 px-1">
          <Logo />
          <Link href="/chat" className="font-semibold">
            DocChat
          </Link>
          <Button variant="ghost" size="sm" aria-label="Close menu" className="ml-auto md:hidden">
            <X className="size-5" />
          </Button>
        </div>
        {onNewChat ? (
          <Button variant="secondary" onClick={onNewChat}>
            <Plus className="size-4" /> New chat
          </Button>
        ) : (
          <Link href="/chat" className={buttonClass("secondary")}>
            <Plus className="size-4" /> New chat
          </Link>
        )}
        <nav aria-label="Chats" className="min-h-0 flex-1 overflow-y-auto">
          {chats}
        </nav>
        <Link
          href="/documents"
          className="flex items-center gap-2 rounded-control px-2 py-1.5 text-sm text-ink hover:bg-canvas"
        >
          <FileText className="size-4 text-muted" />
          Documents{documentCount === undefined ? "" : ` (${documentCount})`}
        </Link>
        <div className="flex items-center gap-2 border-t border-line pt-3 text-sm">
          <span className="min-w-0 flex-1 truncate text-muted">{session?.user.email}</span>
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-180 px-4 py-6 md:py-10">{children}</div>
      </main>
    </div>
  );
}
