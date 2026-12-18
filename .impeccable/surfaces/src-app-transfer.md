---
version: 1
slug: "src-app-transfer"
primary_target: "src/app/transfer"
related_targets: []
---

# Copiar personas entre teléfonos (QR)

Scope: `src/app/transfer/` (compartir, escanear, revisar) y sus entradas en Ficha, Personas y Ajustes. Mode: Operate. Extensión del mundo establecido en DESIGN.md; sin identidad nueva.

Audience and job: un familiar junto a otro, dos teléfonos, sin internet. Uno muestra, el otro lee, y nada se guarda sin revisar. Decisiones del usuario: en masa desde Ajustes con todas marcadas; al leer el último código se pasa sola a la revisión; duplicado por cédula se omite salvo que se active "Actualizar".

## Direction contract

THESIS: El QR es la tarjeta de cartera puesta sobre la mesa: un único objeto grande y quieto por pantalla. Se rechaza el asistente de varios pasos con barra de progreso y la hoja modal de "compartir" con opciones.

OWN-WORLD: Gris de sala, tarjetas de papel de 12 pt, encabezados de grupo en mayúsculas, bloque de sangre rojo suave. El QR va siempre sobre papel blanco, también en oscuro. Carmesí solo en "Añadir" y "Mostrar código"; el paginador es gris de control.

STORY: Quien comparte entiende qué datos salen y a quién se los enseña. Quien recibe ve cuántos códigos faltan, qué personas llegan y cuáles ya tiene, y decide.

FIRST VIEWPORT: Compartir: tarjeta blanca con el QR a todo el ancho de la columna, debajo "Código 1 de 3" con anterior y siguiente, y los nombres que lleva. Escanear: cámara a pantalla completa, marco cuadrado centrado, panel inferior de papel con el estado y una pastilla numerada por código. Revisar: grupos "Nuevas" y "Ya las tienes", botón "Añadir" fijo abajo.

FORM: extensión de superficie establecida, sin ronda de conceptos. seed: none (pinned) "sobre DESIGN.md".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
