@AGENTS.md

# Tipo+ (blood-app)

`AGENTS.md` explica el framework (Angular Native). Este archivo explica **este proyecto**: qué es
la app, cómo está organizado el código y qué convenciones sigue. `PRODUCT.md` tiene el porqué del
producto y `DESIGN.md` el sistema visual; léelos antes de tocar una pantalla.

## La app

Registro familiar privado de tipos de sangre y cédulas (Ecuador, textos en español). Vive en el
teléfono: sin cuenta, sin backend, sin sincronización. Los datos están en SQLite (`blood.db`) y
solo salen cuando el usuario muestra un código QR a otro teléfono con la app.

Dos pestañas, cada una con su pila nativa (`src/app/app.routes.ts`):

| Ruta | Pantalla | Qué hace |
| --- | --- | --- |
| `/home` | `HomeScreen` | Lista de personas con búsqueda; botones Escanear y Agregar |
| `/home/person/new`, `/home/person/:id/edit` | `PersonFormScreen` | Alta y edición |
| `/home/person/:id` | `PersonScreen` | Ficha: tipo de sangre, cédula, contacto, borrar |
| `/home/blood-types`, `/settings/blood-types` | `BloodTypesScreen` | Tipos de sangre propios (añadir, borrar); desde el formulario se abre en la pila de Personas |
| `/home/person/:id/share` | `ShareQrScreen` | QR de una sola persona |
| `/home/scan`, `/settings/scan` | `ScanScreen` | Cámara que lee los códigos de otro teléfono |
| `/home/scan/review`, `/settings/scan/review` | `ReviewScreen` | Revisa lo leído antes de guardar |
| `/settings` | `SettingsScreen` | Tema, tipos de sangre, copiar a otro teléfono, bloqueo y protección, compartir la app, borrar todo |
| `/settings/app` | `ShareAppScreen` | QR y enlace para descargar la app (`DOWNLOAD_URL`) |
| `/settings/share` | `ShareSelectScreen` | Elegir a quién compartir |
| `/settings/share/qr` | `ShareQrScreen` | Los QR numerados de las personas elegidas |

`ScanScreen` y `ReviewScreen` reciben `base` (`/home` o `/settings`) por `data` de la ruta y abre la revisión en la
misma pila con `navigation.replace`, así "atrás" vuelve a donde se empezó.

## Estructura

```
src/
  main.ts                  registra vistas nativas (Expo UI, ui-text-button, expo-camera) y monta App
  styles.css               Tailwind v4 + tokens propios: brand, brand-light, control, ink-muted
  app/
    app.ts                 raíz: safe-area-provider + native-stack-outlet; restaura el tema y pone la cubierta de bloqueo
    app.config.ts          router, provideDataSource('sqlite') y los iconos lucide registrados
    app.routes.ts          todas las rutas, con loadComponent
    core/data/             app.database.ts (esquema y migraciones), provide-data-source.ts
    shared/                *.shared.ts: app-bar (con búsqueda), pestañas, tema, diálogo de confirmación, casilla
    testing/database.ts    useMemoryDatabase(), seedPersons() y personas de ejemplo para tests
    testing/lock.ts        fakePhone(): almacenamiento, aviso biométrico y estado de la app para tests
    home/                  home.stack.ts + screens/
    settings/              settings.stack.ts + screens/
    person/                model/ data/ components/ screens/
    blood-type/            model/ data/
    transfer/              model/ data/ components/ screens/   (copia por QR)
    lock/                  model/ data/ components/   (bloqueo biométrico)
assets/                    icono y splash en PNG; assets/svg/ son sus fuentes
plugins/                   config plugins de Expo propios (firma del release de Android)
scripts/build-apk.js       npm run apk: el APK firmado, en dist/
docs/design-system-tailwind.md   borrador de sistema visual, no es un compromiso
docs/publicar-android.md   cómo generar y repartir el APK
```

`ios/` y `android/` no están en git: los genera `expo run:*` (prebuild). La configuración nativa
va en `app.json` (plugins, permisos, icono, splash), no en esas carpetas.

La app no está en las tiendas: se reparte como APK (`npm run apk`, ver `docs/publicar-android.md`).
El keystore está en `signing/`, fuera de git. El paquete `com.javiko.tipomas` no se cambia y
`android.versionCode` sube en cada APK repartido; si no, la actualización no se instala encima.

### Una carpeta por funcionalidad

Cada funcionalidad repite las mismas capas, y cada archivo dice su papel en el nombre:

- `model/*.model.ts`: interfaces, constantes y errores con mensaje para el usuario
  (`BloodTypeInUseError`, `TransferError`). Sin Angular.
- `data/*.repository.ts`: clase abstracta, que es además el token de inyección.
- `data/sqlite-*.repository.ts`: la implementación con SQL. Es la única capa que toca
  `bloodDatabase`.
- `data/*.store.ts`: estado en signals (`providedIn: 'root'`). Signals privados `_x` y públicos de
  solo lectura; `load()` pone `loading` y `error`; las mutaciones escriben en el repositorio y
  luego actualizan el signal.
- `data/*.mapper.ts`: fila snake_case de SQLite ↔ modelo camelCase.
- `components/`: piezas reutilizables. `screens/*.screen.ts`: una por ruta.
- `*.test.ts` al lado del archivo que prueba.

Las pantallas hablan con los **stores**, nunca con un repositorio ni con la base de datos.

### Datos

- `core/data/app.database.ts`: tablas `blood_type` (`code` PK, `is_custom`) y `person` (`id` UUID,
  `dni` UNIQUE, `blood_type_code` FK, `email` NOCASE). Un cambio de esquema es una **migración
  nueva** al final de la lista (`to: 3`...), nunca editar una existente: ya corrió en teléfonos.
- Los ocho tipos estándar se siembran en la migración 1 y no se borran nunca. Un tipo propio
  (`is_custom = 1`) no se borra mientras alguien lo tenga.
- Un código de tipo de sangre se guarda siempre normalizado con `normalizeBloodType`
  (mayúsculas, sin espacios sobrantes, máximo `BLOOD_TYPE_MAX_LENGTH`).
- `provideDataSource('sqlite')` enlaza cada repositorio abstracto con su implementación. Un
  repositorio nuevo se registra ahí.
- `PersonRepository.importMany(plan)` escribe una importación entera en una transacción: todo o
  nada.

### Copia por QR (`transfer/`)

- `data/transfer.codec.ts`: el formato `TIPO+1:<set>:<página>/<total>:<filas JSON>`, solo ASCII.
  `encodePages` reparte personas en códigos de hasta `PAGE_BYTES`; `decodePage` valida y lanza
  `TransferError` (`foreign`, `newer`, `damaged`); `TransferCollector` junta las páginas de un
  envío en cualquier orden. Cambiar el formato exige subir `VERSION`.
- `data/qr.ts`: dibuja el QR como SVG (nivel M) con `qrcode-generator`.
- `data/transfer.plan.ts`: funciones puras. `reviewItems` compara lo recibido con lo que hay,
  por cédula (`new`, `same`, `different`); `importPlan` decide qué crear y qué actualizar.
- `data/transfer.session.ts`: lo que una pantalla deja a la siguiente (ids a compartir, personas
  leídas). En memoria, nunca se guarda.
- `components/qr-camera.ts`: directiva sobre `<expo-camera qrCamera>` y el token `CAMERA_ACCESS`
  (permiso de cámara), que los tests sustituyen.
- Nada se guarda antes de `ReviewScreen`, y una persona que ya existe no cambia salvo que el
  usuario active "Actualizar" para ella.

### Privacidad (`lock/`)

- `data/lock.store.ts`: las dos opciones de Ajustes, apagadas por defecto y guardadas en async
  storage (`lock.open`, `lock.actions`). `atOpen` pide huella, rostro o código del teléfono al
  abrir y al volver tras `RELOCK_MS` en segundo plano; `forActions` lo pide antes de mostrar un QR
  o de borrar. Activar o desactivar cualquiera exige pasar el aviso.
- Una acción sensible nueva llama a `await lock.confirm('Confirma que eres tú para ...')` y no
  sigue si responde `false`.
- `components/lock-cover.ts` tapa la app desde `app.ts` sin desmontar las pantallas de debajo.
- Un teléfono sin bloqueo de pantalla no puede activar las opciones, y si lo pierde después la app
  abre: los datos no tienen otra copia.
- `privateScreen()` (`shared/private-screen.shared.ts`), llamado en el constructor de `PersonScreen`
  y `ShareQrScreen`, las deja fuera de capturas, grabaciones y recientes mientras están abiertas.
  El resto de la app sí se puede capturar. `app.json` desactiva el backup de Android
  (`allowBackup: false`).

## Convenciones del código

- Componentes standalone con plantilla en línea, clases Tailwind y `host: { style: 'flex: 1' }`
  en pantallas y pilas. Sangría de 3 espacios en `src/app` (2 en los tests).
- Una pantalla es `<scroll-view>` con el contenido y, **después**, `<app-bar title="...">`; los
  botones de la barra van con el atributo `appBarRight`. Las pantallas empujadas usan
  `[largeTitle]="false" [tabBarHidden]="true"`.
- En Android se añade `<tab-safe-area-view [edges]="['bottom']" />` al final del scroll.
- Navegación con `NativeNavigation` (`push`, `replace`, `back`) y rutas absolutas. Los parámetros
  de ruta llegan como `input()`.
- Un icono nuevo de lucide se importa y se registra en `app.config.ts`; si no, no se dibuja.
- Confirmaciones: `Dialogs.confirm` en iOS; en Android el diálogo Material 3 de
  `shared/confirm-dialog.shared.ts` (`<confirm-dialog>`, que envuelve el `ui-alert` de
  `alert-dialog.shared.ts`).
- Vocabulario de la interfaz: Agregar (no Añadir), Borrar (no Eliminar), Escanear, Compartir.
- Una pantalla con cambios sin guardar rechaza el cierre con `[preventNativeDismiss]` en su host
  y pregunta en `(nativeDismissCancelled)`, como `PersonFormScreen`.
- Tema: siempre el par claro/oscuro (`text-black dark:text-neutral-50`,
  `text-ink-muted dark:text-neutral-300`, `text-brand dark:text-brand-light`). El carmesí de la
  marca es para foco, peligro y la pestaña actual, no para decorar.
- Accesibilidad en cada control: `accessibilityRole`, `accessibilityLabel`, y `accessibilityHint`
  si la acción no es obvia. El tipo de sangre se dibuja con `bloodTypeGlyph` y se anuncia con
  `spokenBloodType` (`person/components/person-list.ts`); los cambios de estado se anuncian con
  `Accessibility.announce`. Nada se comunica solo con color.
- Textos de interfaz y mensajes de error en español; código y comentarios en inglés. Los
  comentarios explican el porqué.
- Los errores se registran con `console.error('Clase.método', error)` y la pantalla enseña un
  mensaje en español.

## Tests

- `npm test` y `npm run typecheck` después de cada cambio. El typecheck imprime dos avisos de
  Tailwind (`.visible`, `.table`) que son esperados.
- Repositorios y pantallas que leen la base: `useMemoryDatabase()` al principio del archivo
  (SQLite real en memoria, con las migraciones) y `seedPersons([pablo, javiko])`.
- Stores: repositorio falso en memoria, pasado como provider.
- Pantallas: `render(Pantalla, { inputs, providers: [...appConfig.providers, ...] })`, con dobles
  para lo nativo (`NativeNavigation`, `Haptics.SOURCE`, `Dialogs`, `CAMERA_ACCESS`, y
  `fakePhone().providers` cuando el bloqueo importa). Se consulta
  por rol y nombre accesible, como lo haría un lector de pantalla.
- La cámara se simula emitiendo el evento nativo: `fabric.emit(camara, 'topBarcodeScanned', { data })`.
- Código nuevo llega con su test. Los nombres de test describen el comportamiento en inglés
  (`'keeps a type somebody has and says why'`).

## Git

Conventional Commits en inglés con el ámbito de la funcionalidad (`feat(transfer): ...`,
`test: ...`, `chore(deps): ...`), un commit por unidad de cambio.
