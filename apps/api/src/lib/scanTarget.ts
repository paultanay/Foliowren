import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

export type ScanTargetAddress = {
  address: string;
  family: number;
};

export type ScanTargetLookup = (hostname: string) => Promise<ScanTargetAddress[]>;

export type ScanTargetValidation =
  | {
      ok: true;
      url: string;
      hostname: string;
      address: ScanTargetAddress;
    }
  | {
      ok: false;
      error: string;
    };

export async function validateScanTargetUrl(
  value: string | null | undefined,
  lookupAddress: ScanTargetLookup = lookupPublicAddresses,
): Promise<ScanTargetValidation> {
  const parsed = parseHttpUrl(value);
  if (!parsed) return invalidUrl();

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const family = isIP(hostname);
  if (!family && isBlockedHostname(hostname)) return privateAddress();

  try {
    const addresses = family ? [{ address: hostname, family }] : await lookupAddress(hostname);
    if (
      !addresses.length ||
      addresses.some((entry) => entry.family !== isIP(entry.address) || isPrivateIpAddress(entry.address))
    ) return privateAddress();

    return { ok: true, url: parsed.href, hostname, address: addresses[0] };
  } catch {
    return { ok: false, error: "Scan target hostname could not be resolved." };
  }
}

export function isBlockedHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");

  return (
    !normalized.includes(".") ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    normalized.endsWith(".lan")
  );
}

// Limit IPv6 to global unicast. This also excludes mapped IPv4, link-local
// and translation addresses, regardless of how the URL parser formats them.
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
const reserved = new BlockList();
for (const cidr of [
  "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16",
  "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "192.168.0.0/16",
  "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/3",
  "2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20",
]) {
  const [address, prefix] = cidr.split("/");
  reserved.addSubnet(address, Number(prefix), isIP(address) === 6 ? "ipv6" : "ipv4");
}

export function isPrivateIpAddress(address: string): boolean {
  if (isIP(address) === 4) return reserved.check(address, "ipv4");
  return isIP(address) !== 6 || address.includes("%") ||
    !globalV6.check(address, "ipv6") || reserved.check(address, "ipv6");
}

function parseHttpUrl(value: string | null | undefined): URL | null {
  const rawValue = value?.trim();
  if (!rawValue || rawValue.length > 2048) return null;

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(rawValue) ? rawValue : `https://${rawValue}`;

  try {
    const parsed = new URL(candidate);
    if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname) return null;
    if (parsed.username || parsed.password || parsed.port || parsed.href.length > 2048) return null;
    parsed.hash = "";
    return parsed;
  } catch {
    return null;
  }
}

async function lookupPublicAddresses(hostname: string): Promise<ScanTargetAddress[]> {
  return lookup(hostname, { all: true });
}

function invalidUrl(): ScanTargetValidation {
  return { ok: false, error: "Scan target must be a public HTTP or HTTPS URL." };
}

function privateAddress(): ScanTargetValidation {
  return { ok: false, error: "Scan target must resolve to a public internet address." };
}
