import type { Metadata } from "next";
import type { ReactNode } from "react";

// The page is a client component, so its tab title is set here
export const metadata: Metadata = { title: "Chat" };

export default function ChatLayout({ children }: { children: ReactNode }) {
  return children;
}
