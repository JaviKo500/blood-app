# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

One person keeping a personal record of their own and their family's blood types and ID details. They open the app either to add or update someone, or, more critically, in a hurry when a relative needs care and someone asks for a blood type or cédula number.

## Product Purpose

Tipo+ holds the blood type and identity details of the people close to the user, so that information is on hand, correct, and readable in a stressful moment. Success means finding a person and reading their blood type and cédula within seconds, without searching through papers or messages.

## Positioning

A private family record, not a donor network or a medical system: it lives on the user's phone, needs no account, and sends nothing anywhere. The only way a record leaves is a QR code the user chooses to show to another phone with the app.

## Operating Context

- Used on the user's own phone, often one-handed, sometimes under stress (an emergency, a hospital desk, a form to fill in).
- The data is typed in by the user, or copied from a relative's phone by scanning the QR codes that phone shows. There is no other import or external source.
- Region: Ecuador. "DNI" means the 10-digit Ecuadorian cédula.

## Capabilities and Constraints

- Each person record: name, last name, cédula (DNI, unique per person), blood type, optional email and phone (`src/app/person/model/person.model.ts`).
- Blood types: the eight standard ones (A+, A-, B+, B-, AB+, AB-, O+, O-), which cannot be deleted, plus custom types the user adds in Ajustes (up to 6 characters, stored in upper case). A custom type cannot be deleted while a person has it.
- Flows: list of people (home tab), add person, view person, edit person, delete person, share a person by QR, scan codes from another phone, settings (theme: light, dark, system; custom blood types; share and receive people; delete all data).
- Copying between phones (`src/app/transfer/`): one phone shows QR codes, the other reads them with the camera, offline. One person from their Ficha; several from Ajustes › Compartir personas, split into numbered codes read in any order. Nothing is saved before a review screen; a cédula the phone already has is left as it is unless the user turns on "Actualizar" for it.
- Privacy (`src/app/lock/`): two choices in Ajustes, both off by default. "Bloquear al abrir" asks for the fingerprint, face or phone code when the app opens and after a minute in the background; "Proteger compartir y borrar" asks before a QR code is shown or anything is deleted. Reading a blood type stays one tap away unless the user chooses the lock. The Ficha and the QR codes of people are kept out of screenshots, screen recordings and the recent apps thumbnail; the data is kept out of Android's backup.
- Data stays on the device. No account, no backend, no sync. "Borrar todos los datos" removes every person and every custom blood type.
- Persistence: SQLite on the device (`blood.db`, schema and migrations in `src/app/core/data/app.database.ts`). The theme choice is kept in async storage.
- Stack: Angular 22 on Angular Native (React Native Fabric) inside Expo; `expo-sqlite` for data, `expo-camera` to read codes; Tailwind v4 via `@ng-native/tailwind`; native stacks and tabs via `@ng-native/router`. iOS and Android only, no web build. iPad is enabled (`supportsTablet`).
- Copy language: Spanish (Ecuador). No other locale planned.
- Open: whether records gain more medical fields (allergies, conditions, emergency contacts); whether data can be backed up beyond copying it to another phone by QR.

## Brand Commitments

- Name: Tipo+ (the display name in `app.json`). The Android package is `com.javiko.tipomas`. The slug `blood-app` and the iOS bundle identifier `com.anonymous.bloodapp` are still the template's, and `DESIGN.md` still says "Blood App".
- Voice: plain Spanish, short labels ("Apariencia", "Datos y privacidad", "Borrar todos los datos").
- Brand color: crimson `#D70032`, used by the app icon, the splash screen and the `brand` token in `src/styles.css`. `DESIGN.md` records the visual system in use. `docs/design-system-tailwind.md` describes an earlier proposal derived from a third-party reference image; treat it as a draft, not a commitment.

## Evidence on Hand

- No real user data, testimonials, or metrics exist. The app ships with no sample people; the ones in `src/app/testing/database.ts` are test fixtures.
- App icon (a blood drop) and splash screen in `assets/` are the app's own; their sources are in `assets/svg/`.

## Product Principles

1. **Readable under stress.** Blood type and cédula must be findable and legible at a glance; everything else is secondary.
2. **Private by default.** Nothing leaves the device unless the user shows a QR code, and the screen that shows it says what the code carries. The UI never implies an account, cloud, or sharing that does not exist.
3. **Correct over clever.** Entering and editing data must make mistakes hard (a wrong blood type is worse than a missing one), and destructive actions must be deliberate.
4. **Native on each platform.** Follow iOS and Android conventions rather than one custom look.

## Accessibility & Inclusion

- Support Dynamic Type / font scaling and screen readers (VoiceOver, TalkBack); blood type must be announced, not conveyed by color alone.
- Light and dark themes, following the system by default.
