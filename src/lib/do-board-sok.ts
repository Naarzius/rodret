import { rikTextTillPlain } from "@/lib/rik-text";

/** Searches only the card and checklist data supplied by the selected board. */
export function matcharKortSok(
  kort: { titel: string; beskrivning: string | null },
  punkter: readonly { text: string }[],
  sokning: string,
): boolean {
  const ord = sokning.trim().toLocaleLowerCase("sv").split(/\s+/).filter(Boolean);
  if (ord.length === 0) return true;
  const text = [kort.titel, kort.beskrivning, ...punkter.map((p) => p.text)]
    .map(rikTextTillPlain)
    .join(" ")
    .toLocaleLowerCase("sv");
  return ord.every((o) => text.includes(o));
}