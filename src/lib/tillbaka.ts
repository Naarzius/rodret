/** Logisk föräldersida när det inte finns något tidigare steg i Rodret. */
export function foraldraSida(pathname: string): string {
  const delar = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  if (delar.length <= 1) return "/hem";
  return "/" + delar.slice(0, -1).join("/");
}

/** Finns ett tidigare steg i Rodret i den här fliken? */
export function harTidigareSteg(state: unknown): boolean {
  const i = (state as Record<string, unknown> | null | undefined)?.["__TSR_index"];
  return typeof i === "number" && i > 0;
}
