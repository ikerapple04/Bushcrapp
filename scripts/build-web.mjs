// Crea la web en dist/. WEB_BASE_URL=/Carpeta si no se publica en la raíz del dominio.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const at = (...p) => path.join(root, ...p);
const base = process.env.WEB_BASE_URL ?? "";
const out = at("dist");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(at("public"), { recursive: true });
fs.copyFileSync(at("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"), at("public/maplibre-gl-worker.mjs"));
execFileSync(process.execPath, [at("node_modules/expo/bin/cli"), "export", "-p", "web", "--output-dir", out], { cwd: root, stdio: "inherit" });

fs.copyFileSync(at("assets/images/icon.png"), path.join(out, "icon.png"));
const manifest = {
  name: "Rutas de montaña",
  short_name: "Rutas",
  description: "Encuentra rutas de montaña, guárdalas y síguelas sin conexión.",
  lang: "es",
  id: `${base}/`,
  start_url: `${base}/`,
  scope: `${base}/`,
  display: "standalone",
  background_color: "#F6F5F0",
  theme_color: "#0F5C4D",
  icons: [{ src: `${base}/icon.png`, sizes: `${iconSize()}x${iconSize()}`, type: "image/png", purpose: "any" }],
  // Con la web instalada en el ordenador, los GPX se abren con doble clic.
  file_handlers: [{ action: `${base}/`, accept: { "application/gpx+xml": [".gpx"] } }],
};
fs.writeFileSync(path.join(out, "manifest.webmanifest"), JSON.stringify(manifest));

const head = `
    <meta name="description" content="${manifest.description}" />
    <meta name="robots" content="noindex" />
    <meta name="theme-color" content="#F6F5F0" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#11191A" media="(prefers-color-scheme: dark)" />
    <meta name="apple-mobile-web-app-title" content="Rutas" />
    <link rel="manifest" href="${base}/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${base}/icon.png" />
    <script>if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("${base}/sw.js"));</script>
  </head>`;
const index = path.join(out, "index.html");
const replaceOnce = (text, from, to) => {
  if (text.split(from).length !== 2) throw new Error(`index.html ha cambiado: no se encuentra ${from}`);
  return text.replace(from, () => to);
};
let html = fs.readFileSync(index, "utf8");
html = replaceOnce(html, '<html lang="en">', '<html lang="es">');
html = replaceOnce(html, "initial-scale=1, shrink-to-fit=no", "initial-scale=1, viewport-fit=cover");
html = replaceOnce(html, "You need to enable JavaScript to run this app.", "Activa JavaScript para usar esta web.");
html = replaceOnce(html, "</head>", head);
fs.writeFileSync(index, html);

const files = fs
  .readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== "metadata.json")
  .map((f) => path.relative(out, path.join(f.parentPath, f.name)).split(path.sep).join("/"))
  .sort();
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(out, f)));
const worker = fs.readFileSync(at("web/sw.js"), "utf8").replace("__VERSION__", hash.digest("hex").slice(0, 12)).replace("__FILES__", () => JSON.stringify(files));
fs.writeFileSync(path.join(out, "sw.js"), worker);
// GitHub Pages: la misma página para cualquier dirección, y sin ocultar las carpetas que empiezan por «_».
fs.copyFileSync(index, path.join(out, "404.html"));
fs.writeFileSync(path.join(out, ".nojekyll"), "");
const size = files.reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0);
console.log(`Web lista en dist/: ${files.length} archivos, ${(size / 1e6).toFixed(1)} MB`);

function iconSize() {
  return fs.readFileSync(at("assets/images/icon.png")).readUInt32BE(16);
}
