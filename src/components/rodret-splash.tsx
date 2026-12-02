import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import rodretImg from "@/assets/rodret-splash.png.asset.json";


const SESSION_KEY = "rodret.splash.seen";

/**
 * Splash-skärm som visas en gång per session.
 * Enkel SVG i Organisationen-tema: en båt sedd från sidan där rodret (röda plattan
 * längst bak, under vattenlinjen) svänger fram och tillbaka.
 */
export function RodretSplash() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      setLeaving(false);
      setVisible(true);
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        /* ignore */
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => dismiss(), 3600);
    };

    // Deltagarsidan från QR-koden ska aldrig visa introt eller skicka vidare.
    const arDelta = window.location.pathname.startsWith("/delta");
    try {
      if (!arDelta && !sessionStorage.getItem(SESSION_KEY)) show();
    } catch {
      show();
    }

    const handler = () => {
      if (!window.location.pathname.startsWith("/delta")) show();
    };
    window.addEventListener("rodret:show-splash", handler);
    return () => {
      window.removeEventListener("rodret:show-splash", handler);
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function dismiss() {
    setLeaving(true);
    setTimeout(() => setVisible(false), 500);
    // Efter introt: gå till Hem, överst på sidan.
    const sida = window.location.pathname;
    if (sida !== "/" && !sida.startsWith("/auth") && !sida.startsWith("/hem") && !sida.startsWith("/delta")) {
      router.navigate({ to: "/hem" });
    }
    window.scrollTo({ top: 0 });
    document.querySelector("main")?.scrollTo({ top: 0 });
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Välkommen till Rodret"
      onClick={dismiss}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-opacity duration-500 ${
        leaving ? "opacity-0" : "opacity-100"
      }`}
      style={{ backgroundColor: "#f8f2ec" }}
    >
      {/* Rodret - exakt uppladdad bild */}
      <div className="rodret-boat-wrap relative w-[70vmin] max-w-[520px]">
        <img
          src={rodretImg.url}
          alt="Rodret"
          className="h-auto w-full drop-shadow-[0_18px_30px_rgba(0,0,0,0.18)]"
        />
      </div>

      {/* Titel + slogan i lekfull Organisationen-handskrift */}
      <div className="rodret-text mt-6 text-center">
        <h1 className="font-hand text-7xl font-bold text-brand-red md:text-9xl" style={{ transform: "rotate(-3deg)" }}>
          Rodret!
        </h1>
        <p className="mt-2 font-hand text-2xl text-black md:text-3xl">

          Styr Organisationen mot målet.
        </p>
      </div>

      <button
        onClick={dismiss}
        className="absolute bottom-8 text-xs font-medium uppercase tracking-widest text-brand-teal/60 hover:text-brand-teal"
      >
        Hoppa över
      </button>

      <style>{`
        @keyframes rodretBoatIn {
          0%   { transform: translateY(24px) scale(0.9); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes rodretRudderSway {
          0%   { transform: rotate(-28deg); }
          50%  { transform: rotate(28deg); }
          100% { transform: rotate(-28deg); }
        }
        @keyframes rodretBoatBob {
          0%   { transform: translateY(0); }
          50%  { transform: translateY(-4px); }
          100% { transform: translateY(0); }
        }
        @keyframes rodretTextIn {
          0%   { opacity: 0; transform: translateY(14px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes rodretBubbles {
          0%   { opacity: 0.7; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-10px); }
        }
        .rodret-boat-wrap {
          animation:
            rodretBoatIn 0.9s cubic-bezier(0.22, 1, 0.36, 1) both,
            rodretBoatBob 3.5s ease-in-out 0.9s infinite;
        }
        .rodret-rudder {
          animation: rodretRudderSway 1.6s ease-in-out infinite;
          transform-box: fill-box;
        }
        .rodret-bubbles circle {
          animation: rodretBubbles 1.6s ease-in-out infinite;
        }
        .rodret-bubbles circle:nth-child(2) { animation-delay: 0.4s; }
        .rodret-bubbles circle:nth-child(3) { animation-delay: 0.8s; }
        .rodret-text {
          animation: rodretTextIn 0.9s ease-out 0.6s both;
        }
      `}</style>
    </div>
  );
}
