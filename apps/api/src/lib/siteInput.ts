import { isIP } from "node:net";
import { isBlockedHostname, isPrivateIpAddress } from "./scanTarget";

// Validate stored links before rendering. The scanner checks DNS at connection time.
export function websiteUrl(input: string): string | undefined {
  if (input.length > 2048) return;
  try {
    const url = new URL(input.trim());
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.port || url.href.length > 2048) return;
    if (isIP(hostname) ? isPrivateIpAddress(hostname) : isBlockedHostname(hostname)) return;
    url.hash = "";
    return url.href;
  } catch {
    return;
  }
}
