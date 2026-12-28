/** Un archivo abierto con esta app llega como dirección content:// o file://. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return /^(content|file):\/\//.test(path) ? `/importar?uri=${encodeURIComponent(path)}` : path;
}
