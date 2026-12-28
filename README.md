# Rutas de montaña

App para uso personal: encuentra rutas en varios portales, guárdalas en el teléfono y síguelas en tiempo real sin cobertura, con refugios, agua, cimas y miradores.

No necesita cuentas, claves ni servicios de pago.

## Qué hace

- **Buscar rutas.** Senderos señalizados de OpenStreetMap y salidas grabadas por gente en Camptocamp. De Wikiloc, Komoot, AllTrails y otros, descarga el GPX en su web y ábrelo o compártelo con la app.
- **Guardar sin conexión.** Descarga el mapa con relieve, los refugios y el agua de cada ruta. La descarga se puede parar y continuar.
- **Seguir la ruta.** Muestra lo que queda, el desnivel pendiente y el siguiente refugio. Avisa si te alejas más de 50 m del camino, también con la pantalla apagada.

Camptocamp pide un contacto a cada app: se escribe en Ajustes. También pide que se le avise antes de crear una app con sus datos.

## Instalar en el iPhone

Es gratis, con tu cuenta de Apple normal. Necesitas un ordenador con Windows o Mac y un cable.

1. En GitHub, abre **Actions → App para iPhone**, entra en la última ejecución correcta y descarga `rutas-montana-iphone`. Descomprímelo: dentro está `rutas-montana.ipa`.
2. Instala [Sideloadly](https://sideloadly.io) en el ordenador. En Windows también pide iTunes e iCloud descargados de la web de Apple, no de Microsoft Store.
3. Conecta el iPhone, arrastra el `.ipa` a Sideloadly, escribe tu cuenta de Apple y pulsa **Start**.
4. En el iPhone, activa **Ajustes → Privacidad y seguridad → Modo de desarrollador** y reinícialo.
5. En **Ajustes → General → VPN y gestión de dispositivos**, confía en tu cuenta.

Apple hace que caduque a los 7 días. Para renovarla, repite el paso 3 **sin borrar la app**: se conservan las rutas y los mapas. Renuévala siempre antes de salir a la montaña, porque caducada no se abre.

## Desarrollo

```bash
npm install
npm test
npm run typecheck
npm run web    # vista previa en el navegador, sin mapas descargados (Mac y Linux)
npm run apk    # Android: crea android/app/build/outputs/apk/release/app-release.apk
```

`npm run apk` necesita el SDK de Android y Java 17. El mapa usa código nativo, así que no funciona en Expo Go.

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

En iPhone, no cierres la app deslizándola hacia arriba durante la ruta: dejaría de seguirte. Bloquear la pantalla o cambiar de app no la para.

En Android, si el aviso no llega con la pantalla apagada, quita la optimización de batería para esta app.

## Datos

OpenStreetMap (ODbL), Refuges.info (CC BY-SA 2.0), Camptocamp (CC BY-NC-ND en las salidas), OpenFreeMap y OpenMapTiles, y Terrain Tiles de Mapzen en AWS.
