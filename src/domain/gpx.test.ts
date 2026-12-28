import { GpxError, parseGpx } from "./gpx";
import { toGpx } from "./gpx-write";
import type { Poi } from "./types";

const wrap = (body: string) => `<?xml version="1.0"?><gpx version="1.1" creator="t">${body}</gpx>`;
const pt = (tag: string, lat: number, lon: number, ele?: number | string) =>
  `<${tag} lat="${lat}" lon="${lon}">${ele === undefined ? "" : `<ele>${ele}</ele>`}</${tag}>`;
const codeOf = (xml: string) => {
  try {
    parseGpx(xml);
  } catch (e) {
    return (e as GpxError).code;
  }
  return "sin error";
};

test("une los tramos en orden y lee el nombre", () => {
  const r = parseGpx(
    wrap(
      `<trk><name>Vuelta al Aneto &amp; Maladeta</name><trkseg>${pt("trkpt", 42.6, 0.6, 2140)}${pt("trkpt", 42.61, 0.61, 2200.5)}</trkseg>` +
        `<trkseg>${pt("trkpt", 42.62, 0.62, 2300)}${pt("trkpt", 42.63, 0.63, 2400)}</trkseg></trk>`,
    ),
  );
  expect(r.name).toBe("Vuelta al Aneto & Maladeta");
  expect(r.track).toHaveLength(4);
  expect(r.track[1]).toEqual({ lng: 0.61, lat: 42.61, ele: 2200.5 });
  expect(r.track[3].lat).toBe(42.63);
});

test("usa rte cuando no hay trk", () => {
  expect(parseGpx(wrap(`<rte>${pt("rtept", 42, 0)}${pt("rtept", 42.1, 0)}</rte>`)).track).toHaveLength(2);
});

test("sin altitud o con altitud ilegible queda null", () => {
  const { track } = parseGpx(wrap(`<trk><trkseg>${pt("trkpt", 42, 0)}${pt("trkpt", 42.1, 0, "abc")}</trkseg></trk>`));
  expect(track.map((p) => p.ele)).toEqual([null, null]);
});

test("el nombre numérico sigue siendo texto", () => {
  expect(parseGpx(wrap(`<trk><name>0042</name><trkseg>${pt("trkpt", 42, 0)}${pt("trkpt", 42.1, 0)}</trkseg></trk>`)).name).toBe("0042");
});

test("admite prefijos de espacio de nombres", () => {
  const xml = `<g:gpx xmlns:g="http://www.topografix.com/GPX/1/1"><g:trk><g:trkseg><g:trkpt lat="42" lon="0"/><g:trkpt lat="42.1" lon="0"/></g:trkseg></g:trk></g:gpx>`;
  expect(parseGpx(xml).track).toHaveLength(2);
});

test("quita puntos repetidos seguidos", () => {
  expect(parseGpx(wrap(`<trk><trkseg>${pt("trkpt", 42, 0)}${pt("trkpt", 42, 0)}${pt("trkpt", 42.1, 0)}</trkseg></trk>`)).track).toHaveLength(2);
});

test("lee archivos de más de mil puntos con nombres con entidades", () => {
  const many = Array.from({ length: 30000 }, (_, i) => pt("trkpt", 42 + i / 1e5, 0.5, 1000)).join("");
  expect(parseGpx(wrap(`<metadata><desc>${"&amp;&#241; ".repeat(3000)}</desc></metadata><trk><trkseg>${many}</trkseg></trk>`)).track).toHaveLength(30000);
});

test("errores con código", () => {
  expect(codeOf(wrap(pt("wpt", 42, 0)))).toBe("sin-recorrido");
  expect(codeOf(wrap(`<trk><trkseg>${pt("trkpt", 42, 0)}</trkseg></trk>`))).toBe("sin-recorrido");
  expect(codeOf("hola")).toBe("invalido");
  expect(codeOf("<html><body>Inicia sesión</body></html>")).toBe("invalido");
  expect(codeOf(wrap(`<trk><trkseg>${pt("trkpt", 95, 0)}${pt("trkpt", 42, 0)}</trkseg></trk>`))).toBe("invalido");
});

test("lee los puntos marcados, y uno ilegible no impide abrir la ruta", () => {
  const track = `<trk><trkseg>${pt("trkpt", 42, 0)}${pt("trkpt", 42.001, 0)}</trkseg></trk>`;
  const { waypoints } = parseGpx(wrap(`<wpt lat="42.1" lon="0.2"><ele>1800</ele><name>Vado</name><desc>Cruzar por la derecha</desc></wpt><wpt lat="x" lon="0"/>${track}`));
  expect(waypoints).toEqual([{ lat: 42.1, lng: 0.2, ele: 1800, name: "Vado", note: "Cruzar por la derecha" }]);
});

test("avisa si entre dos tramos falta camino, pero no por un corte corto del GPS", () => {
  const two = (lat: number) => wrap(`<trk><trkseg>${pt("trkpt", 42, 0)}${pt("trkpt", 42.001, 0)}</trkseg><trkseg>${pt("trkpt", lat, 0)}${pt("trkpt", lat + 0.001, 0)}</trkseg></trk>`);
  expect(parseGpx(two(42.002)).gaps).toBe(false);
  expect(parseGpx(two(42.02)).gaps).toBe(true);
});

test("lo que se guarda en GPX se vuelve a leer igual", () => {
  const track = [{ lng: 0.65, lat: 42.63, ele: 1500.5 }, { lng: 0.651, lat: 42.64, ele: null }];
  const mark: Poi = { id: "m", kind: "marca", lng: 0.65, lat: 42.63, ele: null, name: "A & <B>", note: "\"ojo\"", source: { name: "", url: "", date: null } };
  const back = parseGpx(toGpx({ name: "Pico <Ñ> & 'co'", track }, [mark]));
  expect(back).toMatchObject({ name: "Pico <Ñ> & 'co'", track, gaps: false, waypoints: [{ name: "A & <B>", note: "\"ojo\"", lat: 42.63 }] });
});
