import { z } from "zod";
import { rikTextTillPlain } from "./rik-text";

export const MalforslagSchema = z.object({
  komplettering: z.string(),
  forslag: z.array(
    z.object({
      titel: z.string(),
      malformulering: z.string(),
      beskrivning: z.string(),
      affarsmal_id: z.string(),
      kallor: z.array(z.object({ id: z.string(), citat: z.string() })),
    }),
  ),
});
export type Malforslag = z.infer<typeof MalforslagSchema>["forslag"][number];
export type Malunderlag = { id: string; namn: string; text: string };
export type MalforslagResult = {
  komplettering: string;
  forslag: (Malforslag & { underlag: Malunderlag[] })[];
};

/** Only verifiable workshop excerpts can justify a suggestion; never save or rank here. */
export function granskaMalforslag(
  resultat: z.infer<typeof MalforslagSchema>,
  underlag: Malunderlag[],
  affarsIds: Set<string>,
): MalforslagResult {
  const forslag = resultat.forslag
    .flatMap((f) => {
      const kallor = f.kallor.filter(
        (k) =>
          k.citat.trim().length > 0 &&
          underlag.some((u) => u.id === k.id && u.text.includes(k.citat)),
      );
      if (
        !kallor.length ||
        !affarsIds.has(f.affarsmal_id) ||
        !f.titel.trim() ||
        !f.malformulering.trim()
      )
        return [];
      return [
        {
          ...f,
          titel: rikTextTillPlain(f.titel),
          malformulering: rikTextTillPlain(f.malformulering),
          beskrivning: rikTextTillPlain(f.beskrivning),
          kallor,
          underlag: kallor.flatMap((k) => {
            const u = underlag.find((x) => x.id === k.id);
            return u ? [{ ...u, text: k.citat }] : [];
          }),
        },
      ];
    })
    .slice(0, 5);
  return {
    forslag,
    komplettering: forslag.length
      ? resultat.komplettering
      : resultat.komplettering ||
        "Beskriv vad ni vill förändra och hur det önskade läget ska märkas. Rodret behöver mer av ert resonemang för att formulera mål.",
  };
}

export function malforslagTillText(f: Pick<Malforslag, "malformulering" | "beskrivning">) {
  return [f.malformulering, f.beskrivning].filter(Boolean).join("\n\n");
}

export const SparadeMalforslagSchema = MalforslagSchema.extend({
  forslag: z.array(MalforslagSchema.shape.forslag.element.extend({
    id: z.string().uuid(),
    underlag: z.array(z.object({ id: z.string(), namn: z.string(), text: z.string() })),
  })),
});
export type SparadeMalforslag = z.infer<typeof SparadeMalforslagSchema>;

export function sparatMalforslag(id: string, utkast: ({ malforslagId?: string } | null)[]) {
  return utkast.some((u) => u?.malforslagId === id);
}
