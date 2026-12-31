# Bonao de verdad — plan

> Se ejecuta en esta misma sesión, tarea por tarea.

**Goal:** que los lugares y las calles se reconozcan como Bonao sin perder fluidez.
**Architecture:** `tools/edificios.py` (Blender) genera `carros/models/bonao.bin` con color y sombra ambiental por vértice.
`cityLayout` coloca edificios reales de OSM y rellena huecos. Las casas se funden en una malla por zona con un solo atlas dibujado.
**Tech Stack:** three.js (en el repo), Blender 5.0.1 (`bpy`, Python 3.11), node:test, Playwright.
**Spec:** `docs/superpowers/specs/2026-12-30-bonao-real-design.md`

## Global Constraints
Los de "Límites" del diseño. Además: llamadas de dibujo ≤ 260 y triángulos ≤ 250.000 en cualquier punto de la vuelta.

## Review Focus
1. Un edificio invade la pista o el atajo → prueba por rectángulo real, no por círculo.
2. No llega `bonao.bin` → mensaje claro, no pantalla colgada.
3. Sin conexión tras actualizar → `sw.js` lista todos los archivos nuevos (prueba que lo compara con la carpeta).
4. Modo ligero → sigue apagando cosas.
5. Un lugar tapa la cámara o la pista → prueba de contorno de cada lugar.

## Tareas
- [x] **1. Datos** — `tools/bonao.py` exporta `BONAO_BUILDINGS: [x, z, ancho, fondo, giro][]` (rectángulo mínimo) y los lugares con `rot`. Prueba: más de 100 a menos de 80 m de la pista.
- [x] **2. Lugares** — `tools/edificios.py` → `bonao.bin`; `parseModel` lee `scale` y `color`. Prueba: están todos los lugares, con sus colores y ≤ 60.000 triángulos en total.
- [x] **3. Colocación** — `cityLayout(track, streets, places, buildings) -> {houses, palms, trees}`. Pruebas: nada en la pista, sin solapes con lugares, > 250 edificios.
- [x] **4. Dibujo** — `js/facades.js` (`buildHouses`), `js/scenery.js` (`buildSky`, `mountains`, `shadows`, `cables`, `streetMesh`), `js/landmarks.js` (`loadBonao`, `buildLandmark`).
- [x] **5. Cierre** — `sw.js` v3, presupuesto de dibujo en `budget.mjs`, capturas de cada lugar, todas las pruebas.
