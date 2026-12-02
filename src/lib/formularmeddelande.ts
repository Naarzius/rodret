import { TALHJALP } from "@/lib/sifferformat";
/** Presentation only: never changes validation, permissions or saved values. */
const kompletteringar = new Map<string, string>([
  [TALHJALP, TALHJALP],
  ["Titel krävs", "Skriv en titel och försök igen."],
  ["Titeln kan inte vara tom", "Skriv en titel och försök igen."],
  ["Namn krävs", "Fyll i namnet och försök igen."],
  ["Titel och enhet krävs", "Skriv en titel och välj vilken enhet det gäller. Försök sedan igen."],
  ["Enhet och titel krävs", "Välj vilken enhet det gäller och skriv en titel. Försök sedan igen."],
  ["Fyll i namn och e-post", "Fyll i både namn och e-postadress och försök igen."],
  ["Fyll i namn och e-post.", "Fyll i både namn och e-postadress och försök igen."],
  ["Namn och e-post behövs.", "Fyll i både namn och e-postadress och försök igen."],
  ["Fyll i ett namn", "Fyll i personens namn och försök igen."],
  ["Ange datum", "Välj datum för kontrollen och försök skicka in igen."],
  ["Välj typ och datum", "Välj vilken typ av påminnelse det gäller och ett datum. Försök sedan igen."],
  ["Lägg till minst en mottagare", "Välj vem rapporten ska skickas till och försök igen."],
  ["Lösenorden matchar inte", "De två lösenorden är olika. Skriv samma lösenord i båda fälten och försök igen."],
  ["Filen är för stor (max 20 MB)", "Välj en fil som är högst 20 MB och försök igen."],
  ["Skriv ett värde som ett tal.", "Skriv ett tal i värdefältet. Du kan använda komma eller punkt som decimaltecken, till exempel 1,0 eller 1.0. Försök sedan igen."],
  ...[
    "Skriv målets titel först", "Skriv en titel på målet", "Skriv namnet på personen",
    "Välj vilken enhet målverkstaden gäller", "Välj enhet", "Välj vilket affärsmål målet hör till",
    "Välj vilken enhet värdet gäller.", "Skriv kravets text", "Ange namn på åtgärden",
    "Skriv en motivering till chefen", "Beskriv vad som behöver kompletteras",
    "Beskriv avvikelsen så att den kan följas upp", "Motivera avvisningen",
    "Välj enhet först – personen behöver behörighet på en enhet.",
    "Du behöver välja ett delområde du ansvarar för.", "Välj ett delområde du ansvarar för.",
  ].map((text): [string, string] => [text, `${text.replace(/\.$/, "")}. Försök sedan igen.`]),
]);

const atkomst = new Map<string, string>([
  ["Du måste vara inloggad", "Logga in och försök igen."],
  ["Du måste vara inloggad för att skicka", "Logga in innan du skickar meddelandet."],
  ["Du saknar internkontrollbehörighet på den valda enheten", "Du har inte behörighet att arbeta med internkontroll på den valda enheten. Välj en enhet du har behörighet på eller kontakta din chef."],
  ["Du saknar rätt att redigera detta mål.", "Du har inte behörighet att ändra det här målet. Kontakta din chef om du behöver göra ändringar."],
]);

export function formularmeddelande(title: unknown, description?: unknown): {
  typ: "komplettering" | "atkomst";
  titel: string;
  beskrivning: string;
} | null {
  // Only reviewed messages are softened; unknown/operational failures stay errors.
  const numeric = [title, description].some((text) => typeof text === "string"
    && /^invalid input syntax for type (?:numeric|integer|bigint|smallint|real|double precision):\s*"[^"\r\n]*"$/i.test(text.trim()));
  if (numeric) return {
    typ: "komplettering", titel: "Kontrollera talet",
    beskrivning: "Ett tal kunde inte tolkas. Kontrollera målvärde och utgångsvärde om du för över mål. Komma och punkt går bra som decimaltecken, till exempel 1,0 eller 1.0. Undvik enheter och annan text i talfältet och försök igen.",
  };
  if (typeof title !== "string") return null;
  const komplettering = kompletteringar.get(title);
  if (komplettering) return { typ: "komplettering", titel: "En sak behöver kompletteras", beskrivning: komplettering };
  const tillgang = atkomst.get(title);
  if (tillgang) return { typ: "atkomst", titel: "Kontrollera din åtkomst", beskrivning: tillgang };
  return null;
}