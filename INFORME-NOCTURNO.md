# Informe nocturno — 2026-12-15 → 2026-12-16

Rama: `mejoras/nocturna` (desde `origin/mejoras/combinada`, sin upstream: no se puede empujar por accidente).
Carpeta: `../finanzas-nocturna`.

## Preparación

- **Tu carpeta original `Finanzas-Maestras/.git` está vacía**: git no la reconoce como repositorio
  (no tiene ramas, remoto ni historial). No pude crear un `git worktree` desde ahí. En su lugar
  **cloné** `github.com/Ruicki/Finanzas-Maestras` en `../finanzas-nocturna` y creé la rama desde
  `origin/mejoras/combinada`. Tu carpeta original no se tocó. → ver "Decisiones" al final.
- `npm install` OK. Leídos `AGENTS.md` y `.specs/` (backlog vacío; pendientes en `tasks.md`
  10.1, 10.2, 14.2, 29.2, 29.3, 30.4 y el tablero `panorama/board.md` PANO-01…07).
- Docker 29.10.1 disponible → contenedor desechable `fm-nocturna-pg` (postgres:16-alpine,
  solo `127.0.0.1:55432`). `.env` nuevo en el clon con ambas URLs a `localhost` y secretos
  inventados (no se copió ni leyó tu `.env`).
- `npx prisma migrate deploy` (8 migraciones) + perfil ficticio `demo@finanzas.local`
  creado con `scripts/_tmp-demo-seed.ts` (ignorado por git).
- `next dev` en `127.0.0.1:3123` (solo local). Capturas con Playwright + tu Chrome,
  script fuera del repo. `capturas/` excluido en `.git/info/exclude`.
- Línea base: **209 pruebas OK**, typecheck limpio, lint 0 errores / 1 aviso previo (`<img>` en LandingPage).

## Registro de cambios (un commit por fila)

| # | Hora | Cambio | Verificación |
|---|------|--------|--------------|
| 1 | 22:56 | Estilos comunes: `components/ui/styles.ts` (tarjeta, botones ≥44 px, campo 48 px, títulos, skeleton) y `app/ui.css` (foco visible con el acento del tema, sin resaltado de toque, cifras tabulares, respeto a *reduce motion*). Sin colores nuevos; `globals.css` y `color-themes.ts` intactos. | 209 tests OK · typecheck OK · lint 0 errores |
| 2 | 22:58 | Encabezado del dashboard: en 360 px pasa de 3 filas sueltas a título + selector de mes a lo ancho + una fila de 5 botones de 44 px con `aria-label` (antes sin nombre accesible) y `aria-pressed` en modo privado. Relleno de página reducido en móvil. Selector de mes y botón de tema con áreas de toque de 44 px y etiquetas en español. | 209 OK · typecheck OK · lint 0 errores · captura |
| 3 | 23:04 | **Bug: el tema de color guardado en la cuenta se perdía.** `ColorThemeProvider` tenía un efecto que, al montar, escribía el tema por defecto (`marino`) encima del que `app/page.tsx` aplica desde la cuenta. En desarrollo el tema de la cuenta se perdía del todo; en producción parpadeaba a Marino. Se quitó ese efecto (`setColorTheme` ya escribe el atributo). Verificado trazando cada escritura de `data-color-theme` en Chrome. | 209 OK · typecheck OK · lint 0 errores |
| 4 | 23:06 | Dashboard: indicadores en rejilla 2×2 en móvil con componente `KpiCard` (solo presentación, mismas cifras y fórmulas); los 4 caben sobre el pliegue a 360 px (antes ~700 px de tarjetas). **Navegación inferior fija en móvil** (6 pestañas de 56 px, `aria-current`), píldora fija arriba en escritorio; iconos distintos para Gastos y Panorama (antes ambos usaban la misma flecha). Toasts y banner de suplantación elevados sobre la barra. Quitado el doble relleno del `<main>`. | 209 OK · typecheck OK · lint 0 errores · capturas Bosque claro / Burdeos oscuro |
| 5 | 23:08 | **Cuentas**: tarjetas compactas (~130 px en vez de ~230 px en móvil), icono + tipo + nombre en una fila. La tarjeta abre movimientos con un botón real (antes `div` con `onClick`, inaccesible con teclado). Menú con icono de 3 puntos (antes una burbuja de chat), 44 px, `aria-expanded`, cierra con Escape y ya no se recorta. Encabezado: "Total disponible" → **"Total en cuentas"** (incluye ahorros; el KPI "Dinero disponible" no, y ambos se llamaban igual con cifras distintas). Estado vacío con `EmptyState` común. Montos de totales con `formatMoney`. | 209 OK · typecheck OK · lint 0 errores · capturas Cuarzo claro / Salvia oscuro |
| 6 | 23:10 | **Préstamos (bancario y personal)**: el botón que **eliminaba** el préstamo mostraba una burbuja de chat sin texto (parecía "más opciones"); ahora es una papelera con `aria-label` (la confirmación previa ya existía). Acciones en 2 filas: "Pagar" a todo lo ancho y Editar / Historial / Simular / Eliminar de 44 px con nombre accesible; "Ahorro" pasa a "Simular" con `aria-pressed`. Relleno y radios unificados. Nuevo estilo común `btnOutline`. | 209 OK · typecheck OK · lint 0 errores · captura Ultravioleta claro |
| 7 | 23:14 | **Bug: barra de uso y etiqueta de salud de las tarjetas de crédito salían sin color.** Las clases se fabricaban con `.replace()` (`bg-yellow-400`, `bg-green-100`…) y Tailwind no las genera. Ahora un mapa estático con emerald/amber/red. Uso ≤30 % pasa de "Atención" a "Bien". Barra con `role=progressbar` y sin parpadeo infinito. Tarjeta visual más panorámica en móvil (corrige desborde de 8 px por `w-full`+`m-1`), "Disp:" → "Disponible", botones de 44 px con nombre accesible. | 209 OK · typecheck OK · lint 0 errores · captura Burdeos claro |
| 8 | 23:14 | **Deudas**: cabecera "Tu libertad financiera" compacta con la fecha y la deuda total separadas; "Nueva tarjeta / Nuevo préstamo" pasan de dos tarjetas enormes a dos botones lado a lado. Título "Tarjetas de crédito" tenía `opacity-50` (parecía deshabilitado, contraste bajo) → normal. Préstamos pagados: "Historial" y la papelera de 14 px pasan a 44 px. | 209 OK · typecheck OK · lint 0 errores · captura Marino oscuro |
| 9 | 23:16 | **Bug: iconos de categoría sin fondo / pastel claro en modo oscuro** (Gastos, Análisis, Presupuestos, Suscripciones, Categorías: 7 sitios). Fabricaban `bg-X-100` con `.replace()` (Tailwind no lo genera) y usaban `dark:bg-opacity-10` (no existe en Tailwind v4). Nuevo `lib/category-colors.ts` con clases literales para las 12 opciones del selector + prueba `__tests__/category-colors.test.ts` (3 casos). | **212** tests OK · typecheck OK · lint 0 errores · captura Bosque oscuro |
| 10 | 23:20 | **Gastos**: encabezado con botones en 2 columnas y primario del tema (antes negro/blanco fijo); sub-pestañas Gastos/Suscripciones con texto en móvil y `role=tab`/`aria-selected`; las dos tarjetas de resumen (y un emoji de 128 px) pasan a una sola tarjeta "Total este mes · N movimientos"; barra de búsqueda con superficie del tema (antes blanco/negro puros) y filtros que ya no se cortan en 360 px, con `aria-label`; botones Confirmar/Editar/Eliminar de 44 px con nombre accesible y visibles también al navegar con teclado en escritorio; estado vacío común que distingue "sin gastos" de "ningún resultado con estos filtros". Corregido un `<div>` dentro de `<p>` que introduje (error de hidratación) y el mismo patrón en `KpiCard`. | 212 OK · typecheck OK · lint 0 errores · consola sin errores en Cuentas/Gastos/Deudas/Ingresos/Metas · captura Salvia oscuro |
| 11 | 23:21 | **Bug: error de hidratación en Panorama** (previo). En la tarjeta Fondo de Emergencia, un `<p>` contenía el icono animado (que renderiza `<div>`); React regeneraba todo el árbol en el cliente. Cambiado a `<div>`. Consola de Panorama ya sin errores (quedan 2 avisos de Recharts por gráfico en contenedor oculto). | 212 OK · typecheck OK · lint 0 errores |
