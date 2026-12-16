import { describe, expect, it } from "vitest";
import { validateScanTargetUrl, type ScanTargetLookup } from "./scanTarget";

const publicLookup: ScanTargetLookup = async () => [{ address: "93.184.216.34", family: 4 }];
const privateLookup: ScanTargetLookup = async () => [{ address: "10.0.0.5", family: 4 }];

describe("validateScanTargetUrl", () => {
  it("accepts public HTTP and HTTPS targets", async () => {
    await expect(validateScanTargetUrl("example.com", publicLookup)).resolves.toEqual({
      ok: true,
      url: "https://example.com/",
      hostname: "example.com",
      address: { address: "93.184.216.34", family: 4 },
    });
    await expect(validateScanTargetUrl("http://example.com/path", publicLookup)).resolves.toEqual({
      ok: true,
      url: "http://example.com/path",
      hostname: "example.com",
      address: { address: "93.184.216.34", family: 4 },
    });
  });

  it("rejects non-HTTP protocols", async () => {
    await expect(validateScanTargetUrl("file:///etc/passwd", publicLookup)).resolves.toEqual({
      ok: false,
      error: "Scan target must be a public HTTP or HTTPS URL.",
    });
  });

  it("rejects localhost and private literal IP targets", async () => {
    for (const url of ["http://localhost", "http://127.0.0.1", "http://10.0.0.1", "http://192.168.1.10"]) {
      const result = await validateScanTargetUrl(url, publicLookup);

      expect(result).toEqual({
        ok: false,
        error: "Scan target must resolve to a public internet address.",
      });
    }
  });

  it("rejects hostnames that resolve to private IP addresses", async () => {
    await expect(validateScanTargetUrl("https://internal.example.com", privateLookup)).resolves.toEqual({
      ok: false,
      error: "Scan target must resolve to a public internet address.",
    });
  });
});

describe("public destination policy", () => {
  it.each([
    "https://user:password@example.com",
    "https://example.com:8443",
    "http://localhost.",
    "https://intranet",
    "https://example.com/" + "a".repeat(2048),
    "http://192.0.2.1",
    "https://[::ffff:7f00:1]",
    "https://[2001:db8::1]",
    "https://[ff02::1]",
    "https://[64:ff9b::1]",
  ])("rejects a disallowed destination %#", async (url) => {
    await expect(validateScanTargetUrl(url, publicLookup)).resolves.toMatchObject({ ok: false });
  });

  it("rejects a mixed public and private DNS response", async () => {
    await expect(validateScanTargetUrl("example.com", async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "0:0:0:0:0:ffff:0a00:0001", family: 6 },
    ])).resolves.toMatchObject({ ok: false });
  });

  it("accepts a public IPv6 literal without resolving it", async () => {
    await expect(validateScanTargetUrl("https://[2606:4700:4700::1111]", privateLookup)).resolves.toMatchObject({
      ok: true,
      address: { address: "2606:4700:4700::1111", family: 6 },
    });
  });
});
