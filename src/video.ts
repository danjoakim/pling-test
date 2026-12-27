/**
 * Korte videoklipp i samtalen (Dan, 27. des). Klippet krypteres som et bilde (samme nøkkel, samme bøtte) og meldingen bærer `vid` i den krypterte delen,
 * så serveren ser bare en fil av en viss størrelse. Alt som kommer fra en annen person i `vid` kontrolleres her før det vises.
 *
 * Ingen grense på lengde (Dan), men en grense på størrelse: Supabase Free tillater 50 MB per fil, og krypteringen legger til noen byte.
 * Klipp opp til `VID_AUTO` hentes av seg selv når samtalen åpnes; større venter til brukeren trykker.
 */
export const VID_MAX = 50 * 1024 * 1024 - 4096;
export const VID_AUTO = 10 * 1024 * 1024;

export interface Vid { p: string; w: number; h: number; d: number; s: number; t: string }

const MIMES = ["video/mp4", "video/quicktime", "video/webm"];
const EXT: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
const PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The video type of a picked file, or null when it is not a video we play. iOS sometimes gives an empty type, then the file name decides. */
export function vidMime(f: { type?: string; name?: string } | null | undefined): string | null {
  if (!f) return null;
  const t = String(f.type || "").toLowerCase();
  if (MIMES.includes(t)) return t;
  if (t === "video/x-m4v") return "video/mp4";
  if (t && !t.startsWith("video/")) return null;
  const m = /\.([a-z0-9]+)$/i.exec(String(f.name || ""));
  return m && EXT[m[1].toLowerCase()] ? EXT[m[1].toLowerCase()] : null;
}

/** A clean copy of a video entry from someone else's message, or null. Wrong types are replaced by safe defaults; the path must look like a path we made. */
export function validVid(x: unknown): Vid | null {
  const v = x as Record<string, unknown> | null | undefined;
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  if (typeof v.p !== "string" || !PATH.test(v.p)) return null;
  const num = (n: unknown, lo: number, hi: number, d: number) => (typeof n === "number" && Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n) : d);
  const t = typeof v.t === "string" && MIMES.includes(v.t) ? v.t : "video/mp4";
  const d = typeof v.d === "number" && Number.isFinite(v.d) && v.d >= 0 && v.d <= 86400 ? Math.round(v.d) : 0;
  return { p: v.p, w: num(v.w, 16, 8000, 16), h: num(v.h, 16, 8000, 9), d, s: num(v.s, 0, 60 * 1024 * 1024, 0), t };
}

/** 0:07, 1:05, 1:02:03 */
export function fmtDur(sec: number): string {
  const s = Math.max(0, Math.round(Number.isFinite(sec) ? sec : 0)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const two = (n: number) => (n < 10 ? "0" + n : String(n));
  return h ? h + ":" + two(m) + ":" + two(r) : m + ":" + two(r);
}

/** 850 KB, 2 MB, 14 MB (whole numbers; one decimal below 10 MB). */
export function fmtSize(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + " KB";
  const mb = n / (1024 * 1024);
  return (mb < 10 ? String(Math.round(mb * 10) / 10).replace(".", ",") : String(Math.round(mb))) + " MB";
}

/** File name for a saved copy. */
export function vidName(t: string): string {
  return t === "video/quicktime" ? "prek-video.mov" : t === "video/webm" ? "prek-video.webm" : "prek-video.mp4";
}
