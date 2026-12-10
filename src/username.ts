/**
 * Brukernavn (Dan 10. des 2026): kort @adresse kompisene kan skrive inn. Her ligger bare det som kan kontrolleres uten server:
 * rensing, format, hva som er e-post og hva som er brukernavn i «Legg til», og forslag laget av navnet brukeren har skrevet.
 * Om navnet er ledig avgjør alltid serveren (usernames_free / set_username i supabase/migrations/20261210080000_username.sql).
 */
export const UNAME_MIN = 3;
export const UNAME_MAX = 20;

/** Trims, drops leading @ and lowercases. Never throws. */
export function normalizeUsername(t: unknown): string {
  return typeof t === "string" ? t.trim().replace(/^@+/, "").toLowerCase() : "";
}

/** 3–20 characters of a–z, 0–9 and underscore (same rule as the database check). */
export function usernameFormatOk(n: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(n);
}

export type Lookup = { kind: "email" | "username"; value: string } | null;

/** What the person typed in «Legg til kompis»: an e-mail address (has @ inside) or a username (@navn, or just navn). */
export function parseLookup(input: unknown): Lookup {
  const s = typeof input === "string" ? input.trim() : "";
  if (!s) return null;
  if (s.startsWith("@")) {
    const v = normalizeUsername(s);
    return v ? { kind: "username", value: v } : null;
  }
  if (s.includes("@")) return { kind: "email", value: s };
  return { kind: "username", value: normalizeUsername(s) };
}

const MAP: Record<string, string> = { æ: "ae", ø: "o", å: "a", ä: "a", ö: "o", ü: "u", ß: "ss", ð: "d", þ: "th", ł: "l", đ: "d" };

/** Lowercase ASCII words from a name: «Dan Joakim Øvrebø» → ["dan","joakim","ovrebo"]. */
export function nameWords(name: unknown): string[] {
  if (typeof name !== "string") return [];
  const s = name.toLowerCase().replace(/[æøåäöüßðþłđ]/g, (c) => MAP[c]).normalize("NFD").replace(/[̀-ͯ]/g, "");
  return s.split(/[^a-z0-9]+/).filter(Boolean);
}

const clip = (s: string) => s.slice(0, UNAME_MAX).replace(/_+$/g, "");

/** Up to `max` valid suggestions from a display name (and, if given, the part of the e-mail before @), best first. No numbers. */
export function suggestUsernames(name: unknown, email?: unknown, max = 6): string[] {
  const w = nameWords(name);
  const out: string[] = [];
  const add = (c: string) => { c = clip(c); if (usernameFormatOk(c) && !out.includes(c)) out.push(c); };
  if (w.length) {
    add(w.join("_"));
    add(w.join(""));
    if (w.length > 1) { add(w[0] + "_" + w[w.length - 1][0]); add(w[0] + w[w.length - 1][0]); add(w[0] + "_" + w[w.length - 1]); }
    add(w[0]);
  }
  if (typeof email === "string" && email.includes("@")) {
    const local = nameWords(email.split("@")[0]).join("");
    if (local) add(local);
  }
  return out.slice(0, max);
}

/** Numbered variants of a base («dan_joakim» → dan_joakim7, dan_joakim42 …), for when the plain suggestions are taken. `rand` returns 0 ≤ x < 1. */
export function numberedVariants(base: string, n = 3, rand: () => number = Math.random): string[] {
  const out: string[] = [];
  let guard = 0;
  while (out.length < n && guard++ < 50) {
    const num = String(1 + Math.floor(rand() * 99));
    const c = clip(base.slice(0, UNAME_MAX - num.length)) + num;
    if (usernameFormatOk(c) && !out.includes(c)) out.push(c);
  }
  return out;
}
