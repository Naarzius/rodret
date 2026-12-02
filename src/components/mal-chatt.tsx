import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Send, Smile, SmilePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

export function tidSedan(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 60) return `${Math.max(min, 1)} min sedan`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} tim sedan`;
  const d = Math.round(h / 24);
  return d === 1 ? "igår" : `${d} dagar sedan`;
}

const EMOJIS = ["👍", "🎉", "❤️", "😊", "🙏", "👏", "🔥", "✅", "💪", "😅", "🤔", "🚀"];

const EMOJI_GRUPPER: { namn: string; emojis: string[] }[] = [
  {
    namn: "Vanliga",
    emojis: ["👍", "👎", "🎉", "❤️", "🙏", "👏", "🔥", "✅", "💪", "🚀", "⭐", "💯"],
  },
  {
    namn: "Smileys",
    emojis: [
      "😀","😃","😄","😁","😆","😅","😂","🤣","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙","😋","😛","😜","🤪","😝","🤗","🤭","🤫","🤔","🤐","😐","😑","😶","😏","😒","🙄","😬","😮","😯","😴","🤤","😪","😵","🤯","🥳","😎","🤓","🧐","😕","😟","🙁","😢","😭","😤","😠","😡","🥺","😱","😳","🤝","🫡","🫶",
    ],
  },
  {
    namn: "Gester",
    emojis: ["👋","🤚","✋","👌","🤌","✌️","🤞","🤟","🤙","👈","👉","👆","👇","☝️","👊","🤛","🤜","🙌","👐","🤲","💅","💪","🦾","🧠","👀","👂","🗣️"],
  },
  {
    namn: "Arbete & mål",
    emojis: ["🎯","📈","📉","📊","🗓️","📅","⏰","⏳","📌","📎","📝","🗒️","📁","💼","🏆","🥇","🏅","🔍","💡","⚙️","🔧","🔒","🔓","📣","📢","✉️","☑️","❌","⚠️","❗","❓","♻️","🏢","🏗️","🔑","💰","💸","🧾"],
  },
  {
    namn: "Övrigt",
    emojis: ["☕","🍀","🌟","✨","🌈","☀️","🌧️","❄️","🍰","🍕","🎂","🎁","🎈","🚗","✈️","🏠","⚽","🎵","🐝","🐶","🐱","🌱","🌍"],
  },
];

export function MalChatt({
  malId,
  userId,
  userNamn,
  onTillbaka,
  onOppnaMal,
  lankTill = "mal",
  motpartNamn = "Målgranskarna",
  visaNavigering = true,
}: {
  malId: string;
  userId: string;
  userNamn: string;
  onTillbaka: () => void;
  onOppnaMal: () => void;
  /** Vart "Öppna målet" pekar. */
  lankTill?: "mal" | "granskning";
  motpartNamn?: string;
  visaNavigering?: boolean;
}) {
  const [text, setText] = useState("");
  const [skickar, setSkickar] = useState(false);
  const [visaEmoji, setVisaEmoji] = useState(false);
  const [reagerarPa, setReagerarPa] = useState<string | null>(null);

  // Riktig inloggad användare (RLS kräver auth.uid() = forfattare_id)
  const authUser = useQuery({
    queryKey: ["auth-user-chatt"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data.user ?? null;
    },
    staleTime: 5 * 60 * 1000,
  });
  const skrivId = authUser.data?.id ?? "";
  const skrivNamn =
    userNamn || (authUser.data?.email ? authUser.data.email.split("@")[0] : "") || null;

  const trad = useQuery({
    queryKey: ["mal-chatt", malId],
    refetchInterval: 15000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mal_kommentar")
        .select("id, forfattare_id, forfattare_namn, meddelande, created_at")
        .eq("mal_id", malId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const kommentarIds = useMemo(() => (trad.data ?? []).map((p) => p.id), [trad.data]);

  const reaktioner = useQuery({
    queryKey: ["mal-chatt-reaktioner", malId, kommentarIds.length],
    enabled: kommentarIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mal_kommentar_reaktion")
        .select("id, kommentar_id, user_id, user_namn, emoji")
        .in("kommentar_id", kommentarIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const toggleReaktion = async (kommentarId: string, emoji: string) => {
    if (!skrivId) return;
    const befintlig = (reaktioner.data ?? []).find(
      (r) => r.kommentar_id === kommentarId && r.user_id === skrivId && r.emoji === emoji,
    );
    if (befintlig) {
      const { error } = await supabase
        .from("mal_kommentar_reaktion")
        .delete()
        .eq("id", befintlig.id);
      if (error) return toast.error("Kunde inte ta bort reaktionen");
    } else {
      const { error } = await supabase.from("mal_kommentar_reaktion").insert({
        kommentar_id: kommentarId,
        user_id: skrivId,
        user_namn: skrivNamn,
        emoji,
      });
      if (error) return toast.error("Kunde inte reagera", { description: error.message });
    }
    reaktioner.refetch();
  };

  const skicka = async () => {
    const t = text.trim();
    if (!t) return;
    if (!skrivId) return toast.error("Du måste vara inloggad för att skicka");
    setSkickar(true);
    const { error } = await supabase.from("mal_kommentar").insert({
      mal_id: malId,
      forfattare_id: skrivId,
      forfattare_namn: skrivNamn,
      typ: "kommentar",
      meddelande: t,
    });
    setSkickar(false);
    if (error) return toast.error("Kunde inte skicka", { description: error.message });
    setText("");
    trad.refetch();
  };

  return (
    <>
      {visaNavigering && <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-2">
        <button
          type="button"
          onClick={onTillbaka}
          className="text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          ← Alla trådar
        </button>
        {lankTill === "granskning" ? (
          <Link
            to="/affarsplan/granskning/$malId"
            params={{ malId }}
            onClick={onOppnaMal}
            className="text-xs font-semibold text-brand-teal hover:underline"
          >
            Öppna målet
          </Link>
        ) : (
          <Link
            to="/mal/$malId"
            params={{ malId }}
            onClick={onOppnaMal}
            className="text-xs font-semibold text-brand-teal hover:underline"
          >
            Öppna målet
          </Link>
        )}
      </div>}

      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {trad.data?.map((p) => {
          const jag = p.forfattare_id === skrivId || p.forfattare_id === userId;
          const mina = (reaktioner.data ?? []).filter((r) => r.kommentar_id === p.id);
          const grupper = Object.entries(
            mina.reduce<Record<string, { antal: number; jagHar: boolean; namn: string[] }>>(
              (acc, r) => {
                const g = acc[r.emoji] ?? { antal: 0, jagHar: false, namn: [] };
                g.antal += 1;
                if (r.user_id === skrivId) g.jagHar = true;
                if (r.user_namn) g.namn.push(r.user_namn);
                acc[r.emoji] = g;
                return acc;
              },
              {},
            ),
          );
          return (
            <div key={p.id} className={jag ? "flex flex-col items-end" : "flex flex-col items-start"}>
              <div className="group relative flex max-w-[85%] items-end gap-1">
                {jag && (
                  <ReaktionsKnapp
                    onValj={(e) => toggleReaktion(p.id, e)}
                    onFler={() => {
                      setVisaEmoji(false);
                      setReagerarPa(p.id);
                    }}
                  />
                )}
                <div
                  className={
                    jag
                      ? "rounded-2xl rounded-br-sm bg-brand-teal px-3 py-2 text-primary-foreground"
                      : "rounded-2xl rounded-bl-sm bg-muted px-3 py-2"
                  }
                >
                  <div className="flex items-baseline gap-2">
                    <span className="truncate font-sans text-xs font-bold">
                      {jag ? "Du" : (p.forfattare_namn ?? motpartNamn)}
                    </span>
                    <span className="shrink-0 text-[11px] opacity-70">
                      {tidSedan(p.created_at as string)}
                    </span>
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap font-serif text-sm">{p.meddelande}</p>
                </div>
                {!jag && (
                  <ReaktionsKnapp
                    onValj={(e) => toggleReaktion(p.id, e)}
                    onFler={() => {
                      setVisaEmoji(false);
                      setReagerarPa(p.id);
                    }}
                  />
                )}
              </div>
              {grupper.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {grupper.map(([emoji, g]) => (
                    <button
                      key={emoji}
                      type="button"
                      title={g.namn.join(", ")}
                      onClick={() => toggleReaktion(p.id, emoji)}
                      className={`rounded-full border px-2 py-0.5 text-xs transition-colors ${
                        g.jagHar
                          ? "border-brand-teal bg-brand-teal/10 text-brand-teal"
                          : "border-border bg-card hover:bg-muted"
                      }`}
                    >
                      {emoji} {g.antal}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {trad.data?.length === 0 && (
          <div className="mx-auto mt-8 max-w-sm rounded-xl border border-dashed border-border p-5 text-center">
            <p className="text-sm font-semibold">Ingen dialog ännu</p>
            <p className="mt-1 text-sm text-muted-foreground">Skriv första meddelandet nedan, till exempel en fråga om målet eller ett tips på förbättring.</p>
          </div>
        )}
      </div>

      <div className="border-t border-border">
        {(visaEmoji || reagerarPa) && (
          <EmojiPanel
            rubrik={reagerarPa ? "Välj en reaktion" : "Infoga emoji"}
            onStang={() => {
              setVisaEmoji(false);
              setReagerarPa(null);
            }}
            onValj={(e) => {
              if (reagerarPa) {
                toggleReaktion(reagerarPa, e);
                setReagerarPa(null);
              } else {
                setText((t) => t + e);
              }
            }}
          />
        )}
        <div className="flex items-end gap-2 p-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0"
            onClick={() => {
              setReagerarPa(null);
              setVisaEmoji((v) => !v);
            }}
            aria-label="Infoga emoji"
          >
            <Smile className="h-4 w-4" />
          </Button>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                skicka();
              }
            }}
            placeholder="Skriv ett svar…"
            rows={2}
            className="min-h-[44px] resize-none bg-card"
          />
          <Button onClick={skicka} disabled={skickar || !text.trim()} size="icon" className="h-11 w-11 shrink-0">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </>
  );
}

export function EmojiPanel({
  rubrik,
  onValj,
  onStang,
}: {
  rubrik: string;
  onValj: (emoji: string) => void;
  onStang: () => void;
}) {
  const [sok, setSok] = useState("");
  const grupper = useMemo(() => {
    const q = sok.trim().toLowerCase();
    if (!q) return EMOJI_GRUPPER;
    return EMOJI_GRUPPER.map((g) => ({
      ...g,
      emojis: g.namn.toLowerCase().includes(q) ? g.emojis : [],
    })).filter((g) => g.emojis.length > 0);
  }, [sok]);

  return (
    <div className="border-b border-border bg-muted/30 px-3 pb-2 pt-2">
      <div className="mb-2 flex items-center gap-2">
        <span className="font-sans text-xs font-bold text-muted-foreground">{rubrik}</span>
        <input
          value={sok}
          onChange={(e) => setSok(e.target.value)}
          placeholder="Sök kategori…"
          className="h-7 flex-1 rounded-md border border-border bg-card px-2 text-xs outline-none focus:ring-1 focus:ring-brand-teal"
        />
        <button
          type="button"
          onClick={onStang}
          className="rounded-md px-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          Stäng
        </button>
      </div>
      <div className="max-h-52 overflow-y-auto pr-1">
        {grupper.map((g) => (
          <div key={g.namn} className="mb-2">
            <div className="mb-1 font-sans text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {g.namn}
            </div>
            <div className="grid grid-cols-8 gap-0.5 sm:grid-cols-10">
              {g.emojis.map((e) => (
                <button
                  key={g.namn + e}
                  type="button"
                  className="rounded-lg py-1 text-lg leading-none hover:bg-muted"
                  onClick={() => onValj(e)}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReaktionsKnapp({
  onValj,
  onFler,
}: {
  onValj: (emoji: string) => void;
  onFler: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-full p-1 text-muted-foreground opacity-60 transition-opacity hover:bg-muted group-hover:opacity-100"
        aria-label="Reagera"
      >
        <SmilePlus className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute bottom-full left-1/2 z-20 mb-1 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-card px-1.5 py-1 shadow-lg">
          {EMOJIS.slice(0, 6).map((e) => (
            <button
              key={e}
              type="button"
              className="rounded-full px-1 text-base hover:bg-muted"
              onClick={() => {
                onValj(e);
                setOpen(false);
              }}
            >
              {e}
            </button>
          ))}
          <button
            type="button"
            className="ml-0.5 rounded-full bg-muted px-1.5 py-0.5 text-xs font-bold text-muted-foreground hover:bg-border"
            onClick={() => {
              setOpen(false);
              onFler();
            }}
            aria-label="Fler emojis"
          >
            +
          </button>
        </div>
      )}
    </div>
  );
}
