import { mkdir, writeFile } from "node:fs/promises";
import { build } from "vite";

// Only bundle the two public views. The standalone file has no server or account state.
const result = await build({
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    write: false,
    copyPublicDir: false,
    lib: { entry: "src/OfflineDemo.tsx", name: "BusinessShield", formats: ["iife"] },
  },
});
const files = [result].flat().flatMap(bundle => bundle.output);
const script = files.find(file => file.type === "chunk" && file.isEntry);
const style = files.find(file => file.type === "asset" && file.fileName.endsWith(".css"));
if (!script || !style || files.length !== 2) throw new Error("Expected exactly one script and one stylesheet");

const html = `<!doctype html>
<html lang="en" class="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>BusinessShield · Offline demo</title>
<style>${String(style.source).replace(/<\/style/gi, "<\\/style")}</style>
</head>
<body>
<div id="root"></div>
<script>${script.code.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`;
await mkdir("dist", { recursive: true });
await writeFile("dist/BusinessShield-demo.html", html);
console.log("Created apps/web/dist/BusinessShield-demo.html");
