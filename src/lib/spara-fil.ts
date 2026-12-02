// Gemensam nedladdning: filen får alltid rätt filtyp och ändelse så att den öppnas i rätt program.
const TYPER: Record<string, { mime: string; namn: string }> = {
  ".docx": { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", namn: "Word-dokument" },
  ".pptx": { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", namn: "PowerPoint" },
  ".xlsx": { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", namn: "Excel" },
  ".pdf": { mime: "application/pdf", namn: "PDF" },
  ".png": { mime: "image/png", namn: "Bild" },
  ".csv": { mime: "text/csv", namn: "CSV" },
};

export function filandelse(blobTyp: string, namn: string): string {
  const fran = Object.keys(TYPER).find((e) => namn.toLowerCase().endsWith(e));
  if (fran) return fran;
  return Object.keys(TYPER).find((e) => blobTyp.startsWith(TYPER[e]!.mime)) ?? "";
}

export async function sparaFil(blob: Blob, namn: string) {
  const ext = filandelse(blob.type, namn);
  if (ext && !namn.toLowerCase().endsWith(ext)) namn += ext;
  const typ = ext ? TYPER[ext]! : null;
  const fil = typ && !blob.type.startsWith(typ.mime) ? new Blob([blob], { type: typ.mime }) : blob;
  const file = new File([fil], namn, { type: fil.type });
  if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: namn }); return; }
    catch (e) { if ((e as DOMException).name === "AbortError") return; }
  }
  const picker = (window as unknown as { showSaveFilePicker?: (o: unknown) => Promise<{ createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> }> }).showSaveFilePicker;
  if (picker && typ) {
    try {
      const h = await picker({ suggestedName: namn, types: [{ description: typ.namn, accept: { [typ.mime]: [ext] } }] });
      const w = await h.createWritable(); await w.write(fil); await w.close(); return;
    } catch (e) { if ((e as DOMException).name === "AbortError") return; }
  }
  const url = URL.createObjectURL(fil); const a = document.createElement("a");
  a.href = url; a.download = namn; document.body.appendChild(a); a.click(); a.remove();
  // Vänta med att släppa filen, annars kan webbläsaren spara den utan namn och filtyp.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
