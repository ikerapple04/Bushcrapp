/** Sustituye a expo-file-system en las pruebas con carpetas reales temporales. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "rutas-"));
type Part = string | { uri: string };
const join = (parts: Part[]) => path.join(...parts.map((p) => (typeof p === "string" ? p : decodeURIComponent(p.uri.replace("file://", "")))));

class Node {
  path: string;
  constructor(...parts: Part[]) {
    this.path = join(parts);
  }
  get uri() {
    return `file://${encodeURI(this.path)}`;
  }
  get exists() {
    return fs.existsSync(this.path);
  }
  delete() {
    fs.rmSync(this.path, { recursive: true });
  }
}
export class Directory extends Node {
  create() {
    fs.mkdirSync(this.path, { recursive: true });
  }
}
export class File extends Node {
  async write(data: Uint8Array) {
    fs.writeFileSync(this.path, data);
  }
  async move(to: File) {
    fs.renameSync(this.path, to.path);
    this.path = to.path;
  }
}
export const Paths = { document: { uri: `file://${root}` } };
