import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Paperclip, Upload, Download, Trash2, FileText } from "lucide-react";
import { format } from "date-fns";
import { sv } from "date-fns/locale";

type Bilaga = {
  id: string;
  filnamn: string;
  storage_path: string;
  storlek: number | null;
  mime_typ: string | null;
  beskrivning: string | null;
  uppladdad_av: string | null;
  uppladdad_av_namn: string | null;
  created_at: string;
};

async function fetchBilagor(malId: string): Promise<Bilaga[]> {
  const { data, error } = await supabase
    .from("mal_bilaga")
    .select("id, filnamn, storage_path, storlek, mime_typ, beskrivning, uppladdad_av, uppladdad_av_namn, created_at")
    .eq("mal_id", malId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

function humanSize(n: number | null): string {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function BilagaSection({ malId }: { malId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const q = useQuery({ queryKey: ["bilagor", malId], queryFn: () => fetchBilagor(malId) });
  const bilagor = q.data ?? [];

  const handleUpload = async (file: File) => {
    if (!user?.id) return;
    if (file.size > 20 * 1024 * 1024) {
      toast.error("Filen är för stor (max 20 MB)");
      return;
    }
    setUploading(true);
    try {
      const path = `${malId}/${crypto.randomUUID()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("mal-bilagor").upload(path, file, {
        contentType: file.type || undefined,
      });
      if (upErr) throw upErr;

      const namn =
        (user.user_metadata as { full_name?: string } | undefined)?.full_name ||
        user.email ||
        null;

      const { error: dbErr } = await supabase.from("mal_bilaga").insert({
        mal_id: malId,
        filnamn: file.name,
        storage_path: path,
        storlek: file.size,
        mime_typ: file.type || null,
        uppladdad_av: user.id,
        uppladdad_av_namn: namn,
      });
      if (dbErr) throw dbErr;

      toast.success("Bilaga uppladdad");
      qc.invalidateQueries({ queryKey: ["bilagor", malId] });
    } catch (e) {
      toast.error("Kunde inte ladda upp", { description: e instanceof Error ? e.message : "" });
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const ladda = async (b: Bilaga) => {
    const { data, error } = await supabase.storage.from("mal-bilagor").createSignedUrl(b.storage_path, 60);
    if (error || !data) return toast.error("Kunde inte hämta filen");
    window.open(data.signedUrl, "_blank");
  };

  const taBort = useMutation({
    mutationFn: async (b: Bilaga) => {
      await supabase.storage.from("mal-bilagor").remove([b.storage_path]);
      const { error } = await supabase.from("mal_bilaga").delete().eq("id", b.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bilaga borttagen");
      qc.invalidateQueries({ queryKey: ["bilagor", malId] });
    },
    onError: (e: Error) => toast.error("Kunde inte ta bort", { description: e.message }),
  });

  return (
    <Card className="mt-6">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Paperclip className="h-4 w-4 text-muted-foreground" />
            Bilagor ({bilagor.length})
          </span>
          <div>
            <input
              ref={fileInput}
              type="file"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
            />
            <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()} disabled={uploading}>
              <Upload className="mr-1.5 h-4 w-4" />
              {uploading ? "Laddar upp…" : "Ladda upp fil"}
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {bilagor.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inga bilagor än. PDF:er, bilder eller Word-dokument kan bifogas här — max 20 MB per fil.</p>
        ) : (
          <ul className="divide-y divide-border">
            {bilagor.map((b) => (
              <li key={b.id} className="flex items-center gap-3 py-2">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-sans text-sm font-semibold">{b.filnamn}</div>
                  <div className="text-xs text-muted-foreground">
                    {humanSize(b.storlek)} · {b.uppladdad_av_namn ?? "Okänd"} ·{" "}
                    {format(new Date(b.created_at), "d MMM yyyy", { locale: sv })}
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => ladda(b)}>
                  <Download className="h-4 w-4" />
                </Button>
                {(b.uppladdad_av === user?.id) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => taBort.mutate(b)}
                    className="text-brand-red hover:text-brand-red"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
