import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Mail, Check, X, Save } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { PageContent, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { lasMinaNotisval, sparaMinaNotisval } from "@/lib/notis-preferenser.functions";
import { arMejlval, MEJLVAL, type Mejlval } from "@/lib/notis-preferenser";
import { useNotiser } from "@/components/notis-bell";
import { notisSokvag } from "@/lib/notis-regler";
import { formatDistanceToNow } from "date-fns";
import { sv } from "date-fns/locale";

const valQuery = queryOptions({ queryKey: ["mina-notisval"], queryFn: () => lasMinaNotisval() });

export const Route = createFileRoute("/_authenticated/mina-notiser")({
  loader: ({ context }) => context.queryClient.ensureQueryData(valQuery),
  head: () => ({ meta: [
    { title: "Mina notiser | Rodret – Organisationen" },
    { name: "description", content: "Dina personliga notiser och mejlval i Rodret." },
    { property: "og:title", content: "Mina notiser | Rodret – Organisationen" },
    { property: "og:description", content: "Dina personliga notiser och mejlval i Rodret." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: MinaNotiser,
});

function MinaNotiser() {
  const { data } = useSuspenseQuery(valQuery);
  const [val, setVal] = useState<Mejlval>(arMejlval(data.mejlval) ? data.mejlval : "standard");
  const qc = useQueryClient();
  const spara = useServerFn(sparaMinaNotisval);
  const mutation = useMutation({
    mutationFn: () => spara({ data: { mejlval: val } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["mina-notisval"] }); toast.success("Ditt mejlval är sparat"); },
    onError: () => toast.error("Ditt mejlval kunde inte sparas"),
  });
  const { notiser, antal, markera, markeraAlla, taBort } = useNotiser();
  return <>
    <PageHeader eyebrow="Personligt" title="Mina notiser" />
    <PageContent>
      <section className="mb-8 border-b border-border pb-8">
        <h2 className="mb-4 flex items-center gap-2 font-sans text-xl font-bold"><Mail className="h-5 w-5 text-brand-red" />Mejl</h2>
        <div className="flex max-w-2xl flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-72">
            <label htmlFor="mejlval" className="mb-2 block text-sm font-semibold">Mitt mejlval</label>
            <Select value={val} onValueChange={(v) => { if (arMejlval(v)) setVal(v); }}>
              <SelectTrigger id="mejlval"><SelectValue /></SelectTrigger>
              <SelectContent>{MEJLVAL.map((v) => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || val === data.mejlval}><Save className="mr-2 h-4 w-4" />{mutation.isPending ? "Sparar…" : "Spara mejlval"}</Button>
        </div>
        <dl className="mt-5 grid max-w-3xl gap-3 text-sm sm:grid-cols-3">
          <div><dt className="font-semibold">Personligt ansvar och besked</dt><dd className="mt-1 text-muted-foreground">Direktmejl som standard.</dd></div>
          <div><dt className="font-semibold">Granskningsärenden</dt><dd className="mt-1 text-muted-foreground">Högst en sammanfattning per dag, omkring kl. 08.</dd></div>
          <div><dt className="font-semibold">Vanliga ändringar</dt><dd className="mt-1 text-muted-foreground">Endast i Rodret som standard.</dd></div>
        </dl>
      </section>
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-sans text-xl font-bold"><Bell className="h-5 w-5 text-brand-red" />Senaste notiser <span className="text-sm font-normal text-muted-foreground">{antal} olästa</span></h2>
          <Button variant="outline" size="sm" disabled={antal === 0 || markeraAlla.isPending} onClick={() => markeraAlla.mutate()}><Check className="mr-2 h-4 w-4" />Markera alla som lästa</Button>
        </div>
        {notiser.length === 0 ? <p className="py-8 text-muted-foreground">Inga notiser ännu.</p> : <ul className="divide-y divide-border border-y border-border">
          {notiser.map((n) => <li key={n.id} className="flex items-start gap-3 py-4">
            <div className="min-w-0 flex-1">
              <a href={notisSokvag(n)} onClick={() => markera.mutate(n.id)} className={"break-words hover:underline " + (!n.last_at ? "font-semibold" : "text-muted-foreground")}>{n.titel}</a>
              {n.meddelande && <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{n.meddelande}</p>}
              <p className="mt-2 text-xs text-muted-foreground">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: sv })}{!n.last_at ? " · Oläst" : " · Läst"}</p>
            </div>
            {!n.last_at && <Button variant="ghost" size="icon" title="Markera som läst" aria-label="Markera som läst" onClick={() => markera.mutate(n.id)}><Check className="h-4 w-4" /></Button>}
            <Button variant="ghost" size="icon" title="Ta bort notis" aria-label="Ta bort notis" onClick={() => taBort.mutate(n.id)}><X className="h-4 w-4" /></Button>
          </li>)}
        </ul>}
      </section>
    </PageContent>
  </>;
}