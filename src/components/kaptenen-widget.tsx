import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import ReactMarkdown from "react-markdown";
import { X, Send, ShieldAlert, Wrench, ChevronDown, ChevronRight, GripVertical, MessageCircleQuestion } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useValtAr, useArAlternativ } from "@/lib/verksamhetsar";

/**
 * Rodret – Rodrets AI-assistent.
 * Sitter som en flik längs vänsterkanten. Klick → panelen glider in från vänster.
 */
export function KaptenenWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Flyttbar panel – position sparas i localStorage
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem("rodret-panel-pos-v2");
    } catch {
      /* ignore */
    }
  }, []);

  function clamp(x: number, y: number) {
    const el = panelRef.current;
    const w = el?.offsetWidth ?? 440;
    const h = el?.offsetHeight ?? 400;
    return {
      x: Math.min(Math.max(8, x), Math.max(8, window.innerWidth - w - 8)),
      y: Math.min(Math.max(8, y), Math.max(8, window.innerHeight - h - 8)),
    };
  }

  function onDragStart(e: React.PointerEvent) {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();
    const dx = e.clientX - rect.left;
    const dy = e.clientY - rect.top;
    dragRef.current = { dx, dy };

    let last = { x: rect.left, y: rect.top };

    const move = (ev: PointerEvent) => {
      last = clamp(ev.clientX - dx, ev.clientY - dy);
      setPos(last);
    };
    const up = () => {
      dragRef.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.body.style.userSelect = "";
      try {
        void last;
      } catch {
        /* ignore */
      }
    };
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  // Flyttbar flik-knapp
  const fabRef = useRef<HTMLDivElement>(null);
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const movedRef = useRef(false);

  // Position sparas som avstånd från nedre högra hörnet, så knappen följer hörnet när fönstret ändrar storlek.
  useEffect(() => {
    try {
      localStorage.removeItem("rodret-fab-pos-v3");
    } catch {
      /* ignore */
    }
    // Byter man skärm eller fönsterstorlek hoppar knapp och ruta tillbaka till hörnet.
    const onResize = () => {
      setFabPos(null);
      setPos(null);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  function onFabDragStart(e: React.PointerEvent) {
    if (e.button !== 0) return;
    const rect = fabRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - rect.left;
    const dy = e.clientY - rect.top;
    const startX = e.clientX;
    const startY = e.clientY;
    movedRef.current = false;
    let last = { x: window.innerWidth - rect.right, y: window.innerHeight - rect.bottom };

    const move = (ev: PointerEvent) => {
      if (!movedRef.current && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
      if (!movedRef.current) {
        movedRef.current = true;
        setDragging(true);
        document.body.style.userSelect = "none";
      }
      const el = fabRef.current;
      const w = el?.offsetWidth ?? 64;
      const h = el?.offsetHeight ?? 64;
      const left = Math.min(Math.max(0, ev.clientX - dx), Math.max(0, window.innerWidth - w));
      const top = Math.min(Math.max(0, ev.clientY - dy), Math.max(0, window.innerHeight - h));
      last = { x: window.innerWidth - left - w, y: window.innerHeight - top - h };
      setFabPos(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.body.style.userSelect = "";
      if (movedRef.current) {
        setDragging(false);
        try {
          void last;
        } catch {
          /* ignore */
        }
        setTimeout(() => {
          movedRef.current = false;
        }, 0);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }


  const [valtAr, setValtAr] = useValtAr();
  const arAlternativ = useArAlternativ();
  const arRef = useRef(valtAr);
  arRef.current = valtAr;

  const [transport] = useState(
    () =>
      new DefaultChatTransport({
        api: "/api/kaptenen",
        fetch: async (input, init) => {
          const { data } = await supabase.auth.getSession();
          const headers = new Headers(init?.headers);
          if (data.session?.access_token) {
            headers.set("Authorization", `Bearer ${data.session.access_token}`);
          }
          headers.set("x-rodret-ar", String(arRef.current));
          return fetch(input, { ...init, headers });
        },
      }),
  );

  const { messages, sendMessage, status, error } = useChat({
    id: "kaptenen",
    transport,
  });

  const isLoading = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isLoading]);

  useEffect(() => {
    if (open && status === "ready") inputRef.current?.focus();
  }, [open, status]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isLoading) return;
    sendMessage({ text });
    setInput("");
  }


  if (!mounted) return null;

  return createPortal(
    <>
      {/* Rund knapp nere till höger med samma röda roder som i startbilden. */}
      <div
        ref={fabRef}
        style={fabPos ? { right: `max(0px, min(${fabPos.x}px, calc(100vw - 4rem)))`, bottom: `max(0px, min(${fabPos.y}px, calc(100vh - 4rem)))` } : undefined}
        className={`fixed bottom-6 right-6 z-40 ${dragging ? "" : "transition-all duration-500"} ${
          open ? "scale-50 opacity-0 pointer-events-none" : "scale-100 opacity-100"
        }`}
      >
        <button
          type="button"
          onPointerDown={onFabDragStart}
          onClick={() => {
            if (movedRef.current) return;
            setOpen(true);
          }}
          onDoubleClick={() => {
            setFabPos(null);
            try {
              localStorage.removeItem("rodret-fab-pos-v3");
            } catch {
              /* ignore */
            }
          }}
          aria-label="Fråga Rodret"
          aria-expanded={open}
          title="Fråga Rodret (dra för att flytta, dubbelklick återställer)"
          className={`group/kap relative flex touch-none items-center justify-center h-14 w-14 2xl:h-20 2xl:w-20 rounded-full border-2 border-brand-red bg-card shadow-lg transition-transform duration-300 hover:scale-110 ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
        >
          <svg viewBox="0 0 40 60" aria-hidden className="pointer-events-none h-10 w-7 2xl:h-14 2xl:w-10 origin-top transition-transform duration-500 group-hover/kap:rotate-[-12deg]">
            <rect x="15" y="0" width="6" height="14" rx="1" className="fill-foreground" />
            <rect x="11" y="14" width="13" height="7" rx="2" className="fill-brand-red" />
            <circle cx="19" cy="17.5" r="1.8" className="fill-card" />
            <path d="M24 13 L36 14 Q39 14.5 39 17.5 L37.5 55 Q37.5 59 34 58.5 L22 56 Q19 55.5 18.5 52 L14.5 22 L24 22 Z" className="fill-brand-red" />
          </svg>
          <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-full bg-brand-red px-3 py-1.5 text-sm font-bold text-primary-foreground opacity-0 shadow transition-opacity duration-200 group-hover/kap:opacity-100">
            Fråga Rodret
          </span>
        </button>
      </div>

      {/* Backdrop */}
      <div
        onClick={() => setOpen(false)}
        aria-hidden
        className={`fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px] transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Panel – glider in från vänster, kan flyttas via rubriken */}
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Rodret"
        aria-hidden={!open}
        style={
          pos
            ? { left: pos.x, top: pos.y, right: "auto", bottom: "auto", height: "min(700px, calc(100vh - 2rem))" }
            : undefined
        }
        className={`fixed bottom-6 right-6 z-50 flex h-[min(700px,calc(100vh-3rem))] w-[440px] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [transition-property:transform,opacity] ${
          open
            ? "translate-x-0 opacity-100"
            : "translate-x-[calc(100%+2rem)] opacity-0 pointer-events-none"
        }`}
      >
          {/* Header */}
          <header
            onPointerDown={onDragStart}
            onDoubleClick={() => {
              setPos(null);
              try {
                localStorage.removeItem("rodret-panel-pos-v2");
              } catch {
                /* ignore */
              }
            }}
            title="Dra för att flytta – dubbelklicka för att återställa"
            className="flex cursor-grab touch-none items-center justify-between border-b border-border bg-gradient-to-br from-brand-burgundy to-brand-red px-4 py-3 text-white active:cursor-grabbing"
          >
            <div className="flex items-center gap-3">
              <GripVertical className="h-4 w-4 shrink-0 text-white/60" aria-hidden />
              <MessageCircleQuestion aria-hidden className="h-6 w-6 shrink-0" />
              <div>
                <div className="font-sans text-base font-extrabold leading-tight">AI-stöd</div>
                <div className="font-sans text-xs leading-tight text-white/85">Ställ öppna frågor om allt i Rodret</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Stäng"
            >
              <X className="h-5 w-5" />
            </button>

          </header>

          {/* Årsval */}
          <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-4 py-2 text-sm">
            <label htmlFor="rodret-ai-ar" className="font-semibold">Svarar för verksamhetsår</label>
            <select
              id="rodret-ai-ar"
              value={valtAr}
              onChange={(e) => setValtAr(Number(e.target.value))}
              className="rounded-md border border-border bg-background px-2 py-1 text-sm font-semibold"
            >
              {[...new Set([...arAlternativ, valtAr])].sort((a, b) => b - a).map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          {/* Disclaimer */}
          <div className="flex items-start gap-2 border-b border-border bg-brand-cream/60 px-4 py-2.5 text-xs text-foreground/80">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand-burgundy" />
            <p>
              <strong>Analyser är ett stöd, inte facit.</strong> Affärsplanen citeras ordagrant. Data hämtas live från Rodret enligt din behörighet. Dubbelkolla vid tveksamhet.
            </p>
          </div>

          {/* Meddelanden */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl bg-brand-cream/70 p-3">
                  <MessageCircleQuestion aria-hidden className="h-6 w-6 shrink-0 text-brand-burgundy" />
                  <p className="text-sm">
                    Jag är <strong>AI-stödet i Rodret</strong>. Fråga fritt. Jag söker i allt du har behörighet till och analyserar åt dig.
                  </p>
                </div>
              </div>
            )}

            {messages.map((m) => {
              const isUser = m.role === "user";
              return (
                <div key={m.id} className={isUser ? "ml-8 space-y-1" : "mr-4 space-y-1"}>
                  {m.parts.map((part, idx) => {
                    if (part.type === "text") {
                      return isUser ? (
                        <div key={idx} className="rounded-2xl rounded-br-sm bg-brand-red px-3 py-2 text-sm text-white">
                          <p className="whitespace-pre-wrap">{part.text}</p>
                        </div>
                      ) : (
                        <div
                          key={idx}
                          className="rounded-2xl rounded-bl-sm bg-brand-cream/70 px-3 py-2 text-sm"
                        >
                          <div className="max-w-none text-sm leading-relaxed">
                            <ReactMarkdown components={mdKomponenter}>{part.text || "…"}</ReactMarkdown>
                          </div>
                        </div>
                      );
                    }
                    if (part.type?.startsWith("tool-")) {
                      return <ToolPart key={idx} part={part} />;
                    }
                    return null;
                  })}
                </div>
              );
            })}

            {isLoading && (
              <div className="mr-4 flex items-center gap-1 rounded-2xl rounded-bl-sm bg-brand-cream/70 px-3 py-2.5">
                <span className="h-2 w-2 animate-bounce rounded-full bg-brand-red [animation-delay:-0.3s]"></span>
                <span className="h-2 w-2 animate-bounce rounded-full bg-brand-red [animation-delay:-0.15s]"></span>
                <span className="h-2 w-2 animate-bounce rounded-full bg-brand-red"></span>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-brand-red bg-brand-red-soft px-3 py-2 text-xs text-brand-red">
                Rodret kunde inte svara just nu. Försök igen om en stund.
              </div>
            )}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="border-t border-border p-3">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e as unknown as React.FormEvent);
                  }
                }}
                rows={2}
                placeholder="Fråga Rodret vad som helst…"
                disabled={isLoading}
                className="flex-1 resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-2 focus:ring-brand-red/20 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-red text-white transition-colors hover:bg-brand-red/90 disabled:opacity-40"
                aria-label="Skicka"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-[10px] leading-tight text-muted-foreground">
              AI-genererat. Affärsplanscitat är ordagranna. Data följer din behörighet – dubbelkolla siffror vid tveksamhet.
            </p>
          </form>
        </div>
    </>,
    document.body,
  );
}

// Tydlig formatering av AI-svaren: luft, rubriker, numrerade steg.
const mdKomponenter: React.ComponentProps<typeof ReactMarkdown>["components"] = {
  h1: ({ children }) => <h3 className="mb-1.5 mt-4 font-sans text-[15px] font-bold text-brand-burgundy first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="mb-1.5 mt-4 font-sans text-[15px] font-bold text-brand-burgundy first:mt-0">{children}</h3>,
  h3: ({ children }) => <h3 className="mb-1.5 mt-4 border-t border-border/60 pt-3 font-sans text-sm font-bold text-brand-burgundy first:mt-0 first:border-0 first:pt-0">{children}</h3>,
  h4: ({ children }) => <h4 className="mb-1 mt-3 font-sans text-sm font-semibold">{children}</h4>,
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1.5 pl-5 marker:text-brand-red">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-2 pl-5 marker:font-bold marker:text-brand-red">{children}</ol>,
  li: ({ children }) => <li className="pl-1">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  blockquote: ({ children }) => <blockquote className="my-2 border-l-4 border-brand-red bg-background px-3 py-1.5">{children}</blockquote>,
  table: ({ children }) => <div className="my-2 overflow-x-auto"><table className="w-full border-collapse text-xs">{children}</table></div>,
  th: ({ children }) => <th className="border-b border-border px-2 py-1 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border-b border-border/50 px-2 py-1 align-top">{children}</td>,
  a: ({ children, href }) => <a href={href} className="font-medium text-brand-red underline underline-offset-2">{children}</a>,
};

// Renderar tool-calls kompakt så användaren ser vad Rodret slår upp.
function ToolPart({ part }: { part: { type: string; state?: string; input?: unknown; output?: unknown; toolName?: string } }) {
  const [expanded, setExpanded] = useState(false);
  const toolName = part.type.replace(/^tool-/, "");
  const state = part.state ?? "";
  const label: Record<string, string> = {
    list_verksamhetsmal: "Söker verksamhetsmål",
    list_enheter_utan_uppfoljning: "Kollar enheter utan rapport",
    uppfoljning_status: "Räknar uppföljningsstatus",
    list_enheter: "Listar enheter",
    sok_i_rodret: "Söker i Rodret",
  };
  const isRunning = state === "input-streaming" || state === "input-available";
  return (
    <div className="mr-4 rounded-xl border border-dashed border-brand-red/30 bg-white/70 px-3 py-2 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 text-left text-brand-burgundy"
      >
        {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <Wrench className={`h-3.5 w-3.5 ${isRunning ? "animate-pulse" : ""}`} />
        <span className="font-medium">{label[toolName] ?? toolName}</span>
        {isRunning && <span className="text-muted-foreground">…</span>}
      </button>
      {expanded && (
        <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-brand-cream/60 p-2 text-[10px] text-foreground/80">
          {JSON.stringify({ input: part.input, output: part.output }, null, 2)}
        </pre>
      )}
    </div>
  );
}
