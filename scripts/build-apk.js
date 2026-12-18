// npm run apk: builds the signed release APK people install by hand, into dist/.
// docs/publicar-android.md explains the whole release, keystore included.
const { execFileSync } = require('node:child_process');
const { copyFileSync, existsSync, mkdirSync, readFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { join } = require('node:path');

const root = join(__dirname, '..');
const signing = join(root, 'signing', 'release-signing.properties');
const { version, android } = require(join(root, 'app.json')).expo;

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

// Gradle finds the SDK through ANDROID_HOME or android/local.properties, and a clean prebuild
// deletes the second. Android Studio's default folder covers a machine that sets neither.
function androidHome() {
  const fallback =
    process.platform === 'darwin' ? join(homedir(), 'Library', 'Android', 'sdk') : join(homedir(), 'Android', 'Sdk');
  return process.env.ANDROID_HOME ?? (existsSync(fallback) ? fallback : undefined);
}

function run(command, args, cwd) {
  const env = { ...process.env, CI: '1' };
  const sdk = androidHome();
  if (sdk) env.ANDROID_HOME = sdk;
  try {
    execFileSync(command, args, { cwd, stdio: 'inherit', env });
  } catch {
    // The command already printed its own error; a Node stack trace under it only hides it.
    fail(`Falló: ${command} ${args.join(' ')}`);
  }
}

// An APK signed with the debug key could never be updated by one signed with the real key:
// people would have to uninstall, and that deletes their data.
if (!existsSync(signing)) {
  fail('Falta signing/release-signing.properties. Mira "Keystore" en docs/publicar-android.md.');
}
const storeFile = /^storeFile=(.+)$/m.exec(readFileSync(signing, 'utf8'))?.[1].trim();
if (!storeFile || !existsSync(join(root, 'signing', storeFile))) {
  fail(`No encuentro el keystore signing/${storeFile ?? '(storeFile sin definir)'}.`);
}

// Regenerates android/ from app.json, so the package, the version and the plugins are current.
run('npx', ['expo', 'prebuild', '--platform', 'android'], root);

// Phones only: the emulator ABIs (x86, x86_64) would nearly double the size of the download.
run('./gradlew', ['assembleRelease', '-PreactNativeArchitectures=armeabi-v7a,arm64-v8a'], join(root, 'android'));

const built = join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const output = join(root, 'dist', `tipo-mas-${version}-${android.versionCode}.apk`);
mkdirSync(join(root, 'dist'), { recursive: true });
copyFileSync(built, output);
console.log(`\nAPK listo: ${output}`);
