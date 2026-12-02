import { createMiddleware } from "@tanstack/react-start";
import { loggVisningsHeaders } from "./handelselogg-regler";

export const attachLoggContext = createMiddleware({ type: "function" }).client(async ({ next }) => {
  let viewId: string | null = null;
  try {
    const stored = JSON.parse(sessionStorage.getItem("rodret.viewAs") ?? "null");
    if (typeof stored?.userId === "string") viewId = stored.userId;
  } catch { /* Display context never controls authorization. */ }
  return next({ headers: loggVisningsHeaders(viewId) });
});