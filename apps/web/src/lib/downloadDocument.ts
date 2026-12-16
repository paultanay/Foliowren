type DocumentExport = {
  filename: string;
  title: string;
  createdAt: string;
  sections: { heading: string; text: string }[];
};

function escapeText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function formatDocument(
  { title, createdAt, sections }: DocumentExport,
  format: "html" | "txt" = "html",
) {
  const generated = `Generated ${new Date(createdAt).toLocaleString()}`;
  return format === "txt"
    ? [title, generated, ...sections.map(({ heading, text }) => `${heading}\n${text}`)].join("\n\n")
    : `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${escapeText(title)}</title>
<style>
  body { max-width: 48rem; margin: auto; padding: 2rem; color: #182237; font: 1rem/1.6 system-ui, sans-serif; overflow-wrap: anywhere }
  header { border-bottom: 2px solid #4056bb; padding-bottom: 1rem; color: #445066 }
  h1, h2 { line-height: 1.2; color: #182237; break-after: avoid }
  h1 { font-size: 1.7rem }
  h2 { font-size: 1.1rem; margin-top: 2rem }
  p { white-space: pre-wrap }
  @media print { body { padding: 0; font-size: 11pt } }
</style>
</head><body>
<header>BusinessShield<h1>${escapeText(title)}</h1>${escapeText(generated)}</header>
${sections.map(({ heading, text }) => `<h2>${escapeText(heading)}</h2><p>${escapeText(text)}</p>`).join("\n")}
</body></html>`;
}

export function downloadDocument(data: DocumentExport, format: "html" | "txt" = "html") {
  const content = formatDocument(data, format);
  const type = format === "txt" ? "text/plain" : "text/html";
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${data.filename}.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
