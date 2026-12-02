export function granskningsAntal(mal: { status: string; avvisad_kommentar: string | null }[]) {
  return {
    attGranska: mal.filter((m) => m.status === "inskickad").length,
    komplettering: mal.filter((m) => m.status === "avvisad" || (m.status === "utkast" && !!m.avvisad_kommentar)).length,
    godkanda: mal.filter((m) => m.status === "godkand").length,
  };
}