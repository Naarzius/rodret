import { aiFelmeddelande } from "@/lib/ai-fel";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const ImportInput = z
  .object({
    ar: z.number(),
    fileName: z.string().optional(),
    mimeType: z.string().optional(),
    base64: z.string().optional(),
    text: z.string().optional(),
  })
  .refine((d) => Boolean(d.base64) || Boolean(d.text && d.text.trim().length > 0), {
    message: "Ingen affärsplan att läsa",
  });

const ImportResponse = z.object({
  malomraden: z
    .array(
      z.object({
        titel: z.string(),
        beskrivning: z.string().nullable().optional().default(""),
        affarsmal: z
          .array(
            z.object({
              titel: z.string(),
              beskrivning: z.string().nullable().optional().default(""),
            }),
          )
          .default([]),
      }),
    )
    .default([]),
  anmarkningar: z.array(z.string()).default([]),
});

export type AffarsplanImportResult = z.infer<typeof ImportResponse>;

/** Tolkar AI-svar som JSON även om det är inlindat i ```json-block eller har text runt om. */
function tolkaJson(raw: string): unknown {
  const s = raw.trim();
  const forsok = (t: string) => {
    try {
      return JSON.parse(t) as unknown;
    } catch {
      return undefined;
    }
  };
  let r = forsok(s);
  if (r !== undefined) return r;
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) {
    r = forsok(fence[1].trim());
    if (r !== undefined) return r;
  }
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a >= 0 && b > a) return forsok(s.slice(a, b + 1));
  return undefined;
}

const SYSTEM_PROMPT = `Du är Rodret, ett transkriberingsverktyg för Exempelbolaget (Organisationen).

Din ENDA uppgift är att skriva av affärsplanens målområden och affärsmål ORDAGRANT ur dokumentet.

ABSOLUTA REGLER:
- Kopiera text exakt tecken för tecken som den står i dokumentet. Ingen omskrivning, ingen sammanfattning, ingen förkortning, ingen förbättring av språk, ingen ändring av ordföljd, ingen rättning av stavning eller skiljetecken.
- Hitta ALDRIG på målområden, affärsmål eller beskrivningar som inte står i dokumentet.
- Tolka inte, dra inga slutsatser, lägg inte till egna rubriker eller kategorier.
- Om ett affärsmål saknar beskrivning i dokumentet: lämna beskrivningen tom (""). Fyll aldrig i något själv.
- Behåll dokumentets ordning på målområden och affärsmål.
- Behåll originalets versaler/gemener och radbrytningar i beskrivningar.
- Om du är osäker på om något är ett målområde eller ett affärsmål: ta med det som du bäst kan och notera osäkerheten i "anmarkningar". Anmärkningar är den ENDA plats där du får skriva egna ord.

Svara ENDAST med giltig JSON i exakt detta format:
{
  "malomraden": [
    {
      "titel": "ordagrann rubrik för målområdet",
      "beskrivning": "ordagrann brödtext som hör till målområdet, eller tom sträng",
      "affarsmal": [
        { "titel": "ordagrann rubrik/formulering för affärsmålet", "beskrivning": "ordagrann text, eller tom sträng" }
      ]
    }
  ],
  "anmarkningar": ["Eventuella noteringar om otydligheter i dokumentet"]
}`;

export const laesAffarsplan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ImportInput.parse(data))
  .handler(async ({ data }) => {
    const apiKey = process.env['AI_API_KEY'];
    if (!apiKey) throw new Error("AI_API_KEY saknas");

    const instruktion = `Skriv av målområden och affärsmål ur Organisationens affärsplan för ${data.ar}. Ordagrant, utan egna tolkningar.`;

    const content: unknown[] = [{ type: "text", text: instruktion }];
    if (data.base64) {
      const mime = data.mimeType || "application/pdf";
      if (mime === "application/pdf") {
        content.push({
          type: "file",
          file: {
            filename: data.fileName || "affarsplan.pdf",
            file_data: `data:${mime};base64,${data.base64}`,
          },
        });
      } else {
        throw new Error(
          "Endast PDF kan läsas direkt. Spara Word-dokumentet som PDF, eller klistra in texten.",
        );
      }
    } else {
      content.push({ type: "text", text: `DOKUMENTETS TEXT:\n\n${data.text}` });
    }

    const res = await fetch("https://example.invalid/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
      body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429)
        throw new Error("AI-tjänsten är tillfälligt överbelastad – försök igen om en stund.");
      if (res.status === 402) throw new Error("AI-krediten är slut. Fyll på i inställningarna.");
      throw new Error(aiFelmeddelande(res.status));
    }

    const payload = (await res.json()) as {
      choices?: { message?: { content?: string }; finish_reason?: string }[];
    };
    const raw = payload.choices?.[0]?.message?.content ?? "";
    const finish = payload.choices?.[0]?.finish_reason;
    const parsed = tolkaJson(raw);
    if (parsed === undefined) {
      console.error("Affärsplan-import: ogiltig JSON", { finish, start: raw.slice(0, 300), end: raw.slice(-300) });
      if (finish === "length")
        throw new Error("Affärsplanen var för lång för att läsas på en gång. Prova att klistra in texten i delar.");
      throw new Error("AI-svaret gick inte att tolka. Försök igen.");
    }
    return ImportResponse.parse(parsed);
  });

const TextInput = z.object({
  fileName: z.string().optional(),
  base64: z.string().min(1),
});

/** Skriver av HELA affärsplanen ordagrant som markdown – underlag för AI-stödet. */
export const transkriberaAffarsplan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => TextInput.parse(data))
  .handler(async ({ data }) => {
    const apiKey = process.env['AI_API_KEY'];
    if (!apiKey) throw new Error("AI_API_KEY saknas");
    const res = await fetch("https://example.invalid/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
      body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        messages: [
          {
            role: "system",
            content:
              "Du är ett transkriberingsverktyg. Skriv av HELA dokumentet ordagrant som markdown, sida för sida, med rubriken '## Page N' före varje sida. Tabeller skrivs som markdown-tabeller. Ingen sammanfattning, ingen omskrivning, inga egna kommentarer. Svara endast med texten.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Skriv av hela affärsplanen ordagrant." },
              {
                type: "file",
                file: {
                  filename: data.fileName || "affarsplan.pdf",
                  file_data: `data:application/pdf;base64,${data.base64}`,
                },
              },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      if (res.status === 429) throw new Error("AI-tjänsten är överbelastad – försök igen om en stund.");
      if (res.status === 402) throw new Error("AI-krediten är slut.");
      throw new Error(aiFelmeddelande(res.status));
    }
    const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = (payload.choices?.[0]?.message?.content ?? "").trim();
    if (text.length < 500) throw new Error("Kunde inte läsa hela dokumentet.");
    return { text };
  });
