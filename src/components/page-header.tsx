import type { ReactNode } from "react";
import { useRouter, useLocation } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Hjalp } from "@/components/hjalp";
import { hittaHjalptext } from "@/lib/hjalptexter";
import { foraldraSida, harTidigareSteg } from "@/lib/tillbaka";

export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
  showBack = true,
  fluid = false,
}: {
  title: string;
  eyebrow?: string;
  description?: ReactNode;
  actions?: ReactNode;
  showBack?: boolean;
  /** Vänsterställd rubrik i full bredd — för sidor med bred layout, t.ex. do-boarden. */
  fluid?: boolean;
}) {
  const router = useRouter();
  const location = useLocation();
  const hjalp = hittaHjalptext(location.pathname);
  const isHome = location.pathname === "/hem" || location.pathname === "/";

  const handleBack = () => {
    if (harTidigareSteg(router.history.location.state)) {
      router.history.back();
    } else {
      router.history.push(foraldraSida(location.pathname));
    }
  };

  return (
    <div className="border-b border-border bg-card">
      <div className={fluid ? "px-6 py-8" : "mx-auto max-w-7xl px-6 py-8"}>
        {showBack && !isHome && (
          <button
            type="button"
            onClick={handleBack}
            className="mb-4 inline-flex items-center gap-1.5 rounded-md px-2 py-1 -ml-2 text-sm font-sans font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Tillbaka
          </button>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            {eyebrow && (
              <p className="font-hand text-xl text-brand-red leading-none">{eyebrow}</p>
            )}
            <div className="mt-1 flex items-center gap-2">
              <h1 className="font-sans text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">
                {title}
              </h1>
              {hjalp && <Hjalp text={hjalp} />}
            </div>
            {description && (
              <p className="mt-2 max-w-2xl font-serif text-base text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
    </div>
  );
}

export function PageContent({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-7xl px-6 py-8">{children}</div>;
}
