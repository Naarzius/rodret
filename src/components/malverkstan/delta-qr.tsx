import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * QR-kod som deltagarna skannar med mobilen. Stor och avskalad, den ska
 * kunna läsas från andra sidan rummet.
 */
export function DeltaQr({ sessionId, typ }: { sessionId: string; typ?: "nulage" | "onskat" }) {
  const [bild, setBild] = useState<string | null>(null);
  const [lank, setLank] = useState("");

  useEffect(() => {
    const origin = window.location.origin;
    const url = `${origin}/delta/${sessionId}${typ ? `?typ=${typ}` : ""}`;
    setLank(url);
    QRCode.toDataURL(url, { width: 640, margin: 1 }).then(setBild).catch(() => setBild(null));
  }, [sessionId, typ]);

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/25 p-6 text-center">
      {bild && (
        <img
          src={bild}
          alt="QR-kod till deltagarvyn"
          className="h-64 w-64 rounded-lg border border-border bg-white p-3"
        />
      )}
      <p className="font-sans text-xl font-bold">Skanna med mobilkameran</p>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          navigator.clipboard.writeText(lank);
          toast.success("Länken är kopierad");
        }}
      >
        Kopiera länk
      </Button>
    </div>
  );
}
