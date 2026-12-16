// Fast form feedback only. The API still verifies addresses and the scanner checks DNS.
export function validWebsiteInput(value: string) {
  if (value.length > 2048 || !/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, "");
    if (url.username || url.password || url.port || url.href.length > 2048) return false;
    if (host.startsWith("[")) return /^\[[23][a-f0-9]{3}:/.test(host);
    return host.includes(".") && !/\.(localhost|internal|local|lan)$/.test(host) &&
      !/^(?:0|10|127|169\.254|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.[\d.]+$/.test(host);
  } catch {
    return false;
  }
}
