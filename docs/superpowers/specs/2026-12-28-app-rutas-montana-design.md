# App de rutas de montaña: diseño

> **Actualización del 28 de diciembre de 2026.** Tras aprobar este documento se pidió una app gratuita, de uso personal y con más portales de rutas. Cambia lo siguiente y, donde haya diferencias, vale esta nota:
>
> - Los datos se descargan desde el teléfono, no se incluyen al compilar. No hay catálogo propio.
> - Portales: OpenStreetMap (senderos señalizados), Camptocamp (salidas de gente), Refuges.info (refugios) y archivos GPX de cualquier otro portal. Wikiloc y similares se abren en su web: no se extraen datos de ellas.
> - Cada mapa descargado es un par de archivos MBTiles por ruta, escritos por la app. No hace falta alojar nada.
> - Se entrega como APK, sin tiendas. No hay dificultad estimada, porque los portales no la dan de forma fiable.
> - El navegador sirve de vista previa, sin mapas descargados.

Estado: propuesta aprobada el 28-12-2026. Lo marcado con **(decisión mía)** no se habló y se puede cambiar.

## Para qué
Preparar la salida en casa y no perderse arriba sin cobertura. Es para quien camina por el Pirineo y quiere ver en un solo sitio la ruta, los refugios y los puntos de interés.

## Qué hace la primera versión
1. **Mapa.** Pantalla principal con relieve, senderos, refugios, agua, cimas y miradores. Filtros por tipo y buscador de rutas y refugios.
2. **Ficha de ruta.** Distancia, desnivel, tiempo, dificultad, perfil de altura y refugios del camino.
3. **Ficha de refugio.** Altitud, guardado o libre, plazas, teléfono, web y rutas que pasan por él.
4. **Sin conexión.** Se descarga una ruta con su mapa. Después todo funciona en modo avión.
5. **Durante la ruta.** Posición, distancia y desnivel que faltan, siguiente refugio y aviso al salirse del camino.
6. **Importar GPX.** Una ruta importada tiene las mismas funciones que una del catálogo.

## Reglas
- Cada dato muestra su fuente y su fecha.
- Un dato que falta se muestra como «Sin datos». Nunca se supone, en especial si un refugio está abierto o si el agua es potable.
- Se usa sin cuenta.
- Una ruta solo aparece como «Disponible sin conexión» si la descarga terminó entera.
- La posición no sale del teléfono.

## Fuera
Red social, comentarios, reservas, pagos, cuentas, grabar recorridos, calcular rutas entre dos puntos, versión web y zonas fuera del Pirineo.

**Sería un fracaso** que alguien confiara en un dato inventado, o descubriera arriba que su mapa no se había descargado.

## Formas de construirla
| Opción | A favor | En contra |
|---|---|---|
| **Datos dentro de la app y mapa descargable (elegida)** | Sin servidor ni cuentas; fichas siempre sin conexión | Actualizar datos exige actualizar la app |
| Datos en Supabase | Datos al día sin actualizar la app | Servidor que mantener y sincronización que puede fallar; la v1 no lo necesita |
| Mapbox en lugar de MapLibre | Mapas de montaña ya hechos | Clave, cuotas y coste según uso |

Elegida por ser la que mejor cumple «sin cuenta y sin cobertura». Supabase encajará cuando haya usuarios, fotos o comentarios.

## Cómo se construye (decisiones mías)
- **App:** Expo SDK 58 y TypeScript. Textos en español. iOS y Android.
- **Mapa:** `@maplibre/maplibre-react-native` 11. No funciona en Expo Go, así que hace falta una versión de desarrollo instalada en el teléfono.
- **Estilo del mapa:** propio, publicado en una dirección web. Las descargas solo incluyen lo que está en ese estilo, así que el relieve tiene que ir dentro. Base de OpenFreeMap (datos de OpenStreetMap) y relieve de AWS Terrain Tiles.
- **Descargas:** una ruta se divide en tramos de 15 km y se descarga 1 km a cada lado, zoom 8 a 14. Así una travesía larga no descarga medio Pirineo.
- **Datos:** OpenStreetMap, preparados con scripts antes de publicar. Zona: oeste −2,0; sur 42,0; este 3,4; norte 43,4.
- **Catálogo inicial:** 10 rutas de OpenStreetMap, con altitudes de AWS Terrain Tiles. La lista la revisas tú.
- **Tiempo:** método MIDE: 4 km/h en llano, 400 m/h subiendo, 600 m/h bajando; se suma al tiempo mayor la mitad del menor. No incluye paradas.
- **Desnivel:** ignora cambios menores de 5 m para no sumar ruido del GPS.
- **Refugio en el camino:** a 500 m o menos de la ruta.
- **Aviso de desvío:** más de 50 m durante 3 posiciones seguidas. Se ignoran posiciones con precisión peor de 50 m. Se rearma al volver a menos de 30 m. Funciona con la pantalla apagada.

## Límites conocidos
- La v1 usa sombreado de relieve, sin curvas de nivel.
- El estado real de un refugio cambia por temporada. La app enseña su teléfono y no afirma que esté abierto.
- OpenStreetMap exige citar la fuente y compartir las bases derivadas con la misma licencia (ODbL).

## Datos comprobados el 28-12-2026
En la zona hay 15.702 cimas (94 % con altitud), 5.885 puntos de agua potable, 4.278 manantiales (solo el 19 % indica potabilidad) y 2.642 miradores. Fuente: Overture, con datos de OpenStreetMap.

## Por confirmar
- Cuántos refugios hay y qué datos traen. No se pudo comprobar: Overpass y Geofabrik no respondían desde el entorno.
- Que las condiciones de OpenFreeMap permiten descargar zonas. Si no, alojamos nosotros las teselas del Pirineo; el resto no cambia.
- El nombre de la app. Provisional: «Rutas de Montaña».
