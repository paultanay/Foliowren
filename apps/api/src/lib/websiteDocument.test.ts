import type { IncomingMessage } from "node:http";
import type { RequestOptions } from "node:https";
import { Readable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWebsiteDocument } from "./websiteDocument";

function response(statusCode: number, headers: Record<string, string>, chunks = ["<html></html>"]) {
  return Object.assign(Readable.from(chunks.map((chunk) => Buffer.from(chunk))), {
    statusCode,
    headers,
  }) as IncomingMessage;
}

const htmlHeaders = { "content-type": "text/html; charset=UTF-8" };
const lookup = async (hostname: string) => [
  { address: hostname === "example.com" ? "93.184.216.34" : "93.184.216.35", family: 4 },
];

describe("fetchWebsiteDocument", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("pins the approved address and retains Host and TLS identity at each redirect", async () => {
    const requests: RequestOptions[] = [];
    const document = await fetchWebsiteDocument("https://example.com/", lookup, async (options) => {
      requests.push(options);
      return requests.length === 1
        ? response(302, { location: "https://www.example.com/start" })
        : response(200, htmlHeaders);
    });
    expect(document.finalUrl).toBe("https://www.example.com/start");
    expect(document.html).toBe("<html></html>");
    expect(requests).toMatchObject([
      { hostname: "93.184.216.34", headers: { host: "example.com" }, servername: "example.com" },
      { hostname: "93.184.216.35", headers: { host: "www.example.com" }, servername: "www.example.com", path: "/start" },
    ]);
  });

  it("validates a redirect before sending a second request", async () => {
    let attempts = 0;
    await expect(fetchWebsiteDocument("example.com", lookup, async () => {
      attempts++;
      return response(302, { location: "http://localhost/" });
    })).rejects.toThrow(/public/);
    expect(attempts).toBe(1);
  });

  it("stops redirect loops", async () => {
    let attempts = 0;
    await expect(fetchWebsiteDocument("example.com", lookup, async () => {
      if (++attempts > 6) throw new Error("too many requests");
      return response(301, { location: "/again" });
    })).rejects.toThrow(/redirect/);
    expect(attempts).toBe(6);
  });

  it.each([
    response(404, htmlHeaders),
    response(200, { "content-type": "application/json" }),
    response(200, { ...htmlHeaders, "content-encoding": "gzip" }),
    response(200, htmlHeaders, ["   "]),
    response(200, htmlHeaders, ["x".repeat(1024 * 1024), "y"]),
  ])("rejects unusable documents and closes the stream %#", async (fixture) => {
    await expect(fetchWebsiteDocument("example.com", lookup, async () => fixture)).rejects.toThrow();
    expect(fixture.destroyed).toBe(true);
  });

  it("bounds DNS resolution within the overall time limit", async () => {
    vi.useFakeTimers();
    const outcome = expect(fetchWebsiteDocument("example.com", () => new Promise(() => {}))).rejects.toThrow(/timed out/);
    await vi.advanceTimersByTimeAsync(15_000);
    await outcome;
  });
});
