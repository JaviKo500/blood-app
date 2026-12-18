# Publicar el APK de Android

Tipo+ no está en Google Play. Se reparte como un archivo APK que cada persona descarga e instala
a mano. Esta guía cubre cómo generar ese archivo, dónde colgarlo y qué decirle a quien lo instala.

## Resumen

```sh
# 1. Subir la versión en app.json (version y android.versionCode)
# 2. Comprobar y compilar
npm test && npm run typecheck
npm run apk
# 3. Probar dist/tipo-mas-<versión>-<versionCode>.apk en un teléfono
# 4. Publicarlo (GitHub Releases o enlace directo)
```

## Requisitos (una sola vez)

- Android SDK instalado (Android Studio) y un JDK. Son los mismos que usa `npm run android`. El
  script busca el SDK en `ANDROID_HOME` y, si no está definida, en la carpeta por defecto de
  Android Studio.
- La carpeta `signing/` en la raíz del proyecto, con el keystore y sus contraseñas. No está en
  git; ver [Keystore](#keystore).

## Keystore

Android solo deja instalar una versión nueva encima de la anterior si las dos están firmadas con
la misma clave. Esa clave vive en `signing/`:

| Archivo | Qué es |
| --- | --- |
| `signing/tipomas-release.jks` | El keystore, con la clave `tipomas` |
| `signing/release-signing.properties` | La contraseña y el alias que lee Gradle |

**Haz una copia de seguridad de la carpeta `signing/` fuera de este equipo** (gestor de
contraseñas, disco cifrado). Si se pierde, no hay forma de recuperarla: la siguiente versión
tendría otra firma, cada persona tendría que desinstalar la app para instalarla y al desinstalar
se borran sus datos. Por la misma razón, la carpeta no se sube a git ni se comparte.

`npm run apk` se niega a compilar si falta `signing/release-signing.properties`, para no repartir
por error un APK firmado con la clave de depuración.

### Restaurar o crear el keystore

En un equipo nuevo, copia la carpeta `signing/` desde tu copia de seguridad. Solo si la app no se
ha repartido nunca tiene sentido crear una clave nueva:

```sh
mkdir -p signing && cd signing
keytool -genkeypair -storetype PKCS12 -keystore tipomas-release.jks -alias tipomas \
  -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Tipo\+, O=Tipo\+, C=EC'
```

Y `signing/release-signing.properties` con la contraseña que pediste a `keytool`:

```properties
storeFile=tipomas-release.jks
storePassword=...
keyAlias=tipomas
keyPassword=...
```

### Cómo llega la firma al build

`android/` no está en git: la genera `expo prebuild`. Por eso la firma no se configura ahí, sino
en el plugin `plugins/with-release-signing.js` (registrado en `app.json`), que en cada prebuild
añade a `android/app/build.gradle` una configuración `release` que lee `signing/`.

## Subir la versión

En `app.json`, antes de cada APK que vaya a salir del equipo:

- `expo.version`: la versión que ve la gente en Ajustes (`1.0.0` → `1.1.0`).
- `expo.android.versionCode`: un entero que **siempre sube** (`1` → `2`). Android rechaza
  instalar un APK con un `versionCode` menor que el instalado.

No cambies `expo.android.package` (`com.javiko.tipomas`): con otro nombre de paquete Android la
trata como una app distinta, sin los datos de la anterior.

## Compilar

```sh
npm run apk
```

El script (`scripts/build-apk.js`):

1. Comprueba que el keystore existe.
2. Ejecuta `expo prebuild --platform android`, que pone `android/` al día con `app.json`.
3. Ejecuta `./gradlew assembleRelease` solo para las arquitecturas de teléfonos reales
   (`armeabi-v7a`, `arm64-v8a`), sin las del emulador, para que la descarga pese menos.
4. Copia el resultado a `dist/tipo-mas-<versión>-<versionCode>.apk` (`dist/` no está en git).

El primer build tarda varios minutos; los siguientes, mucho menos.

### Comprobar la firma

```sh
$HOME/Library/Android/sdk/build-tools/<versión>/apksigner verify --print-certs dist/tipo-mas-*.apk
```

El `SHA-256` del certificado debe coincidir con el de
`keytool -list -keystore signing/tipomas-release.jks`. Si en el certificado aparece
`CN=Android Debug`, el APK está firmado con la clave de depuración y no se debe repartir.

### Probar antes de repartir

Con un teléfono conectado por USB (o un emulador arm64):

```sh
adb install -r dist/tipo-mas-<versión>-<versionCode>.apk
```

`-r` instala encima de la versión anterior y conserva los datos, que es justo lo que le pasará a
quien actualice. Comprueba que las personas guardadas siguen ahí y que la cámara lee un QR.

## Publicar

### GitHub Releases (recomendado)

Un enlace fijo por versión, con historial.

```sh
git tag v1.1.0 && git push origin v1.1.0
gh release create v1.1.0 dist/tipo-mas-1.1.0-2.apk --title "Tipo+ 1.1.0" --notes "Qué cambia en esta versión"
```

También se puede hacer desde la web: *Releases → Draft a new release*, elegir el tag y arrastrar
el APK.

El enlace a la última versión es `https://github.com/<usuario>/blood-app/releases/latest`. Si el
repositorio es privado, solo podrá descargar quien tenga acceso a él; en ese caso usa un
repositorio público que contenga únicamente los releases, o un enlace directo.

Ese mismo enlace es el que la app muestra como código QR y envía desde *Ajustes → Compartir la app*
(`DOWNLOAD_URL` en `src/app/shared/download.shared.ts`). Si el repositorio cambia de nombre o los
APK pasan a colgarse en otro sitio, hay que cambiarlo ahí y publicar una versión nueva.

### Enlace directo

Para pocas personas basta con enviar el archivo por Google Drive, WhatsApp o Telegram. Guarda de
todos modos cada APK repartido (o crea el tag en git) para saber qué versión tiene cada quien.

## Instrucciones para quien instala

1. Abrir el enlace en el teléfono Android y descargar el archivo `.apk`.
2. Tocar el archivo descargado. Android avisará de que la app viene de una fuente desconocida:
   elegir **Ajustes** y permitir instalar desde esa app (Chrome, Archivos, WhatsApp...).
3. Si Play Protect muestra un aviso, elegir **Instalar de todas formas**. Es normal en apps que no
   están en la tienda.
4. Para actualizar se hace lo mismo con el APK nuevo: se instala encima y los datos se conservan.

Desinstalar la app borra todos los datos guardados en ese teléfono. Antes de hacerlo, se pueden
copiar a otro teléfono desde *Ajustes → Copiar a otro teléfono*.

## Problemas frecuentes

| Síntoma | Causa y solución |
| --- | --- |
| "App no instalada" al actualizar | El APK tiene otra firma o un `versionCode` menor que el instalado. Comprueba la firma y sube `versionCode`. |
| `Falta signing/release-signing.properties` | Restaura la carpeta `signing/` desde la copia de seguridad. |
| `with-release-signing: android/app/build.gradle no longer has the expected shape` | Una versión nueva de Expo cambió la plantilla de Gradle; hay que ajustar el plugin. |
| El build falla tras cambiar plugins o dependencias nativas | Regenera desde cero: `npx expo prebuild --platform android --clean` y vuelve a `npm run apk`. |
