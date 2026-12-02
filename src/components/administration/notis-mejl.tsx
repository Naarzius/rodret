import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { notisMejlStatus, aktiveraNotisMejl } from "@/lib/notis-mejl.functions";
import { toast } from "sonner";

export function NotisMejlAdministration() {
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ["notis-mejl-status"], queryFn: () => notisMejlStatus() });
  const byt = useMutation({
    mutationFn: (aktiv: boolean) => aktiveraNotisMejl({ data: { aktiv } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["notis-mejl-status"] }); toast.success("Inställningen är sparad."); },
    onError: (e) => toast.error(e.message),
  });
  return <Card className="mb-6 border-border">
    <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5 text-brand-red" />Personliga mejlnotiser</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      {status.isError ? <p className="text-sm text-destructive">Leveransstatus kunde inte hämtas.</p> : <>
        <p className="font-semibold">{status.isPending ? "Läser in…" : status.data?.aktiv ? "Aktiva" : "Inte aktiverade"}</p>
        <div className="flex flex-wrap gap-5 text-sm text-muted-foreground"><span>Skickade: {status.data?.skickade ?? 0}</span><span>Väntar: {status.data?.vantar ?? 0}</span><span>Misslyckade: {status.data?.fel ?? 0}</span></div>
        <Button disabled={status.isPending || byt.isPending} variant={status.data?.aktiv ? "outline" : "default"} onClick={() => byt.mutate(!status.data?.aktiv)}><Mail className="mr-2 h-4 w-4" />{byt.isPending ? "Sparar…" : status.data?.aktiv ? "Pausa mejlnotiser" : "Aktivera och skicka provmejl till mig"}</Button>
      </>}
    </CardContent>
  </Card>;
}