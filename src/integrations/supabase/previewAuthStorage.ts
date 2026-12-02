export function brokeredPreviewStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try { window.localStorage.getItem("storage-probe"); return window.localStorage; }
  catch { return undefined; }
}
