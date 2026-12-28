export type LngLat = [number, number];
/** Oeste, sur, este, norte. */
export type Bounds = [number, number, number, number];

export type TrackPoint = { lng: number; lat: number; ele: number | null };

/** «marca»: un punto que puso en su GPX quien grabó la ruta. */
export type PoiKind = "refugio" | "agua" | "cima" | "mirador" | "marca";

/** De dónde sale un dato. `date` es una fecha ISO, o null si el portal no la da. */
export type Source = { name: string; url: string; date: string | null };

export type HutInfo = {
  /** true = guardado, false = libre, null = no se sabe. */
  guarded: boolean | null;
  capacity: number | null;
  phone: string | null;
  website: string | null;
  openingHours: string | null;
  /** Aviso del portal sobre su estado (cerrado, en ruinas…). */
  notice: string | null;
  /** Cerrado, destruido, privado…: no se puede contar con él para resguardarse. */
  closed: boolean;
};

export type Poi = {
  id: string;
  kind: PoiKind;
  name: string | null;
  lng: number;
  lat: number;
  ele: number | null;
  source: Source;
  /** Otros portales que han aportado datos a este punto. */
  otherSources?: Source[];
  hut?: HutInfo;
  water?: { drinkable: boolean | null };
  /** Lo que escribió quien marcó el punto. */
  note?: string | null;
};

export type RouteStats = {
  distanceM: number;
  ascentM: number | null;
  descentM: number | null;
  minEle: number | null;
  maxEle: number | null;
  durationMin: number | null;
};

export type PortalId = "osm" | "camptocamp";

/** Una ruta encontrada en un portal, antes de descargarla. */
export type RouteSummary = {
  portal: PortalId;
  id: string;
  name: string;
  detail: string;
  bounds: Bounds | null;
};

export type Route = {
  id: string;
  name: string;
  source: Source;
  /** De dónde salen las altitudes: del archivo, calculadas con el modelo del terreno, o no hay. */
  eleSource: "archivo" | "terreno" | null;
  /** Aviso que se muestra en la ficha, por ejemplo si el portal la tiene incompleta. */
  notice: string | null;
  track: TrackPoint[];
};
