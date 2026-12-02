import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import orgLogo from "@/assets/org-logo.png.asset.json";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Rodret | Logga in" }, { name: "description", content: "Logga in i din organisations installation av Rodret." }, { property: "og:title", content: "Rodret | Logga in" }, { property: "og:description", content: "Logga in i din organisations installation av Rodret." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AuthPage,
});

function AuthPage() {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) return <main className="mx-auto max-w-xl space-y-4 px-6 py-16"><h1 className="text-3xl font-bold">Rodret</h1><p>Den här installationen har ännu ingen egen databas eller inloggning.</p><p className="text-muted-foreground">Följ installationsanvisningarna i README för att ansluta din egen tjänst. Inga tidigare företagsuppgifter finns i denna export.</p></main>;
  return <ConfiguredAuthPage />;
}
function ConfiguredAuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [reserv, setReserv] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/hem", replace: true });
    });
  }, [navigate]);

  const loggaInMedMicrosoft = async () => {
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth("microsoft", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error("Microsoft-inloggningen kunde inte startas", {
          description:
            "Försök igen, eller kontakta IT om det återkommer.",
        });
        return;
      }
      if (result.redirected) return;
      navigate({ to: "/hem", replace: true });
    } finally {
      setBusy(false);
    }
  };

  const signIn = async (e: React.FormEvent) => {

    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      toast.error("Kunde inte logga in", { description: error.message });
      return;
    }
    toast.success("Välkommen tillbaka!");
    navigate({ to: "/hem", replace: true });
  };

  return (
    <div className="flex min-h-screen">
      {/* Vänster: brandpanel */}
      <div className="hidden w-1/2 flex-col justify-between bg-brand-red p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-white p-2">
            <img src={orgLogo.url} alt="Organisationen" className="h-10 w-auto" />
          </div>
          <div className="font-sans text-lg font-bold tracking-tight">Rodret</div>
        </div>
        <div className="max-w-md">
          <p className="font-hand text-4xl text-white/90">Styr Organisationen mot målet.</p>
          <h1 className="mt-4 text-5xl font-bold leading-tight">
            Sätt kursen. Följ upp&nbsp;tillsammans.
          </h1>
          <p className="mt-6 text-lg text-white/85 font-serif">
            Rodret är Organisationens verktyg för mål- och verksamhetsuppföljning — från
            affärsplan hela vägen ner till enhet och aktivitet.
          </p>
        </div>
        <p className="text-sm text-white/70">© Exempelbolaget</p>
      </div>

      {/* Höger: formulär */}
      <div className="flex flex-1 items-center justify-center bg-background p-6">
        <Card className="w-full max-w-md border-border/60 shadow-sm">
          <CardHeader className="space-y-2">
            <div className="lg:hidden flex items-center gap-2">
              <img src={orgLogo.url} alt="Organisationen" className="h-9 w-auto" />
              <span className="font-sans text-lg font-bold">Rodret</span>
            </div>
            <CardTitle className="text-2xl">Logga in</CardTitle>
            <CardDescription className="font-serif">
              Rodret är Organisationen:s verktyg för mål- och verksamhetsuppföljning.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              className="h-12 w-full justify-center gap-3 border-border bg-background text-base font-semibold text-foreground hover:bg-muted"
              disabled={busy}
              onClick={loggaInMedMicrosoft}
            >
              <svg width="20" height="20" viewBox="0 0 21 21" aria-hidden="true">
                <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
              </svg>
              Logga in med Organisationen-konto
            </Button>
            <p className="mt-3 text-center font-serif text-xs text-muted-foreground">
              Använd ditt Microsoft 365-konto (@org.se). Första gången skapas din profil automatiskt.
            </p>

            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setReserv((v) => !v)}
                className="text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                {reserv ? "Dölj reservkonto" : "Logga in med reservkonto"}
              </button>
            </div>
            {reserv && (
              <form onSubmit={signIn} className="mt-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">E-post</Label>
                  <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Lösenord</Label>
                  <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <Button type="submit" variant="secondary" className="w-full" disabled={busy}>
                  {busy ? "Loggar in…" : "Logga in"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
