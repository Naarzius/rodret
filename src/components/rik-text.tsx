import { useCallback, useEffect, useRef, useState } from "react";
import { Stycken } from "@/components/stycken";
import {
  Bold,
  Italic,
  Underline,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Eraser,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { arRikText, plainTillRikText, saneraRikText } from "@/lib/rik-text";

/**
 * RichText — skrivyta med verktygsfält (fet, kursiv, understruken, rubriker, listor).
 *
 * Drop-in-ersättare för <Textarea>: samma props (value, onChange med e.target.value,
 * placeholder, rows, className, readOnly, disabled). Värdet sparas som enkel HTML.
 */
export function RichText({
  value,
  onChange,
  placeholder,
  rows = 6,
  className,
  readOnly,
  disabled,
  id,
  onBlur,
}: {
  value: string;
  onChange?: (e: { target: { value: string } }) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
  readOnly?: boolean;
  disabled?: boolean;
  id?: string;
  onBlur?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const senastUt = useRef<string>("");
  const [fokus, setFokus] = useState(false);
  const [tomt, setTomt] = useState(true);
  const lasläge = !!readOnly || !!disabled;

  // Synka in externt värde utan att störa pågående skrivning.
  // Att skriva om innerHTML medan användaren skriver flyttar markören till början,
  // därför rör vi aldrig innehållet när fältet har fokus.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const html = arRikText(value) ? saneraRikText(value) : plainTillRikText(value ?? "");
    const harFokus = typeof document !== "undefined" && document.activeElement === el;
    if (html !== senastUt.current && !harFokus) {
      el.innerHTML = html;
      senastUt.current = html;
    }
    setTomt(!el.textContent?.trim());
  }, [value]);

  const emit = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const html = el.innerHTML;
    setTomt(!el.textContent?.trim());
    const rent = el.textContent?.trim() ? saneraRikText(html) : "";
    // Spara det värde som föräldern får, så att synk-effekten inte skriver om fältet.
    senastUt.current = rent ? saneraRikText(rent) : plainTillRikText("");
    onChange?.({ target: { value: rent } });
  }, [onChange]);

  const kommando = (cmd: string, arg?: string) => {
    if (lasläge) return;
    ref.current?.focus();
    document.execCommand(cmd, false, arg);
    emit();
  };

  const minHojd = Math.max(72, rows * 24 + 16);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-md border bg-white transition-colors",
        fokus ? "border-ring ring-2 ring-ring/25" : "border-input",
        lasläge && "opacity-90",
        className,
      )}
    >
      {!lasläge && (
        <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-white px-1.5 py-1">
          <VerktygKnapp titel="Fet (Ctrl+B)" onClick={() => kommando("bold")}>
            <Bold className="h-3.5 w-3.5" />
          </VerktygKnapp>
          <VerktygKnapp titel="Kursiv (Ctrl+I)" onClick={() => kommando("italic")}>
            <Italic className="h-3.5 w-3.5" />
          </VerktygKnapp>
          <VerktygKnapp titel="Understruken (Ctrl+U)" onClick={() => kommando("underline")}>
            <Underline className="h-3.5 w-3.5" />
          </VerktygKnapp>
          <span className="mx-1 h-4 w-px bg-border" />
          <VerktygKnapp titel="Rubrik" onClick={() => kommando("formatBlock", "H2")}>
            <Heading2 className="h-3.5 w-3.5" />
          </VerktygKnapp>
          <VerktygKnapp titel="Underrubrik" onClick={() => kommando("formatBlock", "H3")}>
            <Heading3 className="h-3.5 w-3.5" />
          </VerktygKnapp>
          <VerktygKnapp titel="Brödtext" onClick={() => kommando("formatBlock", "P")}>
            <span className="px-0.5 font-sans text-[11px] font-bold">Aa</span>
          </VerktygKnapp>
          <span className="mx-1 h-4 w-px bg-border" />
          <VerktygKnapp titel="Punktlista" onClick={() => kommando("insertUnorderedList")}>
            <List className="h-3.5 w-3.5" />
          </VerktygKnapp>
          <VerktygKnapp titel="Numrerad lista" onClick={() => kommando("insertOrderedList")}>
            <ListOrdered className="h-3.5 w-3.5" />
          </VerktygKnapp>
          <span className="mx-1 h-4 w-px bg-border" />
          <VerktygKnapp titel="Rensa formatering" onClick={() => kommando("removeFormat")}>
            <Eraser className="h-3.5 w-3.5" />
          </VerktygKnapp>
        </div>
      )}

      <div className="relative">
        {tomt && placeholder && (
          <span className="pointer-events-none absolute left-3 top-2.5 select-none font-serif text-sm text-muted-foreground">
            {placeholder}
          </span>
        )}
        <div
          id={id}
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-label={placeholder}
          contentEditable={!lasläge}
          suppressContentEditableWarning
          onInput={emit}
          onBlur={() => {
            setFokus(false);
            emit();
            onBlur?.();
          }}
          onFocus={() => setFokus(true)}
          onPaste={(e) => {
            // Klistra in som ren text så att extern formatering inte följer med
            e.preventDefault();
            const text = e.clipboardData.getData("text/plain");
            document.execCommand("insertText", false, text);
          }}
          style={{ minHeight: minHojd }}
          className="rik-text-yta w-full resize-y overflow-auto px-3 py-2 font-serif text-sm leading-relaxed outline-none"
        />
      </div>
    </div>
  );
}

function VerktygKnapp({
  titel,
  onClick,
  children,
}: {
  titel: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={titel}
      aria-label={titel}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="flex h-7 min-w-7 cursor-pointer items-center justify-center rounded px-1 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
    >
      {children}
    </button>
  );
}

/** Visar sparad rik text (eller gammal ren text) i läsläge. */
export function RikTextVisning({
  text,
  className,
}: {
  text: string | null | undefined;
  className?: string;
}) {
  if (!text) return null;
  if (!arRikText(text)) {
    return <Stycken text={text} className={className} />;
  }
  return (
    <div
      className={cn("rik-text-yta", className)}
      dangerouslySetInnerHTML={{ __html: saneraRikText(text) }}
    />
  );
}
