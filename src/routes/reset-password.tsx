import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  head: () => ({
    meta: [
      { title: "Återställ lösenord – Rodret" },
      { name: "description", content: "Välj ett nytt lösenord till ditt Rodret-konto." },
      { property: "og:title", content: "Återställ lösenord – Rodret" },
      { property: "og:description", content: "Välj ett nytt lösenord till ditt Rodret-konto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [busy, setBusy] = useState(false);
  const [redo, setRedo] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setRedo(true);
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setRedo(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== password2) {
      toast.error("Lösenorden matchar inte");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Kunde inte uppdatera lösenordet", { description: error.message });
      return;
    }
    toast.success("Lösenordet är uppdaterat");
    navigate({ to: "/hem", replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Välj nytt lösenord</CardTitle>
          <CardDescription className="font-serif">
            {redo
              ? "Ange ditt nya lösenord nedan."
              : "Öppna länken i mejlet du fick för att kunna välja ett nytt lösenord."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="np">Nytt lösenord</Label>
              <Input
                id="np"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={!redo}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="np2">Upprepa lösenord</Label>
              <Input
                id="np2"
                type="password"
                required
                minLength={6}
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                disabled={!redo}
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy || !redo}>
              {busy ? "Sparar…" : "Spara nytt lösenord"}
            </Button>
          </form>
          <div className="mt-4 text-center">
            <Link to="/auth" className="text-xs text-muted-foreground hover:text-foreground">
              ← Till inloggningen
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
