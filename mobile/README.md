# Finanzas Maestras — app Android

Anota gastos e ingresos en segundos, también sin internet, y envía a la web los
movimientos que Banistmo avisa por notificación. Solo Android.

- **Anotar:** widget "Alta rápida", botón "Anotar gasto" de los ajustes rápidos,
  o mantener pulsado el icono.
- **Sin conexión:** todo se guarda en el teléfono y Android lo envía solo.
- **Banistmo:** exige dar acceso a notificaciones desde la pantalla de conexión.

## Estructura

- `modules/captura/` — módulo nativo (Kotlin): cola (`Almacen`), envío
  (`EnvioJob`), lector de notificaciones (`LectorDeAvisos`) y botón de ajustes
  rápidos (`BotonGasto`).
- `src/app/` — pantallas: `login`, `quick-add`, `conexion`.
- `src/widgets/` — el widget de la pantalla de inicio.
- `src/lib/api.ts` — cliente de `/api/mobile/*`. Los movimientos salen por
  `/api/ingest` desde el código nativo.

Al entrar, el servidor entrega una llave para este teléfono que no caduca y se
revoca desde la web, en "Conectar bancos".

## Compilar el APK

Expo Go no sirve (hay código nativo). En la nube de Expo, desde `mobile/`:

```sh
npx eas-cli@latest login
npx eas-cli@latest init      # la primera vez: escribe extra.eas.projectId
npx eas-cli@latest build --platform android --profile preview
```

El servidor de `app.json` → `extra.apiBaseUrl` debe tener ya publicada la
versión con `/api/ingest`.

En Android 13 o posterior, al instalar el APK a mano hay que abrir la
información de la app → ⋮ → "Permitir ajustes restringidos" antes de dar el
acceso a notificaciones.
