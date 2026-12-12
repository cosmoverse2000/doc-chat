import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type StateProps = {
  icon: LucideIcon;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  tone?: "empty" | "error";
};

export function State({ icon: Icon, title, body, action, tone = "empty" }: StateProps) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line px-6 py-10 text-center"
    >
      <Icon className={`size-6 ${tone === "error" ? "text-danger" : "text-muted"}`} />
      <p className="font-medium text-ink">{title}</p>
      {body && <p className="max-w-sm text-sm text-muted">{body}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`motion-safe:animate-pulse rounded-control bg-surface ${className}`} />;
}
