import { formatM } from "@/domain/format";
import type { Poi, PoiKind } from "@/domain/types";

export const kindName: Record<PoiKind, string> = { refugio: "Refugio", agua: "Agua", cima: "Cima", mirador: "Mirador", marca: "Punto de la ruta" };

export function poiTitle(p: Poi): string {
  if (p.name) return p.name;
  return { refugio: "Refugio sin nombre", agua: "Fuente", cima: "Cima sin nombre", mirador: "Mirador", marca: "Punto sin nombre" }[p.kind];
}

/** Nunca afirma que un refugio esté abierto ni que el agua sea potable si el portal no lo dice. */
export function poiSummary(p: Poi): string {
  const parts: (string | false | null | undefined)[] = [];
  if (p.kind === "refugio") {
    parts.push(p.hut?.closed && (p.hut.notice ?? "Cerrado"));
    parts.push(p.hut?.guarded === true ? "Refugio guardado" : p.hut?.guarded === false ? "Refugio libre" : "Refugio");
    parts.push(!p.hut?.closed && !!p.hut?.capacity && `${p.hut.capacity} plazas`);
  } else if (p.kind === "agua") {
    parts.push(p.water?.drinkable === true ? "Consta como potable" : p.water?.drinkable === false ? "Agua no potable" : "Potabilidad: sin datos");
  } else parts.push(kindName[p.kind]);
  parts.push(p.ele !== null && formatM(p.ele));
  return parts.filter(Boolean).join(" · ");
}
