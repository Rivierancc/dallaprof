/** Only local IPv4 printer addresses may become browser navigation links. */
export function printerPageUrl(config: { ip: string; https: boolean }): string | null {
  const ip = config.ip.trim();
  const parts = ip.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255)) return null;
  const [a, b, , d] = parts.map(Number);
  if (!(a === 10 || (a === 172 && b !== undefined && b >= 16 && b <= 31) || (a === 192 && b === 168)) || d === 0 || d === 255) return null;
  return `${config.https ? "https" : "http"}://${ip}/`;
}