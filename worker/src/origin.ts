/** Exact match, "*", or a wildcard like "https://*.chesslearn.pages.dev" for Pages preview builds. */
export function originAllowed(origin: string | null, allowed: string[]): boolean {
  if (!origin) return false;
  return allowed.some((a) => {
    if (a === "*" || a === origin) return true;
    const m = a.match(/^(https?:\/\/)\*\.(.+)$/);
    return !!m && origin.startsWith(m[1]) && origin.endsWith(`.${m[2]}`);
  });
}
