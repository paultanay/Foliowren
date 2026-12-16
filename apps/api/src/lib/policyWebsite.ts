export type NormalizedPolicyWebsite =
  | {
      ok: true;
      url: string;
      hostname: string;
    }
  | {
      ok: false;
      error: string;
    };

export function normalizePolicyWebsiteUrl(value: string | null | undefined): NormalizedPolicyWebsite {
  const rawValue = value?.trim();
  if (!rawValue || rawValue.length > 2048 || /[\s\\\u0000-\u001f]/.test(rawValue)) {
    return invalidWebsiteUrl();
  }

  const candidate = /^https?:\/\//i.test(rawValue) ? rawValue : `https://${rawValue}`;

  try {
    const parsed = new URL(candidate);
    if (
      !["http:", "https:"].includes(parsed.protocol) ||
      parsed.username || parsed.password ||
      !parsed.hostname.includes(".") ||
      parsed.hostname.split(".").some((label) => !label)
    ) {
      return invalidWebsiteUrl();
    }

    return {
      ok: true,
      url: parsed.toString(),
      hostname: parsed.hostname,
    };
  } catch {
    return invalidWebsiteUrl();
  }
}

function invalidWebsiteUrl(): NormalizedPolicyWebsite {
  return { ok: false, error: "A valid website URL is required." };
}
