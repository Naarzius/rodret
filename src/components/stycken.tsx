import { cn } from "@/lib/utils";
import { rikTextTillPlain } from "@/lib/rik-text";

/**
 * Visar fritext med riktig styckeindelning: varje radbrytning blir ett eget
 * stycke med luft emellan, så att texten blir lätt att läsa.
 */
export function Stycken({ text, className }: { text?: string | null; className?: string }) {
  if (!text) return null;
  const stycken = rikTextTillPlain(text)
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return (
    <div className={cn("space-y-3", className)}>
      {stycken.map((s, i) => (
        <p key={i}>{s}</p>
      ))}
    </div>
  );
}
