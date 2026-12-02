import riskFilm from "@/assets/intern-kontroll-risker.mp4.asset.json";
import riskUndertext from "@/assets/intern-kontroll-risker.vtt.asset.json";
import riskPoster from "@/assets/intern-kontroll-risker-poster.jpg.asset.json";
import kontrollFilm from "@/assets/intern-kontroll-kontroller.mp4.asset.json";
import kontrollUndertext from "@/assets/intern-kontroll-kontroller.vtt.asset.json";
import kontrollPoster from "@/assets/intern-kontroll-kontroller-poster.jpg.asset.json";
import atgardFilm from "@/assets/intern-kontroll-atgarder.mp4.asset.json";
import atgardUndertext from "@/assets/intern-kontroll-atgarder.vtt.asset.json";
import atgardPoster from "@/assets/intern-kontroll-atgarder-poster.jpg.asset.json";

export type IkFilm = {
  id: string;
  titel: string;
  text: string;
  src: string;
  undertext: string;
  poster: string;
  kapitel: readonly { t: number; namn: string }[];
};

export const IK_FILMER: readonly IkFilm[] = [
  {
    id: "risker", titel: "Ta fram risker", text: "Varför vi gör internkontroll och hur du registrerar en risk.",
    src: riskFilm.url, undertext: riskUndertext.url, poster: riskPoster.url,
    kapitel: [],
  },
  {
    id: "kontroller", titel: "Genomföra kontroller", text: "Från beredning till planerad kontroll, dokumentation och inskickat resultat. 2 min 27 s.",
    src: kontrollFilm.url, undertext: kontrollUndertext.url, poster: kontrollPoster.url,
    kapitel: [],
  },
  {
    id: "atgarder", titel: "Åtgärder och uppföljning", text: "Skapa en åtgärd, följ arbetet och ta med erfarenheterna till nästa år. 2 min 23 s.",
    src: atgardFilm.url, undertext: atgardUndertext.url, poster: atgardPoster.url,
    kapitel: [],
  },
];