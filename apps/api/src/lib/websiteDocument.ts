import http, { type IncomingMessage } from "node:http";
import https, { type RequestOptions } from "node:https";
import { isIP } from "node:net";
import { validateScanTargetUrl, type ScanTargetLookup } from "./scanTarget";

const MAX_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 5;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

// Only errors constructed here are safe to include in a scan or an alert.
export class ScanDocumentError extends Error {}

function requestDocument(options: RequestOptions): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const client = options.protocol === "https:" ? https : http;
    client.get(options, resolve).once("error", reject);
  });
}

export async function fetchWebsiteDocument(
  url: string,
  lookup?: ScanTargetLookup,
  request = requestDocument,
) {
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(new ScanDocumentError("Scan timed out.")), 15_000);
  // dns.lookup cannot be cancelled. Bound our wait and never connect on a late answer.
  const timeout = new Promise<never>((_, reject) => {
    controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true });
  });

  try {
    for (let hop = 0; ; hop++) {
      const target = await Promise.race([validateScanTargetUrl(url, lookup), timeout]);
      if (!target.ok) throw new ScanDocumentError(target.error);
      const parsed = new URL(target.url);
      // Connect directly to the validated IP. Preserve the original authority
      // for virtual hosts and certificate verification, with no socket reuse.
      const response = await Promise.race([request({
        protocol: parsed.protocol,
        hostname: target.address.address,
        servername: isIP(target.hostname) ? "" : target.hostname,
        agent: false,
        path: parsed.pathname + parsed.search,
        signal: controller.signal,
        maxHeaderSize: 16_384,
        headers: {
          host: parsed.host,
          accept: "text/html,application/xhtml+xml",
          "accept-encoding": "identity",
          "user-agent": "BusinessShieldScanner/0.1",
        },
      }), timeout]);
      try {
        const status = response.statusCode ?? 0;
        if (REDIRECTS.has(status)) {
          const location = response.headers.location;
          if (!location || hop >= MAX_REDIRECTS || !URL.canParse(location, parsed)) {
            throw new ScanDocumentError("Invalid or excessive redirects.");
          }
          url = new URL(location, parsed).href;
          continue;
        }
        if (status !== 200) throw new ScanDocumentError(`Website returned HTTP ${status}.`);
        const html = await Promise.race([readHtml(response), timeout]);
        return { finalUrl: parsed.href, status, headers: response.headers, html };
      } finally {
        response.destroy();
      }
    }
  } catch (error) {
    if (error instanceof ScanDocumentError) throw error;
    throw new ScanDocumentError("Could not retrieve the website.");
  } finally {
    clearTimeout(deadline);
  }
}

async function readHtml(response: IncomingMessage) {
  const contentType = response.headers["content-type"]?.split(";")[0].trim().toLowerCase();
  const encoding = response.headers["content-encoding"]?.toLowerCase();
  if ((contentType !== "text/html" && contentType !== "application/xhtml+xml") ||
      (encoding && encoding !== "identity")) {
    throw new ScanDocumentError("Expected an uncompressed HTML page.");
  }
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of response) {
    bytes += chunk.length;
    if (bytes > MAX_BYTES) throw new ScanDocumentError("Page exceeds the 1 MiB limit.");
    chunks.push(chunk);
  }
  const html = Buffer.concat(chunks).toString("utf8");
  if (!html.trim()) throw new ScanDocumentError("The page was empty.");
  return html;
}
