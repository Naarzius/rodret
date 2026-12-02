import { aiFelmeddelande } from "@/lib/ai-fel";
/** Anropar Lovable AI (strömmande) och returnerar svaret tolkat mot ett strikt JSON-schema. */
export async function aiJson<T>(opts: {
  system: string;
  user: string;
  schemaNamn: string;
  schema: Record<string, unknown>;
}): Promise<T> {
  const apiKey = process.env["AI_API_KEY"];
  if (!apiKey) throw new Error("AI_API_KEY saknas");

  const res = await fetch("https://example.invalid/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      stream: true,
      reasoning: { effort: "low" },
      text: {
        format: { type: "json_schema", name: opts.schemaNamn, strict: true, schema: opts.schema },
      },
      input: [
        { role: "system", content: [{ type: "input_text", text: opts.system }] },
        { role: "user", content: [{ type: "input_text", text: opts.user }] },
      ],
    }),
  });

  if (!res.ok || !res.body) {
    const t = await res.text();
    if (res.status === 429) throw new Error("AI är hårt belastad just nu, försök igen om en stund.");
    if (res.status === 402)
      throw new Error("AI-krediter tog slut. Fyll på i arbetsytans faktureringsinställningar.");
    throw new Error(aiFelmeddelande(res.status));
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffert = "";
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffert += decoder.decode(value, { stream: true });
    const rader = buffert.split("\n");
    buffert = rader.pop() ?? "";
    for (const rad of rader) {
      if (!rad.startsWith("data:")) continue;
      const p = rad.slice(5).trim();
      if (!p || p === "[DONE]") continue;
      try {
        const h = JSON.parse(p) as { type?: string; delta?: string; response?: { output_text?: string } };
        if (h.type === "response.output_text.delta" && typeof h.delta === "string") text += h.delta;
        else if (h.type === "response.completed" && h.response?.output_text && !text)
          text = h.response.output_text;
      } catch {
        /* ignorera */
      }
    }
  }
  const start = text.indexOf("{");
  const slut = text.lastIndexOf("}");
  if (start < 0 || slut < start) throw new Error("AI hann inte ge något svar, försök igen.");
  return JSON.parse(text.slice(start, slut + 1)) as T;
}
