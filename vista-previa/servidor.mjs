// Abre la vista previa de la app en el navegador de este ordenador. No instala nada ni se ve desde fuera.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PORT = 8123; // Fijo: el navegador guarda tus rutas asociadas a esta dirección.
const URL_APP = `http://localhost:${PORT}`;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "app");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".ico": "image/x-icon", ".wasm": "application/wasm", ".ttf": "font/ttf" };

function openBrowser() {
  if (process.env.SIN_NAVEGADOR) return;
  const [cmd, args] =
    process.platform === "win32" ? ["cmd", ["/c", "start", "", URL_APP]] : process.platform === "darwin" ? ["open", [URL_APP]] : ["xdg-open", [URL_APP]];
  spawn(cmd, args, { stdio: "ignore" }).on("error", () => {});
}

const server = http.createServer((req, res) => {
  let file = path.join(root, "index.html");
  try {
    const wanted = path.join(root, decodeURIComponent(new URL(req.url, URL_APP).pathname));
    if (wanted.startsWith(root + path.sep) && fs.statSync(wanted).isFile()) file = wanted;
  } catch {
    // Las pantallas de la app no son archivos: se sirve la página principal.
  }
  res.writeHead(200, {
    "Content-Type": types[path.extname(file)] ?? "application/octet-stream",
    "Cache-Control": "no-cache",
    "Cross-Origin-Embedder-Policy": "credentialless",
    "Cross-Origin-Opener-Policy": "same-origin",
  });
  fs.createReadStream(file).pipe(res);
});
server.on("error", (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  console.log(`Ya estaba abierta. Entra en ${URL_APP}`);
  openBrowser();
});
server.listen(PORT, "localhost", () => {
  console.log(`\n  Rutas de montaña: ${URL_APP}\n\n  Deja esta ventana abierta mientras la uses. Para salir, ciérrala.\n`);
  openBrowser();
});
