import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";

const ETIKETTER: Record<string, string> = {
  full_name: "Namn",
  name: "Namn",
  email: "E-post",
  preferred_username: "Användarnamn",
  sub: "Användar-id i Microsoft",
  provider_id: "Användar-id i Microsoft",
  custom_claims: "Övriga uppgifter",
  iss: "Utfärdare",
  email_verified: "E-post verifierad",
  phone_verified: "Telefon verifierad",
};

function visa(v: unknown): string {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "boolean") return v ? "Ja" : "Nej";
  if (typeof v === "object") return JSON.stringify(v, null, 1);
  return String(v);
}

export function EntraInfo({ displayName }: { displayName: string }) {
  const { user } = useAuth();
  const ms = user?.identities?.find((i) => i.provider === "azure");
  const data = (ms?.identity_data ?? {}) as Record<string, unknown>;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="block w-full truncate text-left text-sm font-semibold text-foreground hover:underline">
          {displayName}
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Uppgifter från Microsoft</DialogTitle>
          <DialogDescription>
            {ms
              ? "Det här skickar Organisationen:s Microsoft-konto (Entra ID) till Rodret när du loggar in."
              : "Du är inloggad med reservkonto, så inga uppgifter hämtas från Microsoft."}
          </DialogDescription>
        </DialogHeader>
        {ms && (
          <dl className="max-h-[60vh] space-y-2 overflow-auto text-sm">
            {Object.entries(data).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[10rem_1fr] gap-3 border-b border-border/60 pb-2">
                <dt className="text-muted-foreground">{ETIKETTER[k] ?? k}</dt>
                <dd className="whitespace-pre-wrap break-all font-medium">{visa(v)}</dd>
              </div>
            ))}
            <div className="grid grid-cols-[10rem_1fr] gap-3 pb-2">
              <dt className="text-muted-foreground">Senast inloggad</dt>
              <dd className="font-medium">
                {user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString("sv-SE") : "–"}
              </dd>
            </div>
          </dl>
        )}
      </DialogContent>
    </Dialog>
  );
}
