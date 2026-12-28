# Rutas de montaña

App para uso personal: encuentra rutas en varios portales, guárdalas en el teléfono y síguelas en tiempo real sin cobertura, con refugios, agua, cimas y miradores.

No necesita cuentas, claves ni servicios de pago.

## Qué hace

- **Buscar rutas.** Senderos señalizados de OpenStreetMap y salidas grabadas por gente en Camptocamp. De Wikiloc, Komoot, AllTrails y otros, descarga el GPX en su web y ábrelo o compártelo con la app.
- **Guardar sin conexión.** Descarga el mapa con relieve, los refugios y el agua de cada ruta. La descarga se puede parar y continuar.
- **Seguir la ruta.** Muestra lo que queda, el desnivel pendiente y el siguiente refugio. Avisa si te alejas más de 50 m del camino, también con la pantalla apagada.

Camptocamp pide un contacto a cada app: se escribe en Ajustes. También pide que se le avise antes de crear una app con sus datos.

## Desarrollo

```bash
npm install
npm test
npm run typecheck
npm run web    # vista previa en el navegador, sin mapas descargados
npm run apk    # crea android/app/build/outputs/apk/release/app-release.apk
```

`npm run apk` necesita el SDK de Android y Java 17 o posterior. El mapa usa código nativo, así que no funciona en Expo Go.

## Organización

| Carpeta | Contenido |
| --- | --- |
| `src/domain` | Cálculos: GPX, desnivel, tiempo MIDE, progreso y desvío |
| `src/portals` | OpenStreetMap, Refuges.info y Camptocamp |
| `src/offline` | Teselas, mapas descargados y altitudes |
| `src/navigation` | Ruta en marcha y GPS en segundo plano |
| `src/map` | Estilo del mapa y componente |
| `src/storage` | Base de datos del teléfono |
| `src/screens` | Pantallas; `src/app` solo contiene las direcciones |

## Prueba antes de confiar en ella

Haz esto en un paseo corto y conocido:

1. Descarga una ruta con wifi y comprueba que pone «Disponible sin conexión».
2. Activa el modo avión, cierra la app y vuelve a abrirla. El mapa, el relieve y los nombres deben verse.
3. Empieza la ruta, apaga la pantalla y camina 10 minutos. Al encenderla, tu posición debe estar al día.
4. Con la pantalla apagada, aléjate más de 50 m del camino. Debe sonar y vibrar.
5. Mira cuánta batería ha gastado.

Si el aviso no llega con la pantalla apagada, quita la optimización de batería para esta app en los ajustes de Android. Algunas marcas cierran las apps en segundo plano.

## Datos

OpenStreetMap (ODbL), Refuges.info (CC BY-SA 2.0), Camptocamp (CC BY-NC-ND en las salidas), OpenFreeMap y OpenMapTiles, y Terrain Tiles de Mapzen en AWS.
