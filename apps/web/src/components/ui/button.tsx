import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

const VARIANT = {
  primary: "bg-accent text-white hover:bg-accent/90",
  secondary: "border border-line bg-canvas text-ink hover:bg-surface",
  ghost: "text-muted hover:bg-surface hover:text-ink",
  danger: "bg-danger text-white hover:bg-danger/90",
};

const SIZE = { sm: "h-8 px-2.5 text-sm", md: "h-10 px-4 text-sm" };

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANT;
  size?: keyof typeof SIZE;
  loading?: boolean;
};

export function buttonClass(variant: keyof typeof VARIANT = "primary", size: keyof typeof SIZE = "md") {
  return `relative inline-flex items-center justify-center gap-2 rounded-control font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT[variant]} ${SIZE[size]}`;
}

export function Button({
  variant,
  size,
  loading = false,
  disabled,
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${buttonClass(variant, size)} ${className}`}
    >
      {/* The label stays in the layout while loading so the width doesn't jump */}
      <span className={`inline-flex items-center gap-2 ${loading ? "invisible" : ""}`}>{children}</span>
      {loading && <Loader2 className="absolute size-4 motion-safe:animate-spin" />}
    </button>
  );
}
