import { ArrowUp } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type SyntheticEvent } from "react";

import { Button } from "@/components/ui/button";

export function Composer({ onSend, pending }: { onSend: (text: string) => void; pending: boolean }) {
  const [value, setValue] = useState("");
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const text = value.trim();

  function submit(e?: SyntheticEvent) {
    e?.preventDefault();
    if (!text || pending) return;
    onSend(text);
    setValue("");
    if (areaRef.current) areaRef.current.style.height = "auto"; // undo the auto-grow
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-end gap-2 rounded-panel border border-line bg-canvas p-2 shadow-[0_4px_16px_rgb(31_35_40/0.08)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent"
    >
      <textarea
        ref={areaRef}
        value={value}
        rows={1}
        maxLength={2000}
        aria-label="Ask about your documents"
        placeholder="Ask about your documents"
        onChange={(e) => {
          setValue(e.target.value);
          // Auto-grow; max-h caps it at 8 rows and scrolls beyond that
          e.target.style.height = "auto";
          e.target.style.height = `${e.target.scrollHeight}px`;
        }}
        onKeyDown={onKeyDown}
        className="max-h-50 min-h-10 flex-1 resize-none overflow-y-auto bg-transparent px-2 py-2 text-sm leading-6 outline-none focus-visible:outline-none"
      />
      <Button type="submit" size="sm" aria-label="Send" disabled={!text || pending} className="size-9 px-0">
        <ArrowUp className="size-4" />
      </Button>
    </form>
  );
}
