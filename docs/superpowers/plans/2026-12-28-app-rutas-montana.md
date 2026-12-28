# App de rutas de montaña: plan de implementación

> **Actualización del 28 de diciembre de 2026.** Tras aprobar este documento se pidió una app gratuita, de uso personal y con más portales de rutas. Cambia lo siguiente y, donde haya diferencias, vale esta nota:
>
> - Los datos se descargan desde el teléfono, no se incluyen al compilar. No hay catálogo propio.
> - Portales: OpenStreetMap (senderos señalizados), Camptocamp (salidas de gente), Refuges.info (refugios) y archivos GPX de cualquier otro portal. Wikiloc y similares se abren en su web: no se extraen datos de ellas.
> - Cada mapa descargado es un par de archivos MBTiles por ruta, escritos por la app. No hace falta alojar nada.
> - Se entrega como APK, sin tiendas. No hay dificultad estimada, porque los portales no la dan de forma fiable.
> - El navegador sirve de vista previa, sin mapas descargados.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App móvil con rutas, refugios y puntos de interés del Pirineo que funciona sin cobertura.

**Architecture:** La lógica (GPX, desnivel, progreso, desvío) son funciones puras en `src/domain`, probadas sin teléfono. Los datos se preparan con `scripts/data` y van dentro de la app. El mapa se descarga con `OfflineManager` de MapLibre.

**Tech Stack:** Expo SDK 58, Expo Router, TypeScript, @maplibre/maplibre-react-native 11, expo-sqlite, expo-location, expo-task-manager, expo-notifications, fast-xml-parser, jest-expo.

**Spec:** `docs/superpowers/specs/2026-12-28-app-rutas-montana-design.md`

## Global Constraints
- Textos visibles en español; código en inglés; archivos en kebab-case.
- Dato ausente = `null` en código y «Sin datos» en pantalla.
- Zona: `[-2.0, 42.0, 3.4, 43.4]` (oeste, sur, este, norte).
- Coordenadas siempre `[lng, lat]`; distancias y altitudes en metros.
- Sin cuentas; la posición no se envía a ningún servidor.
- Atribución visible en el mapa: «© OpenStreetMap».
- Dependencias con `npx expo install`. Tests: `npx jest <ruta>`. Cada tarea acaba con sus tests, `npx tsc --noEmit` en verde y un commit.

## Review Focus
1. Ruta de ida y vuelta por el mismo camino: el progreso no salta de la ida a la vuelta (Tarea 4).
2. Descarga cortada a medias: no figura como disponible y se puede reanudar (Tarea 7).
3. GPX sin altitudes: distancia correcta, desnivel y tiempo «Sin datos», no 0 (Tareas 2 y 3).
4. GPS impreciso en un barranco: no dispara el aviso (Tarea 5).
5. Permiso de ubicación denegado: el mapa y las fichas siguen funcionando (Tarea 9).

## Archivos
| Ruta | Responsabilidad |
|---|---|
| `src/domain/*.ts` | Tipos y cálculos puros, con su `.test.ts` al lado |
| `src/data/catalog.ts`, `src/data/imported-routes.ts` | Leer catálogo; guardar rutas GPX |
| `src/offline/route-packs.ts` | Descargar, reanudar y borrar mapas |
| `src/tracking/*.ts` | Posición en segundo plano y avisos |
| `src/screens/`, `src/components/`, `src/app/` | Pantallas, piezas comunes y rutas de navegación |
| `scripts/data/*.ts` → `assets/catalog/*.json` | Preparar los datos |
| `map-style/style.json` | Estilo del mapa publicado |

---

### Task 1: Proyecto y prueba del mapa sin conexión
Va primero porque es el mayor riesgo.

**Files:** Create: proyecto Expo, `src/domain/types.ts`, `src/constants.ts`, `map-style/style.json`, `src/screens/map/index.tsx`, `src/app/index.tsx`; Test: `map-style/style.test.ts`

**Interfaces — Produces:**
```ts
type LngLat = [number, number];
type TrackPoint = { lng: number; lat: number; ele: number | null };
type PoiKind = 'refugio' | 'agua' | 'cima' | 'mirador';
type Source = { name: string; url: string; date: string }; // fecha ISO
type HutInfo = { guarded: boolean | null; capacity: number | null; phone: string | null; website: string | null; openingHours: string | null };
type Poi = { id: string; kind: PoiKind; name: string | null; lng: number; lat: number; ele: number | null; source: Source; hut?: HutInfo; water?: { drinkable: boolean | null } };
type Difficulty = 'facil' | 'moderada' | 'dificil' | 'muy-dificil';
type Route = { id: string; name: string; origin: 'catalogo' | 'importada'; difficulty: Difficulty | null; track: TrackPoint[]; source: Source };
// constants.ts: STYLE_URL: string, ZONE_BOUNDS
```

- [ ] Crear el proyecto con `npx create-expo-app@latest`, conservando `docs/`; añadir MapLibre con su plugin, `expo-dev-client` y `jest-expo`.
- [ ] Copiar las skills de `maplibre/maplibre-agent-skills` a `.claude/skills/`.
- [ ] Test del estilo: valida con `@maplibre/maplibre-gl-style-spec` sin errores; contiene una fuente `raster-dem` con `encoding: 'terrarium'` y `maxzoom: 12`, y una capa `hillshade`.
- [ ] Escribir `style.json` a partir del estilo de OpenFreeMap más el relieve `https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png`. Confirmar las condiciones de uso de OpenFreeMap y anotarlas en el diseño.
- [ ] Publicar el estilo y apuntar `STYLE_URL` a él.
- [ ] En un teléfono: ver el mapa con relieve, descargar una zona de 15 × 15 km con `OfflineManager.createPack`, activar modo avión, reiniciar la app y comprobar calles, textos y relieve a zoom 14. **Si falla, parar y revisar el diseño.**

### Task 2: Leer GPX
**Files:** Create: `src/domain/gpx.ts`, `gpx.test.ts`

**Interfaces — Produces:** `parseGpx(xml: string): { name: string | null; track: TrackPoint[] }`; lanza `GpxError` con `code: 'invalido' | 'sin-recorrido'`.

- [ ] Tests:
  - dos `trkseg` de 2 puntos → `track.length === 4`, en orden
  - archivo con `rte` y sin `trk` → usa los puntos `rtept`
  - punto sin `<ele>` → `ele === null`
  - solo `wpt` → `code === 'sin-recorrido'`; texto que no es XML, o coordenadas fuera de rango → `'invalido'`
- [ ] Implementar con `fast-xml-parser`, sin procesar entidades.

### Task 3: Distancia, desnivel y tiempo
**Files:** Create: `src/domain/geo.ts`, `src/domain/route-stats.ts`, y sus tests

**Interfaces — Produces:**
```ts
distanceM(a: LngLat, b: LngLat): number            // haversine
cumulativeDistances(track: TrackPoint[]): number[]
climb(track: TrackPoint[]): { ascentM: number; descentM: number } | null
mideMinutes(distanceM: number, ascentM: number, descentM: number): number
routeStats(track: TrackPoint[]): { distanceM: number; ascentM: number | null; descentM: number | null; minEle: number | null; maxEle: number | null; durationMin: number | null }
```

- [ ] Tests:
  - `distanceM([0, 42], [0, 43])` ≈ 111 195, margen 100
  - `mideMinutes(12000, 900, 900) === 315`
  - altitudes `[1000, 1003, 1001, 1004, 1000]` → ascenso 0 y descenso 0
  - altitudes `[1000, 1100, 1050]` → `{ ascentM: 100, descentM: 50 }`
  - algún `ele` nulo → desnivel y tiempo `null`, con `distanceM > 0`
- [ ] Implementar. `climb` guarda una altitud de referencia y solo suma cuando la diferencia llega a 5 m.

### Task 4: Progreso y siguiente refugio
**Files:** Create: `src/domain/progress.ts`, `src/domain/route-pois.ts`, y sus tests

**Interfaces — Consumes:** Tarea 3. **Produces:**
```ts
poisAlong(track: TrackPoint[], pois: Poi[], maxM?: number): { poi: Poi; alongM: number }[] // 500 por defecto, ordenado
type Progress = { alongM: number; remainingM: number; remainingAscentM: number | null; distanceToTrackM: number; nextHut: { poi: Poi; distanceM: number; ascentM: number | null } | null };
computeProgress(track: TrackPoint[], huts: { poi: Poi; alongM: number }[], position: LngLat, previousAlongM: number | null): Progress
```

- [ ] Tests:
  - refugio a 400 m del camino entra; a 600 m no
  - en mitad de una ruta recta de 10 km → `remainingM` ≈ 5000, margen 20
  - ida y vuelta de 5 + 5 km, a 1 km del inicio: con `previousAlongM = 900` → `alongM` ≈ 1000; con `8900` → ≈ 9000
  - pasado el último refugio → `nextHut === null`
- [ ] Implementar. Entre los tramos a menos de «distancia mínima + 25 m», elegir el más cercano a `previousAlongM`; si es `null`, el primero.

### Task 5: Aviso de desvío
**Files:** Create: `src/domain/off-route.ts` y su test

**Interfaces — Produces:**
```ts
type OffRouteState = { consecutive: number; alerted: boolean };
const initialOffRoute: OffRouteState;
updateOffRoute(state: OffRouteState, fix: { distanceM: number; accuracyM: number | null }): { state: OffRouteState; alert: boolean }
```

- [ ] Tests, por secuencia de distancias con precisión 10 m:
  - `[60, 60, 60]` avisa solo en la tercera; una cuarta de 60 no repite
  - `[60, 60, 20, 60, 60]` no avisa
  - tras avisar, `[40, 60, 60, 60]` no repite; `[25, 60, 60, 60]` sí
  - `[200, 200, 200]` con precisión 80 m o `null` no avisa
- [ ] Implementar con los umbrales del diseño como constantes.

### Task 6: Datos del Pirineo
**Files:** Create: `scripts/data/fetch-osm.ts`, `normalize-poi.ts`, `build-routes.ts`, `route-list.json`, `src/data/catalog.ts`; Output: `assets/catalog/pois.json`, `routes.json`; Test: `scripts/data/normalize-poi.test.ts`, `src/data/catalog.test.ts`

**Interfaces — Consumes:** Tareas 1 y 4. **Produces:**
```ts
normalizePoi(el: OsmElement): Poi | null
getPois(kinds?: PoiKind[]): Poi[]; getPoi(id: string): Poi | null
getCatalogRoutes(): Route[]; routesNear(poi: Poi): Route[]
search(text: string, routes: Route[]): { routes: Route[]; huts: Poi[] }
```

- [ ] Tests de `normalizePoi`:
  - `tourism=alpine_hut` → `guarded: true`; `tourism=wilderness_hut` o `shelter_type=basic_hut` → `guarded: false`
  - `capacity=abc` → `null`; `ele="2.140 m"` → `null` y `ele=2140` → `2140`
  - `natural=spring` sin `drinking_water` → `drinkable: null`; `drinking_water=no` → `false`; `amenity=drinking_water` sin más etiquetas → `true`
  - refugio sin nombre se conserva con `name: null`; `source.date` es la fecha del elemento
- [ ] Tests del catálogo: `search('goriz', …)` encuentra «Góriz»; todos los puntos caen en la zona; 10 rutas, cada una sin altitudes nulas ni saltos de más de 500 m entre puntos.
- [ ] Implementar descarga con Overpass de refugios, agua, `natural=peak`, `tourism=viewpoint` y las relaciones `route=hiking` elegidas. Guardar la respuesta sin procesar para poder repetir el resto sin red.
- [ ] Ejecutar la descarga. **El 28-12-2026 Overpass y Geofabrik cortaban la conexión desde el entorno en la nube**, aun estando permitidos. Si sigue igual, ejecutar el script en el ordenador del usuario. Antes de seguir, contar refugios y cuántos tienen altitud, plazas y teléfono.
- [ ] Solo si no hay otra vía: agua, cimas y miradores también están en Overture (`s3://overturemaps-us-west-2`, capa `base`). Refugios y rutas no.
- [ ] Proponer las 10 rutas en `route-list.json` y **pedir al usuario que las revise** antes de generarlas.

### Task 7: Descargas
**Files:** Create: `src/offline/corridor.ts`, `src/offline/route-packs.ts`, y sus tests

**Interfaces — Consumes:** Tarea 3. **Produces:**
```ts
corridorBounds(track: TrackPoint[], chunkM?: number, marginM?: number): LngLatBounds[] // 15000 y 1000
type OfflineStatus = { state: 'ninguna' | 'parcial' | 'descargando' | 'completa'; progress: number; bytes: number };
getRouteStatus(routeId: string): Promise<OfflineStatus>
downloadRoute(route: Route, onProgress: (s: OfflineStatus) => void): Promise<void> // también reanuda
deleteRouteMap(routeId: string): Promise<void>
```

- [ ] Tests, con `OfflineManager` simulado:
  - ruta de 40 km → 3 zonas; cada punto cae dentro de alguna, con 1 km de margen
  - 3 zonas, 2 completas → `'parcial'`; al reanudar solo crea o continúa la que falta
  - un error de red deja `'parcial'` y rechaza la promesa; nunca `'completa'`
  - borrar una ruta no toca las zonas de otra
- [ ] Implementar con `metadata: { routeId, chunk, chunkCount }`, zoom 8 a 14.

### Task 8: Pantallas para preparar la salida
**Files:** Create: `src/screens/{map,route,hut,routes}/`, `src/components/{data-row,elevation-profile,source-note}.tsx`, `src/data/imported-routes.ts`, `src/app/{_layout,index,rutas}.tsx`, `src/app/ruta/[id].tsx`, `src/app/refugio/[id].tsx`; Test: junto a cada pantalla

**Interfaces — Consumes:** Tareas 1 a 7. **Produces:** `saveImportedRoute(r: Route): Promise<void>`, `getImportedRoutes(): Promise<Route[]>`, `deleteImportedRoute(id: string): Promise<void>`

- [ ] Tests de pantalla:
  - refugio con `capacity: null` y `openingHours: null` → «Sin datos» en ambos; nunca «Abierto»
  - agua con `drinkable: null` → «Potabilidad desconocida»
  - ruta sin altitudes → distancia visible, desnivel y tiempo «Sin datos», y sin perfil
  - las fichas muestran fuente y fecha
  - estado `'parcial'` → «Descarga incompleta» y botón «Reanudar»
  - importar un GPX erróneo → «Este archivo no contiene una ruta» y no guarda nada
- [ ] Implementar mapa con filtros, agrupación de puntos y buscador; fichas; lista de rutas; importar con `expo-document-picker`; guardar en SQLite.

### Task 9: Durante la ruta
**Files:** Create: `src/tracking/{session,location-task}.ts`, `src/screens/navigate/index.tsx`, `src/app/navegar/[id].tsx`, y sus tests

**Interfaces — Consumes:** Tareas 4, 5 y 8. **Produces:** `startSession(route: Route): Promise<'ok' | 'sin-permiso'>`, `stopSession(): Promise<void>`, `useSession(): { progress: Progress | null; offRoute: boolean; lastFixAt: number | null }`

- [ ] Tests, con ubicación simulada:
  - permiso denegado → `'sin-permiso'`, mensaje con botón a Ajustes, y el mapa sigue utilizable
  - tres posiciones a 60 m → una sola notificación «Te has salido de la ruta»
  - más de 60 s sin posición → «Sin señal GPS» en vez del último dato como actual
  - `stopSession` detiene la ubicación en segundo plano
- [ ] Implementar con `expo-location` y `expo-task-manager`; servicio visible en Android. Pedir el permiso en segundo plano solo al empezar una ruta y explicando para qué.

### Task 10: Prueba real
**Files:** Create: `README.md`, `docs/prueba-en-campo.md`

- [ ] `README.md`: arrancar, regenerar datos y licencias (ODbL).
- [ ] Lista de prueba en un teléfono: descargar una ruta, modo avión, reiniciar, abrir fichas, empezar la ruta, apagar la pantalla, salirse 60 m y recibir el aviso; medir la batería en 1 h.
- [ ] Ejecutar la lista y anotar el resultado. Corregir los fallos antes de dar la v1 por terminada.
