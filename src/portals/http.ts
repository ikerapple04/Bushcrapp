export class PortalError extends Error {
  constructor(public kind: "sin-conexion" | "ocupado" | "respuesta" | "falta-contacto", message: string) {
    super(message);
    this.name = "PortalError";
  }
}

const APP = "RutasMontana/1.0";
/** Los portales piden que cada app se identifique. El contacto solo se envía si el usuario lo ha escrito. */
export const userAgent = (contact?: string | null) => (contact ? `${APP} (uso personal; ${contact})` : `${APP} (uso personal)`);

export async function request(
  portal: string,
  url: string,
  { timeoutMs = 60000, signal, ...init }: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  const cancel = () => abort.abort();
  signal?.addEventListener("abort", cancel);
  let res: Response;
  try {
    // El navegador no deja cambiar el User-Agent, y pedirlo puede bloquear la petición.
    const headers = new Headers(init.headers);
    if (process.env.EXPO_OS === "web") headers.delete("User-Agent");
    res = await fetch(url, { ...init, headers, signal: abort.signal });
  } catch {
    throw new PortalError("sin-conexion", `No se ha podido conectar con ${portal}. Comprueba tu conexión.`);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
  if (res.status === 429 || res.status >= 502) throw new PortalError("ocupado", `${portal} está ocupado. Prueba otra vez en un minuto.`);
  if (!res.ok) throw new PortalError("respuesta", `${portal} ha respondido con un error (${res.status}).`);
  return res;
}

export async function requestJson(portal: string, url: string, init?: Parameters<typeof request>[2]): Promise<any> {
  const res = await request(portal, url, init);
  try {
    return await res.json();
  } catch {
    throw new PortalError("respuesta", `${portal} ha enviado una respuesta que no se entiende.`);
  }
}
