// Same mark as app/icon.svg, inline so it scales with text
export function Logo({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <path d="M7 3h13l6 6v20H7z" fill="var(--color-accent)" />
      <path d="M20 3v6h6" fill="#fff" fillOpacity="0.45" />
      <path d="M14 14h-2.5v10H14M19 14h2.5v10H19" fill="none" stroke="#fff" strokeWidth="2.2" />
    </svg>
  );
}
