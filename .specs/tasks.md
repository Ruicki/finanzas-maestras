# Seguimiento Maestro de Tareas — Finanzas Maestras

> Estado verificado contra el código, no de memoria: cada casilla marcada se
> comprobó buscando el archivo o la función concreta en el repositorio.

## Fase 1: Seguridad Crítica e Infraestructura

- [x] 1.1 Crear `lib/env.ts` con `getJwtSecretKey()` y validación Fail-Fast.
- [x] 1.2 Actualizar `lib/auth-utils.ts` removiendo `'secret-key-change-me-in-prod'`.
- [x] 1.3 Middleware en la raíz con protección RBAC para `/admin`.
      → **Hecho, y la premisa original era errónea.** La tarea pedía renombrar
      `proxy.ts` a `middleware.ts` por ser "el nombre que espera Next.js". Es al
      revés: Next.js 16 deprecó `middleware` en favor de `proxy`
      (`next/dist/build/index.js`: *"The `middleware` file convention is
      deprecated. Please use `proxy` instead"*, con codemod
      `middleware-to-proxy`), y tener los dos archivos a la vez es un error de
      compilación. `proxy.ts` es el nombre correcto y se queda.
      La parte real de la tarea —RBAC— ya está: `proxy.ts:44` redirige a `/`
      cualquier ruta `/admin` sin `payload.role === 'ADMIN'`.
- [x] 1.4 Proteger `getGlobalStats` en `app/actions/budget/profiles.ts` (requerir rol `ADMIN`).
- [x] 1.5 Mitigar IDOR en `app/actions/budget/expenses.ts` (`createExpense`, `updateExpense`).
- [x] 1.6 Mitigar IDOR en `app/actions/budget/credit-cards.ts` (`payCreditCard`).

## Fase 2: Lógica Financiera y Motor de Cálculo

- [x] 2.1 Corregir cálculo de `getBestPurchaseDay` en `lib/financial-engine.ts`.
- [x] 2.2 Corregir clasificación de `days === 0` en `getDaysToCutoff`.
- [x] 2.3 Implementar utilidades de redondeo financiero estricto a 2 decimales.

## Fase 3: Ciclo de Vida y Server Components

- [x] 3.1 Eliminar mutaciones de base de datos dentro del render de `app/page.tsx`.
      → El render ya no escribe. Antes llamaba a `ensureProfileIntegrity` y
      **volvía a pedir el perfil entero**: dos consultas completas y una posible
      escritura en cada carga, para reparar algo que solo le falta a los perfiles
      anteriores a 3.2. Ahora lo que queda es una comprobación sobre datos ya
      cargados (`necesitaSiembraInicial`), sin consulta; si de verdad falta algo,
      el dashboard pide la reparación una vez, ya montado.
      → `ensureProfileIntegrity` además se tragaba sus errores: podía no reparar
      nada y nadie se enteraba. Ahora los propaga y el usuario ve el fallo.
- [x] 3.2 Asegurar que el onboarding (cuenta 'Efectivo' y categorías) se ejecute en `register`.
      → Cuenta y categorías se siembran en el mismo `create` del perfil
      (`lib/perfil-nuevo.ts`), anidado, así que es una sola escritura atómica y
      no existe el perfil a medio montar. Aplicado a las tres vías de alta que
      hay —registro, alta por administrador y seed—; antes un perfil creado por
      un administrador llegaba vacío. `resetProfileData` vuelve a sembrar en su
      propia transacción, en vez de dejar el perfil sin categorías con las que
      registrar un gasto.

## Fase 4: Validación de Entradas con Zod

- [x] 4.1 Instalar dependencia `zod`.
- [x] 4.2 Crear esquemas de validación en `lib/validators/`.
- [x] 4.3 Integrar `safeParse` en las Server Actions.
- [x] 4.4 Aplicar política de complejidad de contraseñas en `register`.

## Fase 5: Base de Datos y Rendimiento

- [x] 5.1 Agregar índices `@@index` en claves foráneas (16 declarados).
- [x] 5.2 Migraciones restablecidas.
      → **Resuelto, y era la causa de una caída real en producción.** El esquema
      y la base viajaban por caminos separados: `prisma/migrations/` se borró en
      `e6a4865`, y el script `"release"` que prometía aplicarlas **Vercel no lo
      ejecuta nunca**, mientras `postinstall: prisma generate` sí corre. Así que
      el cliente siempre esperaba el esquema nuevo, existiera o no la columna.
      Al fusionar el PR #32 eso tumbó la aplicación entera.
      → Ahora: baseline `0_init` del esquema completo, migración
      `20260914120000_add_color_theme`, y `scripts/migrate-deploy.mjs` enganchado
      al `build`, que es lo que Vercel sí ejecuta. Si una migración falla, falla
      el despliegue: es preferible no desplegar a desplegar código que la base no
      soporta.
      → **La adopción es automática.** `prisma migrate deploy` se niega con
      `P3005` sobre una base que tiene tablas pero no historial —justo el estado
      de esta—, así que el script detecta ese código, marca la baseline como
      aplicada y reintenta. Verificado contra un Postgres real en los tres casos:
      base vacía, base con historial, y base con tablas sin historial.
      → Retirado el script `release`, que prometía lo que no hacía.
      → **Efecto en local:** `npm run build` ahora necesita base de datos. Para
      construir sin ella, `npx next build` directamente.

## Fase 6: Refactorización y Principio SRP en UI

- [x] 6.1 Modularizar `DebtsTab.tsx`. 779 → 474 líneas. Fuera:
      `DebtFreedomHeader`, `DebtWizard`, `LoanPaymentModal` y, en `lib/debts.ts`,
      las cuentas (fecha de libertad, deuda total, cuenta preferida para pagar)
      con 13 pruebas.
- [x] 6.2 Modularizar `BudgetsTab.tsx`. 466 → 186 líneas. Fuera:
      `SubscriptionsPanel` y `lib/budgets.ts`.
      → Lo que justificaba el cambio: la regla del arrastre del mes anterior
      estaba escrita **dos veces**, una para el resumen y otra dentro del bucle
      de las tarjetas. Dos copias de la misma regla es como el total acaba sin
      cuadrar con lo que tiene debajo. Ahora hay una, con 18 pruebas.
- [x] 6.3 Desacoplar modales restantes en `GoalsTab.tsx`. 717 → 274 líneas.
      Fuera: `GoalCard`, `GoalFormModal`, `GoalHistoryModal`,
      `GoalReclaimModal` y el catálogo de categorías.
      → Verificado en navegador real contra `/preview-temas`, que renderiza el
      dashboard con datos falsos: las 7 pestañas pintan, el asistente de
      préstamo cambia entre Banco y Amigo, el formulario de meta abre y el panel
      de suscripciones muestra bien el equivalente mensual de una anual. Cero
      errores de consola.

## Fase 7: Testing y Rate Limiting Distribuido

- [x] 7.1 Configurar rate limiting persistente por IP (`lib/rate-limit.ts`).
- [x] 7.2 Crear suite de pruebas para el motor financiero (4 suites, 74 casos).

## Fase 8: Integridad del dinero y presentación

> Añadida tras una revisión motivada por un reporte de "un monto que se pierde".

- [x] 8.1 Usar el guard `decrementCreditCardBalance` también al borrar y editar
      gastos. Antes descontaban en crudo y el saldo de la tarjeta podía quedar
      en negativo si el cargo ya estaba pagado.
- [x] 8.2 Bloquear el borrado de una cuenta que tenga gastos ya pagados, en vez
      de dejarlos huérfanos sin cuenta a la que devolver el dinero.
- [x] 8.3 Mostrar `destAmount` en las transferencias entrantes con tipo de cambio.
- [x] 8.4 Apuntar las 47 llamadas a `revalidatePath` a `/`, la ruta real del
      dashboard, en vez de a `/budget`, que no existe.
- [x] 8.5 Corregir el desbordamiento de elementos en pantallas estrechas y pasar
      las 21 alturas de viewport de `vh` a `dvh`.

## Fase 9: Primer uso

- [x] 9.1 Arreglar el recorte de la ventana de bienvenida en móvil (tope de alto,
      cuerpo desplazable y botones fijos abajo).
- [x] 9.2 Que los botones de la bienvenida abran el asistente de destino, en vez
      de dejar al usuario en una pestaña vacía.
- [x] 9.3 Que el texto de la bienvenida no afirme lo que no puede garantizar.
- [x] 9.4 Reiniciar `onboardingSeenAt` al resetear el perfil.
- [x] 9.5 Crear `prisma/seed.ts` y `npm run seed:nuevo` para repetir el primer uso.
- [x] 9.6 Unificar las pantallas vacías de las 7 pestañas con `EmptyState`.
- [x] 9.7 Recorrido de bienvenida en 3 pasos, saltable, con "Ver la introducción
      otra vez" en Ajustes.
- [x] 9.8 Guardar el tema de color en el perfil en vez de en `localStorage`.
      → Desbloqueado a mano: la columna `Profile.colorTheme` se creó con un
      `ALTER TABLE` directo en Neon antes de desplegar el código, que es el
      orden obligatorio —al revés tumba la aplicación entera, porque toda
      lectura de perfil pediría un campo inexistente—. `localStorage` deja de
      ser la verdad y queda como caché por dispositivo para evitar el parpadeo
      antes de que el servidor pueda opinar.

## Fase 10: Huecos de producto detectados

> No son deuda técnica: son cosas que faltan para que la app se sostenga sola.
> Ordenadas por lo que más daño hace hoy.

- [ ] 10.1 **Multi-moneda a medias.** `Account.currency` y los tres campos de
      conversión de `Transfer` existen, pero no hay moneda de perfil ni conversión
      en los totales: el encabezado suma importes de monedas distintas como si
      fueran la misma.
      **Nota (noche del 16-12-2026):** hoy la moneda real de una cuenta es su
      `symbol` (solo las wallets lo piden: BTC, ETH, USDT…); `currency` queda
      siempre en "USD". Una wallet con 0.5 BTC suma $0.50 a: saldo disponible,
      activos totales y "billeteras" (`components/BudgetDashboard.tsx:223-230`),
      totales de Cuentas (`AccountsTab.tsx:160-161`) y patrimonio
      (`NetWorthCard.tsx:14`). Opciones, sin tocar el esquema: (a) excluir de
      los totales las cuentas con símbolo distinto de USD/USDT y mostrarlas
      aparte con su unidad; (b) pedir un tipo de cambio manual por cuenta
      (necesita un campo nuevo → migración). Recomendación: (a) ya, (b) si
      hace falta. **Pendiente de decisión del usuario.**
- [ ] 10.2 **Sin cascadas en la base de datos.** Solo 2 reglas `onDelete` en todo
      el esquema; los borrados se hacen a mano y ya han fallado por olvido.
      → **Desbloqueado** por 5.2: ya hay migraciones con las que cambiar el esquema.
- [x] 10.3 **Doble verdad en la categoría del gasto.** Resuelto sin migración:
      `category` deja de ser una segunda opinión y pasa a ser espejo de
      `categoryId`. El servidor lo deriva de la relación al crear y al editar
      (`app/actions/budget/expenses.ts`), y `updateCategory` lo arrastra al
      renombrar, en la misma transacción. Las lecturas van por
      `lib/expense-category.ts`, donde la relación manda y el texto es solo
      respaldo para los gastos que no la tienen.
      → De paso cerró dos fallos: `categoryId` llegaba del cliente **sin
      comprobar que la categoría fuera del perfil**, y `BudgetCard` emparejaba
      por relación *o* texto, así que un gasto con nombre viejo se contaba en
      dos presupuestos a la vez.
      → Retirar la columna sigue pendiente de 5.2 (migraciones). Está marcada
      como obsoleta en `prisma/schema.prisma`.
- [x] 10.4bis **Exportación incompleta.** El botón funcionaba, pero sacaba solo
      salarios, ingresos y gastos: quedaban fuera transferencias, metas,
      préstamos y saldos. Ahora son dos archivos, movimientos y situación
      actual, con los datos pedidos al servidor al pulsar
      (`app/actions/export.ts`) y BOM para que Excel no rompa los acentos.
- [x] 10.4 **Recuperación de contraseña con código de un solo uso.** El camino
      medio existía —`/claim` ya canjeaba un código por correo y contraseña
      nuevos—, pero faltaban las dos puntas: el botón de emitir código solo
      aparecía para perfiles **sin correo**, así que a quien ya tenía cuenta no
      se le podía emitir ninguno, y el login no explicaba qué pasaba después de
      "contacta al administrador".
      → Ahora el administrador emite el código para cualquier perfil, y la
      contraseña nueva la elige la persona: con el `resetPassword` que había, la
      contraseña la acababa sabiendo el administrador.
      → Los códigos caducan a las 48 h (`lib/access-code.ts`). Sin caducidad
      eran una llave permanente guardada en claro. La fecha va dentro del propio
      código en vez de en una columna, porque añadir columnas depende de 5.2;
      no se puede falsear, ya que el código se busca por igualdad exacta contra
      la fila. Los códigos antiguos, sin caducidad, se tratan como caducados.
      → El límite de intentos ya cubría este caso: `checkRateLimit` aplica un
      tope grueso por IP+acción precisamente para que no se evada rotando el
      correo.
- [x] 10.5 **Registro de errores en producción.** `lib/logger.ts` expone
      `reportError(error, contexto)`, único punto de reporte: JSON de una línea
      en producción —buscable por `accion` y `profileId` en los registros de
      Vercel— y formato con color en desarrollo. Migradas las 9 acciones de
      servidor; los `console.error` que quedan son de cliente, donde winston no
      debe cargarse.

## Fase 11: Que la app sepa explicar sus propios fallos

> Añadida tras una caída en producción que costó horas de diagnóstico, no porque
> el fallo fuera sutil, sino porque la app no decía nada: un 500 daba un número
> que solo se resuelve entrando en los registros de Vercel.

- [x] 11.1 `lib/db-errors.ts` traduce un error de Prisma a un mensaje que se
      puede leer: columna ausente (con su nombre), tabla ausente, sin conexión,
      credenciales, base inexistente, saturada, variable sin definir.
      → **Nunca devuelve el mensaje original:** puede llevar dentro la cadena de
      conexión con la contraseña. Hay pruebas que lo comprueban.
      → `esErrorDeBaseDeDatos()` distingue esto de un fallo de autorización, que
      debe seguir subiendo en vez de disfrazarse de problema de base de datos.
- [x] 11.2 `app/page.tsx` muestra ese diagnóstico en vez de la pantalla genérica,
      y reporta el error completo a los registros.
- [x] 11.3 Salida de emergencia. Con sesión válida, `proxy.ts` devuelve `/login`
      a `/`; si `/` está rota, el usuario queda encerrado sin poder cerrar
      sesión. `/login?salir=1` borra las cookies y deja pasar.
      → De paso, si falta `JWT_SECRET` el middleware ya no redirige `/login` a sí
      misma, que provocaba un bucle en vez de un mensaje.

## Fase 12: Gastos proyectados — bug reportado por el usuario

> "Si se proyecta [un gasto] después no hay forma de eliminarlo ni de
> volverlo un gasto." Investigado a fondo antes de tocar código: se
> descartaron cinco hipótesis (serialización, condiciones JSX de los botones,
> guard de doble clic, validación de `confirmExpense`, guard de
> `deleteExpense`) antes de confirmar la causa real.

- [x] 12.1 Causa raíz: `components/BudgetDashboard.tsx` filtraba `expensesList`
      por el mes visible antes de pasarlo a `ExpensesTab`. El wizard invita a
      poner fecha futura a una proyección ("Aún no ha pasado: no descuenta el
      saldo hasta que lo confirmes"), así que una proyección con fecha de otro
      mes quedaba fuera de la lista — su fila, y con ella los botones de
      confirmar y eliminar, nunca se renderizaban. No estaban rotos: no
      existían en el DOM.
      → El fix va junto con un bug relacionado que ya estaba señalado: el KPI
      "Gastos" del encabezado (línea 164-169 antes del cambio) no excluía
      `isProjected`, al revés que Presupuesto, Insights y la exportación. Si
      las proyecciones dejan de filtrarse por mes sin arreglar esto, el KPI
      empeora: pasaría a sumar proyecciones de cualquier mes.
      → Extraído a `lib/dashboard-expenses.ts` (`gastosVisiblesEnElMes`,
      `totalGastadoDelMes`) con 9 pruebas — una regresión aquí es exactamente
      cómo se llegó a este bug.
      → Verificado en navegador real contra `/preview-temas` con una
      proyección de prueba fechada en otro mes: apareció con su botón de
      confirmar, y el KPI del encabezado no la contó ($545 = solo los gastos
      reales de septiembre, con las dos proyecciones —una del mismo mes, una
      de otro— excluidas de las dos).

## Fase 13: Código muerto — 7 funciones sin ningún llamador

> Auditoría honesta pedida por el dueño del repo tras varias sesiones de
> trabajo seguidas: "revisa y dime qué apartados están inconclusos". Entre los
> hallazgos, un grupo de funciones huérfanas confirmadas por grep exhaustivo
> (cero importadores), sin relación entre sí salvo estar muertas.

- [x] 13.1 `app/actions/budget/budget-categories.ts` — archivo entero huérfano,
      borrado. Contenía un `updateCategoryLimit` duplicado (el real vive en
      `app/actions/categories.ts`) más `toggleCategoryRollover` y
      `updateCategoryRolloverBalance` — las dos acciones que habrían activado
      `Category.isRollover`, sin ningún control en la interfaz que las llamara.
      → Se consideró construir el toggle que les daba uso (el cálculo de
      arrastre ya funciona en `lib/budgets.ts` e `InsightsTab.tsx`), pero se
      decidió no hacerlo en esta pasada: el rollover sigue sin forma de
      activarse desde la UI. Queda documentado como pendiente si se retoma.
      → `app/actions/budget/index.ts` deja de reexportar ese archivo.
- [x] 13.2 `impersonate` en `app/actions/auth.ts` — envoltorio redundante de
      `startImpersonation`, que sigue siendo la función real. Borrado.
- [x] 13.3 `updateCreditCardBalance` y `recalculateCardBalance` en
      `app/actions/budget/credit-cards.ts` — sin llamadores. Borradas junto
      con el import de `toNum`, que solo ellas usaban.
- [x] 13.4 `getCategoryBudget` y `getProfileBudgets` en
      `app/actions/budget/budgets.ts` — sin llamadores. Borradas junto con el
      import de `toNum`. `setCategoryBudget` (la única función real de este
      archivo, usada por `components/budgets/BudgetCard.tsx`) queda intacta.
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (158/158) y
      `npx next build` limpios tras el borrado.

## Fase 14: Proyección de gastos recurrentes + estado del sistema de "suscripciones"

> El usuario recordó dos cosas más tras el PR #36. Investigadas a fondo con
> dos agentes en paralelo antes de tocar código.

- [x] 14.1 **Un gasto recurrente y una proyección se excluían solo en la
      interfaz**, no por una regla de negocio real: `ExpenseWizard.tsx`
      ocultaba un toggle cuando el otro estaba activo, pero ni `createExpense`
      ni `confirmExpense` lo impedían, y el cron (`processRecurringExpenses`,
      `app/actions/budget/expenses.ts:373-383`) excluye explícitamente
      `isProjected: true` de su consulta — un registro híbrido habría quedado
      congelado para siempre frente al motor de recurrencia.
      → Se le ofrecieron dos caminos al usuario: una vista de pronóstico sin
      tocar el modelo de datos, o permitir el registro híbrido de verdad
      (exige arreglar el cron y `confirmExpense`). Eligió la vista de
      pronóstico.
      → `lib/budgets.ts`: nueva función `montoPendienteEsteMes`, reutilizando
      `getSubscriptionStatus` de `lib/subscription-status.ts` — suma el monto
      de las suscripciones que aún no están `PAID` este ciclo. No crea ningún
      registro nuevo, no toca `isProjected` ni `isRecurring`, no toca el cron
      ni el wizard.
      → Nueva tarjeta "Proyección: Falta Este Mes" en
      `components/budgets/SubscriptionsPanel.tsx`, junto a Costo Mensual,
      Costo Anual y Próximo Cobro. Verificado en navegador real contra
      `/preview-temas`: Netflix pagada se excluye, Spotify vencida + Gimnasio
      pendiente + Seguro del auto vencido suman $286.99, exactamente lo que
      muestra la tarjeta ("3 suscripciones pendientes de cobrarse").
      → Pruebas nuevas en `__tests__/budgets.test.ts`.
- [ ] 14.2 **El sistema de "suscripciones" no es un modelo propio** — es solo
      la etiqueta que `BudgetsTab.tsx:47-49` le pone a cualquier `Expense` con
      `isRecurring: true`. `lib/subscription-status.ts` es una función pura de
      cálculo de estado (`PAID`/`PENDING`/`OVERDUE`), sin ninguna acción de
      servidor propia. "Cancelar" (`SubscriptionsPanel.tsx`) llama a
      `deleteExpense` — borra el registro completo, sin conservar historial.
      No existe pausar (`Goal.isPaused` sí existe en el esquema, `Expense` no
      tiene equivalente), ni detección de aumentos de precio (el monto es un
      valor fijo, sin historial).
      → El usuario pidió solo conocer el estado esta vez, no construir nada
      todavía. Queda pendiente para una pasada futura si se retoma: cancelar
      sin borrar (conservando historial), pausar, y detectar cambios de
      monto entre cobros.

## Fase 15: Corrector de saldo y tasa mensual/anual en préstamos

> El usuario mostró capturas comparando la tarjeta de un préstamo en la app
> con la app real de su banco (CMF): el saldo y la cuota no coincidían.
> Investigado a fondo antes de tocar código.

- [x] 15.1 **`currentBalance` se fija a `totalAmount` al crear un préstamo**
      (`components/dashboard/tabs/DebtsTab.tsx`, rama LOAN de `handleSave`) y
      **no existía ninguna forma de corregirlo después** — `payLoan` es la
      única vía que lo modifica, pero es un pago real e inmediato (descuenta
      cuenta de origen y registra un gasto si la hay), no sirve para "el saldo
      no coincide con lo que dice el banco".
      → Nueva función `adjustLoanBalance` en `app/actions/debts.ts`, mismo
      patrón que `adjustAccountBalance` (`app/actions/budget/accounts.ts`):
      transaccional, con `requireOwnership`, deja un registro en `AuditLog`
      (`LOAN_BALANCE_ADJUSTMENT` con saldo anterior/nuevo y la razón escrita
      por el usuario).
      → Panel de corrección en `components/debts/DebtWizard.tsx`, visible solo
      al editar un préstamo existente: campo de saldo real
      (`SmartMoneyInput`) + razón obligatoria, deja claro que no descuenta
      ninguna cuenta ni registra gasto.
- [x] 15.2 **El campo de tasa solo aceptaba tasa anual (APR)**, pero los
      bancos panameños (CMF) cotizan la tasa mensual — obligaba a hacer la
      conversión a mano y era la causa más probable de tasas mal cargadas.
      → Toggle Mensual/Anual en `DebtWizard.tsx` (sección Banco y Amigo),
      normaliza siempre a anual antes de tocar `loanForm.interestRate` — cero
      cambios en `lib/financial-engine.ts`, que sigue tratando la tasa
      guardada como anual en todos sus cálculos. Texto de ayuda con la
      equivalencia en vivo (ej. "≈ 0.79% mensual").
      → Verificado en navegador real contra `/preview-temas`: el toggle
      calcula bien la equivalencia, el panel de corrección se abre
      pre-cargado con el saldo actual, y la validación de razón obligatoria
      funciona.
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (171/171) y
      `npx next build` limpios.

## Fase 16: Suscripciones que desaparecían al cambiar de mes + limpieza de Análisis

> El usuario reportó, tras el cambio de mes, que el Fondo de Emergencia ya no
> se mantenía progresivo y que las suscripciones "no se mantienen... cuando
> son uno de los pilares de gastos". Investigado a fondo: ambos síntomas son
> el mismo bug. Se presentó el diagnóstico completo (6 puntos reportados) y
> se acordó con el usuario, vía preguntas explícitas, qué construir para los
> dos que requerían una decisión de diseño.

- [x] 16.1 **Una suscripción mensual solo era visible en su mes de
      creación** — `gastosVisiblesEnElMes` (`lib/dashboard-expenses.ts`)
      filtraba la plantilla recurrente (`isRecurring: true`) por mes, igual
      que un gasto normal. El cron `processRecurringExpenses` sí la sigue
      cobrando cada mes (crea una copia real ese día), pero antes de ese día
      no había ninguna fila que representara la suscripción: desaparecía de
      "Suscripciones" y de cualquier cálculo de gasto fijo, aunque en la base
      de datos siguiera activa y se fuera a cobrar igual.
      → `components/dashboard/tabs/BudgetsTab.tsx`: la lista de
      suscripciones ahora sale de `allExpenses` (todos los meses), no de
      `expenses` (solo el mes visible) — mismo dato que ya recibía el
      componente, sin tocar `gastosVisiblesEnElMes` ni arriesgar que la
      pestaña Gastos empiece a mostrar transacciones duplicadas.
- [x] 16.2 **El Fondo de Emergencia (y la regla 50/30/20) colapsaban como
      consecuencia directa de 16.1** — `FinancialRules.tsx` calculaba el
      "gasto fijo mensual" solo con lo ya registrado ese mes; con las
      suscripciones invisibles hasta su día de cobro, el número caía a casi
      $0 los primeros días de cada mes aunque la plata real no hubiera
      cambiado en nada.
      → Nuevo `lib/financial-rules.ts` (con pruebas en
      `__tests__/financial-rules.test.ts`): `gastoFijoYVariableDelMes` suma
      las suscripciones aún no cobradas este ciclo (`lastPaidAt` fuera del
      mes de negocio actual) sin duplicar las que el cron ya cobró, y
      prorratea las no mensuales (trimestral/semestral/anual) a su
      equivalente mensual. `FinancialRules.tsx` ahora delega en esta función
      en vez de recalcular inline.
- [x] 16.3 **Filtro por tipo de gasto (Fijo/Variable/Lujo/Ahorro) en
      Gastos** — pedido directo del usuario. Reutiliza `tipoDeGasto` de
      `lib/financial-rules.ts`, independiente del filtro por categoría (una
      categoría tiene un tipo, pero varias categorías pueden compartir tipo).
- [x] 16.4 **"Desglose de Presupuestos" en Análisis repetía exactamente lo
      que ya muestra Presupuesto → Categorías** (mismo spent/límite/restante
      por categoría). Reemplazado, con confirmación explícita del usuario,
      por algo que no existe en ningún otro lado: `lib/expense-insights.ts`
      (con pruebas) aporta `topGastosIndividuales` (los gastos más altos uno
      por uno, no agrupados por categoría) y `tendenciaDeGasto` (total real
      de los últimos 3 meses). Las tarjetas "Top 3 categorías" se mantienen
      sin cambios.
      → Tooltip en "Balance Neto" explicando el cálculo (ingresos del mes
      menos gastos reales del mes) — el usuario no sabía cómo se calculaba.
      → Verificado en navegador real contra `/preview-temas`: el filtro por
      tipo reduce correctamente de 11 a 4 movimientos al elegir "Fijo"; el
      nuevo Análisis muestra los gastos más altos y la tendencia de 3 meses
      sin errores de consola.

Fuera de alcance, decidido explícitamente con el usuario: no se construye una
pestaña aparte para "gastos fijos" — una vez arreglada la visibilidad de
suscripciones (16.1), "Suscripciones" ya cubre ese caso.

## Fase 17: Suscripciones de cobro automático vs pago manual + historial de pagos de deuda

> El usuario reportó, tras el merge de la Fase 16: Internet de casa (cobra el
> día 6) aparecía como "Pagado" sin que él lo hubiera pagado, y pidió poder
> marcar una suscripción como "no debitar sola, solo cuando yo doy Pagar".
> También reportó que no existe ningún historial de pagos de deudas.

- [x] 17.1 **Causa de "Internet dice Pagado sin serlo"**: el cron
      `processRecurringExpenses` cobra automáticamente CUALQUIER gasto
      recurrente con día de cobro, sin distinguir débito directo de pago
      manual — si el usuario paga Internet aparte (no es débito automático
      real), el cron igual lo cobraba solo y marcaba `lastPaidAt`, de ahí el
      "Pagado" falso.
      → El usuario propuso reutilizar `graceDays` como señal; se le ofreció
      la alternativa de un campo explícito nuevo (sin reinterpretar un campo
      existente, sin cambiar el comportamiento de ninguna suscripción vieja
      por sorpresa) y la eligió.
      → Migración `20261001000000_add_expense_auto_charge`: nueva columna
      `Expense.autoCharge` (default `true`, conserva el comportamiento
      previo de todo lo existente). Verificada en Postgres local en dos
      escenarios (BD nueva, BD con el historial completo de migraciones ya
      aplicado) antes de tocar la BD real — mismo protocolo que las
      migraciones anteriores de esta sesión.
      → `processRecurringExpenses` (`app/actions/budget/expenses.ts`) ahora
      exige `autoCharge: true` en su `where` — una suscripción con
      `autoCharge: false` nunca la toca el cron; el usuario la marca
      "Pagado" a mano desde Suscripciones, como ya podía hacer.
      → Toggle "Cobro automático" en `ExpenseWizard.tsx`, visible solo para
      gastos recurrentes. Insignia "Pago manual" en `SubscriptionsPanel.tsx`
      cuando está apagado.
      → Verificado en navegador real contra `/preview-temas`: la insignia
      aparece en la suscripción con `autoCharge: false`, y el wizard de
      edición abre con el interruptor correctamente apagado.
- [x] 17.2 **No existía historial de pagos de deuda** — `payLoan`
      (`app/actions/debts.ts`) solo registraba un gasto en la categoría
      "Deudas" si el pago tenía cuenta de origen; un pago sin cuenta (ej.
      efectivo pagado aparte) no dejaba ningún rastro, ni en Gastos ni en
      Análisis.
      → `payLoan` ahora registra SIEMPRE el pago en "Deudas"
      (`accountId: null` si no hay cuenta de origen) — mismo patrón ya
      usado cuando sí hay cuenta, solo que incondicional. Sigue sin afectar
      ningún total (la categoría "Deudas" ya se excluye en todos los
      cálculos de gasto, vía `esPagoDeDeuda`), y el gasto sobrevive aunque
      el préstamo se borre al llegar a saldo 0 (no hay relación en cascada
      entre `Loan` y `Expense`).
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (192/192),
      `npx prisma validate` y `npx next build` limpios.

Pendiente de confirmar con el usuario tras este deploy: si el Fondo de
Emergencia sigue sin verse progresivo, revisar si sus gastos fijos reales
(ej. Internet) están en una categoría cuyo tipo no sea "Fijo" — `tipoDeGasto`
(`lib/financial-rules.ts`) usa el tipo de la categoría cuando existe, por
encima de la adivinanza por palabra clave.

## Fase 18: Mover "Suscripciones" de Presupuesto a Gastos

> El usuario pidió, como función aislada (acordó explícitamente trabajar
> así de aquí en adelante, una función a la vez): "pasa la pestaña de
> suscripciones a gastos".

- [x] 18.1 **"Suscripciones" ahora es una subpestaña de Gastos**, no de
      Presupuesto — tiene más sentido ahí: una suscripción es, ante todo,
      un gasto (`Expense` con `isRecurring: true`), y el informe previo ya
      señaló lo estrecho del vínculo entre ambos.
      → `components/dashboard/tabs/ExpensesTab.tsx`: nuevas subpestañas
      "Gastos"/"Suscripciones" (mismo patrón de `BudgetsTab.tsx`),
      reutilizando el mismo `ExpenseWizard` ya montado en el archivo para
      crear/editar una suscripción — sin wizard nuevo.
      → `components/dashboard/tabs/BudgetsTab.tsx`: se quita la subpestaña
      y el render de `SubscriptionsPanel`, pero se **conserva** el cálculo
      de `subscriptions` (`allExpenses.filter(isRecurring)`) — sigue
      alimentando `recurringExpenses` en `<FinancialRules>` para el Fondo
      de Emergencia/regla 50/30/20, que no tiene nada que ver con dónde
      vive la pestaña.
      → `components/BudgetDashboard.tsx`: `ExpensesTab` ahora recibe
      `allExpenses` y `totalIncome`, que antes solo llegaban a `BudgetsTab`.
      → Verificado en navegador real contra `/preview-temas`: Gastos
      muestra "Gastos"/"Suscripciones" con las mismas 4 tarjetas, calendario
      y acciones de antes; Presupuesto solo muestra "Regla 50/30/20" y
      "Categorías", con "Gasto Fijo: $720.50" sin cambios (confirma que
      `subscriptions` sigue llegando a `FinancialRules` igual que antes).
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (192/192) y
      `npx next build` limpios.
- [x] 18.2 **El botón de editar (lápiz) era invisible** —
      `opacity-0 group-hover:opacity-100` sin que ninguna tarjeta ancestro
      tuviera la clase `group`: nunca se volvía visible al pasar el mouse,
      aunque seguía ahí y era clicable (un botón fantasma). Ahora siempre
      visible, igual que "Cancelar".
      → Pedido también: quitar el estado "Vencido" del badge — se ve
      siempre como Pagado o Pendiente. `getSubscriptionStatus` no cambia
      (su caso `OVERDUE` lo sigue usando `montoPendienteEsteMes`), solo se
      deja de pintar distinto en esta tarjeta.

## Fase 19: "Marcar pagado" no movía dinero de verdad

> El usuario notó que al marcar una suscripción como pagada, la tarjeta
> mostraba "Pagado" y un monto descontado, pero el dinero no se reflejaba
> en ningún otro lado (Gastos, Análisis, Dinero Disponible).

- [x] 19.1 **`markSubscriptionPaid`/`markSubscriptionUnpaid` solo tocaban
      `lastPaidAt`** — ninguna cuenta se descontaba, ninguna tarjeta subía
      de saldo, y no se creaba ningún gasto real. El badge "Pagado" con el
      monto tachado era puramente cosmético: no existía en ningún otro
      lado de la app porque nunca existió como transacción.
      → `markSubscriptionPaid` (`app/actions/budget/expenses.ts`) ahora
      hace lo mismo que `processRecurringExpenses` cuando cobra sola una de
      débito directo: descuenta la cuenta/tarjeta vinculada (validando
      fondos y cuenta bloqueada primero, igual que `payLoan`), crea el
      gasto real (mismo criterio: `isPaidThisCycle` evita cobrar dos veces
      el mismo ciclo).
      → `markSubscriptionUnpaid` revierte: encuentra el gasto real que se
      creó (por nombre + monto + mismo mes de negocio — mismo criterio, con
      la misma limitación conocida, que ya usa el cron para no duplicar un
      cobro), devuelve el dinero a la cuenta/tarjeta, y lo borra.
      → Mensajes de confirmación actualizados ("Pago registrado: se
      descontó..." / "Pago revertido: se devolvió...") y el texto del
      toggle "Cobro automático" en `ExpenseWizard.tsx` aclarado para
      reflejar que el pago manual sí descuenta, al marcarlo.
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (192/192) y
      `npx next build` limpios. **No verificado end-to-end contra una base
      de datos real** — este entorno no tiene alcance de red a la base de
      datos de producción/Neon (confirmado al diagnosticar el Fondo de
      Emergencia, Fase 17); la lógica reutiliza patrones ya probados en
      producción (`payLoan`, `processRecurringExpenses`,
      `deleteExpense`/`updateExpense`), pero conviene que el usuario pruebe
      marcar y desmarcar una suscripción real tras el deploy.

## Fase 20: Crear una suscripción ya movía dinero — causa raíz de los duplicados en Análisis

> Primer item del nuevo `.specs/backlog.md` (dictado por el usuario, orden
> de prioridad confirmado explícitamente: arreglar Suscripciones antes que
> los síntomas en Análisis). Reporte del usuario: "Gastos Más Altos" del
> mes mostraba datos repetidos por el sistema de suscripciones, y
> "Disponible" en el Resumen Ejecutivo aparecía en $0 sin explicación.
> Investigado a fondo en código (no solo transcrito) antes de tocar nada.

- [x] 20.1 **Causa raíz: `createExpense` descontaba cuenta/tarjeta al crear
      CUALQUIER gasto, sin mirar `isRecurring`.** Una plantilla de
      suscripción (ej. "Claude", factura el día 13) movía dinero real en
      el momento de registrarla —aunque el usuario la hubiera registrado
      el día 10, antes de la fecha de facturación— y además quedaba
      visible como "un gasto" en `gastosVisiblesEnElMes`
      (`lib/dashboard-expenses.ts`) en su mes de creación. Cuando el cron
      (`autoCharge`) o `markSubscriptionPaid` (pago manual) procesaban
      después el cobro real del ciclo, se creaba una SEGUNDA fila por el
      mismo concepto — de ahí los duplicados en "Gastos Más Altos del Mes"
      y la Tendencia de Gasto, e indirectamente el gasto fijo mensual
      inflado que podía forzar "Disponible" a $0 en el Resumen Ejecutivo.
      → `createExpense`, `updateExpense` y `deleteExpense`
      (`app/actions/budget/expenses.ts`) ahora distinguen explícitamente
      "crear/editar/borrar la plantilla" (nunca mueve dinero ni valida
      fondos) de "crear/editar/borrar un gasto real" (one-time, o la copia
      que genera cada ciclo el cron/`markSubscriptionPaid`, que sigue
      moviendo dinero igual que antes). La plantilla solo define el cobro;
      el cobro real de cada ciclo es el único que mueve dinero y el único
      que cuenta como "un gasto".
      → `gastosVisiblesEnElMes` (`lib/dashboard-expenses.ts`) ya nunca
      muestra una plantilla recurrente como gasto, sin importar el mes ni
      la frecuencia (se quitó también el caso especial que hacía
      reaparecer un anual recurrente cada año en su mes de cobro aunque
      ese año no hubiera ningún cobro real).
      → Mismo bug, encontrado por separado en otros dos lugares que leen
      `allExpenses` directo (sin pasar por `gastosVisiblesEnElMes`) y
      tampoco excluían las plantillas: `gastadoEn` (`lib/budgets.ts`, usado
      por el arrastre de categorías entre meses) y `tendenciaDeGasto`
      (`lib/expense-insights.ts`, la Tendencia de Gasto de Análisis — en
      datos de ejemplo contaba $544.98 en vez de $243 reales, por sumar
      cuatro plantillas de suscripción además de los gastos reales).
      Ambos corregidos con el mismo criterio: excluir `isRecurring`.
      → **Limitación conocida, inevitable sin poder migrar datos en la BD
      real (sin alcance de red a producción, ver Fase 17/19):** cualquier
      suscripción que ya exista hoy en la base de datos tomó dinero una vez
      al crearse, bajo el bug viejo. Si se borra esa suscripción vieja
      después de este fix, ya no se le devuelve ese monto a la cuenta (el
      borrado ahora asume, correctamente para una plantilla nueva, que la
      plantilla nunca tomó dinero). Si el usuario nota un saldo que no
      cuadra al borrar una suscripción vieja, es ese caso puntual — no
      afecta nada creado a partir de este fix.
      → Verificado en navegador real contra `/preview-temas` (que tiene
      Netflix, Spotify, Gimnasio y Seguro del auto como plantillas con
      fecha dentro del mes visible, el escenario exacto del bug): antes del
      fix, "Mis Gastos" y "Tendencia de Gasto" las contaban igual que un
      gasto real; después del fix, "Mis Gastos" muestra solo los 7
      movimientos reales ($243 total) y "Suscripciones" sigue mostrando
      las 4 plantillas con su estado Pagado/Pendiente normal, sin ninguna
      aparecer duplicada en Gastos ni en Análisis.
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (194/194) y
      `npx next build` limpios.

Fuera de alcance de este fix, decidido explícitamente para seguir el
protocolo de un apartado a la vez: la semántica de `graceDays` y el
estado Pagado/Pendiente/Vencido (`lib/subscription-status.ts`) — revisados
durante la investigación, ya funcionan como pide el usuario (pendiente
hasta la fecha de facturación + gracia, vencido después, pagado solo al
marcarlo o al cobro automático real); no hacía falta tocarlos. El resto
del rediseño de Suscripciones que pidió el usuario (distinguir
"suscripción" de "monto recurrente variable" como dos naturalezas del
mismo mecanismo) es conceptual, no requiere cambio de código adicional.

## Fase 21: Gastos Más Altos del Mes — clickeables para ver el desglose

> Item 1 del backlog (máxima prioridad dictada por el usuario): "las
> categorías con los gastos más altos... se pueda hacer click o
> seleccionar y se desglose para ver cuáles son". Cada fila de "Gastos
> Más Altos del Mes" ya es un gasto individual (no una categoría
> agrupada) — el desglose útil es ver su detalle completo, no una
> composición de sub-gastos.

- [x] 21.1 **Cada fila de "Gastos Más Altos del Mes" (`InsightsTab.tsx`)
      ahora es clickeable** — abre un panel con Categoría, Fecha completa,
      Cuenta/Tarjeta usada y Monto, con el mismo patrón visual de
      expandir/colapsar (chevron, panel animado) que ya usa el historial
      de ingresos (`SalaryHistory.tsx`), para mantener consistencia.
      → `InsightsTab` recibe dos props nuevas, `accounts` y `creditCards`
      (ya las tenía disponibles `BudgetDashboard.tsx`, solo faltaba
      pasarlas), para resolver el nombre de la cuenta/tarjeta del gasto —
      mismo criterio de resolución (`linkedCardId` vs `accountId`) que ya
      usa `ExpensesTab.tsx`.
      → Verificado en navegador real contra `/preview-temas`: clic en
      "Super Xtra" despliega Categoría: Comida, Fecha: 2 de octubre de
      2026, Cuenta: Banco General, Monto: $86.4; el chevron rota y el
      resto de las filas se mantienen colapsadas. Sin errores de consola
      nuevos (el warning de hidratación de "Balance Neto" es preexistente,
      no relacionado con este cambio).
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (194/194) y
      `npx next build` limpios.

## Fase 22: Análisis — Balance Neto confuso, duplicados, tendencia a 6 meses

> Items 2, 3 y 4 del backlog (siguiente lote dictado por el usuario; pidió no
> parar hasta terminar todo el backlog restante, dando el recuento al final).

- [x] 22.1 **Item 3: duplicados en "Gastos Más Altos del Mes" — ya resuelto por
      la Fase 20** (causa raíz: `createExpense` movía dinero al crear una
      plantilla de suscripción). Marcado como hecho en `backlog.md`, sin
      cambio de código adicional necesario.
- [x] 22.2 **Item 2: "Balance Neto" reemplazado por "Ingresos vs. Gastos
      Grandes"** (`InsightsTab.tsx`). El cálculo viejo (ingresos menos TODO
      lo gastado) no decía de dónde salía el ingreso ni contra qué se
      comparaba — confuso, como reportó el usuario. La tarjeta nueva
      desglosa Salario + Otros ingresos, los compara contra la suma de los
      gastos más grandes (la misma lista que ya se ve debajo, no todo el
      gasto del mes) y muestra qué porcentaje del ingreso consumen, con una
      barra de cobertura. De paso, se corrigió un warning de hidratación
      preexistente (un `<div>` de `@animateicons` dentro de un `<p>`) que
      vivía en esta misma tarjeta.
- [x] 22.3 **Item 4: "Tendencia de 3 Meses" → "Tendencia de 6 Meses"** —
      cambio de un parámetro (`tendenciaDeGasto(..., 6)`), la función ya
      aceptaba `cantidadMeses` configurable.
      → Verificado en navegador real contra `/preview-temas`: "Ingresos vs.
      Gastos Grandes" muestra +$1,907 (Salario $1,600 + Otros $550, menos
      $243 de los 6 gastos más grandes, 11% de cobertura); "Tendencia de 6
      Meses" muestra May–Oct. Cero errores de consola.
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (194/194) y
      `npx next build` limpios.

## Fase 23: Presupuesto — Fondo de Emergencia, selector de reglas, score y endeudamiento explicados

> Items 6, 7, 8 y 9b del backlog — los cuatro viven en el mismo componente
> (`FinancialRules.tsx`) y están acoplados entre sí, así que se atacan juntos
> en vez de cuatro PRs separados sobre el mismo archivo. Usuario pidió no
> parar hasta terminar todo el backlog restante.

- [x] 23.1 **Item 9b, la causa raíz real de "Fondo de Emergencia sigue en 0
      meses": el componente entero vivía detrás de `if (income === 0) return
      <placeholder>`**, incluida la tarjeta de Fondo de Emergencia — que no
      depende del ingreso del mes para nada, solo del gasto fijo
      (`gastoFijoYVariableDelMes`) y del efectivo/ahorro líquido
      (`totalCash`/`totalSavings`). Cualquier mes sin un `Salary` registrado
      forzaba la tarjeta a mostrar "0.0 meses" fijo, sin importar cuánto
      ahorro real hubiera.
      → Se movió el cálculo de Fondo de Emergencia (y el gasto fijo/variable
      del que depende) a ANTES del `if`, y se extrajo a su propio componente
      (`FondoEmergenciaCard`, fuera del cuerpo de `FinancialRules` — nunca
      un componente anidado, regla de `AGENTS.md`) para que se renderice
      siempre, con o sin ingreso registrado. Cuando no hay ingreso, el resto
      de la tarjeta (50/30/20, Score, Endeudamiento — esos sí necesitan
      dividir entre el ingreso) sigue mostrando el aviso de "Sin ingresos
      registrados", pero ya aclarando que el Fondo de Emergencia no necesita
      ingreso y se calcula igual, justo debajo.
- [x] 23.2 **Item 7: selector de regla financiera** — antes `FinancialRules.tsx`
      solo conocía 50/30/20, sin alternativa. Se agregaron dos reglas más
      (70/20/10, más margen para gasto fijo alto; 60/20/20, más ahorro),
      las tres reparten el 100% en las mismas tres categorías que ya calcula
      `tipoDeGasto` (Necesidades/Deseos/Ahorro) — solo cambia el objetivo
      contra el que se compara, nunca cómo se clasifica o suma cada gasto
      (`lib/financial-rules.ts` no se tocó). Selector de pastillas dentro de
      la tarjeta de la regla; la elección se recuerda en `localStorage`
      (preferencia de este navegador, no hacía falta migrar la base de
      datos) — mismo patrón ya usado en `color-theme-provider.tsx`
      (lectura en un efecto, con el mismo `eslint-disable` documentado para
      `react-hooks/set-state-in-effect`: el valor solo se conoce en
      cliente).
- [x] 23.3 **Item 6: Score Financiero explicado** — antes solo había una
      frase genérica abajo del número. Ahora se desglosan los 3 factores
      que lo componen (Necesidades dentro del objetivo, Deseos dentro del
      objetivo, Deudas en nivel saludable), cada uno con ✓/✗ según pase o
      no, usando los mismos objetivos de la regla elegida.
- [x] 23.4 **Item 8: Endeudamiento explicado** — tooltip + texto fijo que
      aclaran de qué sale el %: pago mínimo de tarjetas (interés + seguro +
      % mínimo sobre el saldo, mismo cálculo que ya usa
      `BudgetDashboard.tsx`) más la cuota mensual de préstamos, entre el
      ingreso del mes.
      → Verificado en navegador real contra `/preview-temas`: Fondo de
      Emergencia muestra 10.9 meses reales (antes habría sido 0.0 si el
      mes no tuviera `Salary`); clic en "70/20/10" cambia el título, la
      descripción, los objetivos junto a cada rebanada (70%/20%/10%) y
      recalcula el score en vivo; tooltip de Endeudamiento muestra el
      desglose del cálculo. Cero errores de consola.
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (194/194) y
      `npx next build` limpios.

## Fase 24: Fusionar Análisis y Presupuesto en "Panorama"

> Item 5 del backlog, el último — con esto queda completo todo el lote que
> el usuario pidió terminar sin parar. Hoy Análisis y Presupuesto eran dos
> pestañas de nivel superior separadas, percibidas como redundantes.

- [x] 24.1 **`InsightsTab` (Análisis) se movió dentro de `BudgetsTab` como una
      tercera sub-pestaña**, junto a "Regla de Presupuesto" y "Categorías"
      que ya existían ahí (mismo patrón que ya se usó para mover
      Suscripciones a Gastos en la Fase 18). `BudgetsTab` gana las props
      `incomes`/`salaries` que `InsightsTab` necesita.
      → Pestaña de nivel superior renombrada de "Presupuesto" a "Panorama"
      (nombre nuevo pedido explícitamente, distinto de los dos nombres
      viejos); encabezado interno a "Tu Panorama Financiero". La pestaña
      "Análisis" de nivel superior se elimina de `BudgetDashboard.tsx`
      (nav, `VALID_TABS`, bloque de contenido) — su import de `InsightsTab`
      en ese archivo queda sin uso y se retira.
      → Compatibilidad hacia atrás: `?tab=insights` (un marcador o link
      viejo) ya no cae a "accounts" como cualquier valor inválido — se
      mapea explícitamente a "budgets" (donde ahora vive, en la sub-pestaña
      Análisis), en vez de resetear al usuario a la primera pestaña.
      → Verificado en navegador real contra `/preview-temas`: el nav de
      nivel superior queda en 6 pestañas (antes 7), "Panorama" muestra sus
      3 sub-pestañas, y la sub-pestaña Análisis renderiza exactamente el
      mismo contenido que antes (Evolución de Gasto, Ingresos vs. Gastos
      Grandes, Gastos Más Altos, Tendencia de 6 Meses, Top categorías) sin
      errores de consola.
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (194/194) y
      `npx next build` limpios.

Con esto queda completo todo el backlog dictado por el usuario (items 1 a
9b, `.specs/backlog.md`).

## Fase 25: Incidente real — suscripciones duplicadas y dinero perdido en producción

> El usuario reportó, en producción, dos plantillas "Intenet de Casa"
> independientes (mismo monto, mismo día de cobro, una "Pagado" otra
> "Pendiente") y dinero que no cuadraba. Investigado a fondo: auditoría de
> cada lugar del código que crea un gasto (5 sitios en total) antes de tocar
> nada, siguiendo el método que el propio usuario pidió.

- [x] 25.1 **Causa raíz encontrada por auditoría de código, no de datos** (sin
      acceso de red a la BD de producción): ninguna acción individual crea
      dos filas — se revisaron los 5 `tx.expense.create(` del repositorio.
      El hueco real es que **dos plantillas recurrentes con el mismo nombre
      nunca se comparan entre sí**: si una tiene cobro automático y la otra
      es manual, las dos se pueden cobrar de verdad por separado sin que
      nada lo detecte — ese es el riesgo de doble cobro que describió el
      usuario, aunque el mecanismo exacto no era "una acción crea dos
      filas" sino "nada avisa cuando ya existe una con el mismo nombre".
      → Nueva función `verificarSuscripcionDuplicada` en
      `app/actions/budget/expenses.ts`: antes de crear una plantilla
      (`createExpense`) o de convertir/renombrar un gasto a recurrente
      (`updateExpense`), busca otra plantilla del mismo perfil con el mismo
      nombre (normalizado, sin importar mayúsculas/espacios) y bloquea con
      un mensaje claro en vez de dejar que se dupliquen.
- [x] 25.2 **`ExpenseWizard.tsx` escondía el mensaje real de cualquier
      error del servidor** (fondos insuficientes, cuenta bloqueada, y ahora
      este aviso de duplicado) detrás de un toast genérico fijo — se
      corrigió para mostrar `error.message`, mismo patrón ya usado en
      `CategoryManager`, `CreditCardWizard`, `PaymentModal`, `GoalCard`,
      `IncomeWizard` y `SubscriptionsPanel`.
      → **Verificado de extremo a extremo contra una base de datos
      Postgres real** (local, Postgres 16, levantada en este entorno — no
      es la de producción, pero es una base de verdad, no datos de
      ejemplo): se registró un perfil nuevo por el flujo real de registro,
      se fondeó una cuenta, se creó "Internet de Casa" como gasto normal
      pagado (-$40.64), se convirtió a recurrente por el mismo camino de
      edición que señaló el usuario como sospechoso — el dinero se revirtió
      exactamente a $200.00 (el monto original, confirmando que la Fase 20
      funciona bien) — y al intentar crear una SEGUNDA suscripción con el
      mismo nombre, el servidor la bloqueó con el mensaje exacto, sin mover
      dinero y sin crear una segunda fila (confirmado visualmente: una sola
      tarjeta "Internet de Casa" en Suscripciones).
      → `npx tsc --noEmit`, `npm run lint`, `npm test` (194/194) y
      `npx next build` limpios, además de la prueba end-to-end real arriba.

**Lo que este fix NO hace:** no corrige retroactivamente los datos ya
duplicados en la cuenta del usuario (sigue pendiente, requiere que el
usuario audite su cuenta real con `Exportar` y decida caso por caso qué
cancelar) ni explica aún por qué una suscripción aparecía "Pagado" sin un
gasto real en el historial — esa investigación sigue abierta, probablemente
ligada a `lastPaidAt` quedado de antes de la Fase 19 (cuando "Marcar
pagado" todavía era cosmético).

## Fase 26: Metodología Scrum + auditoría de Panorama/Gastos/Deudas + sesión nocturna sin supervisión

> El usuario pidió adoptar Scrum (él como Product Owner, Claude como dev
> senior) con un tablero visual (Artifact tipo Dashboard, compatible con
> ArtifactData, actualizado por chat) para ir priorizando hallazgos de uso y
> conceptos pantalla por pantalla, empezando por Panorama. Luego, con permiso
> explícito, pidió seguir trabajando sin pausas implementando todo lo posible.
> Tablero: `https://claude.ai/artifact/TQZriukfUb4qf8jyivWzXM`.

- [x] 26.1 **Auditoría de Panorama** (Regla de Presupuesto, Categorías,
      Análisis) — 7 hallazgos verificados en código, todos corregidos:
      - "Ahorro"/"Disponible" y "Gasto Fijo-Variable"/"Necesidades-Deseos"
        eran la misma cifra con nombres distintos en la misma pantalla
        (`FinancialRules.tsx`) — unificados, más una línea de "acumulado
        hasta hoy" para separar flujo del mes vs. lo ya ahorrado.
      - Fondo de Emergencia: `monthlyBurn = needs>0 ? needs : needs+wants`
        colapsaba a casi $0 con un gasto fijo mínimo — ahora siempre
        `needs+wants` (conservador, sin discontinuidad).
      - Score Financiero no incluía el Ahorro — ahora es un cuarto factor
        (25/25/25/25).
      - Análisis usaba `{currency}{valor.toLocaleString()}` (decimales
        inconsistentes) en vez de `formatMoney()` — unificado en ~13 sitios.
      - El desglose clickeable vivía en gastos individuales (sin nada que
        desglosar) en vez de en las tarjetas "Top N Gasto" (que en realidad
        son categorías, renombradas "Top N Categoría" y ahora clickeables
        con la lista real de gastos que las componen).
- [x] 26.2 **GAS-07: fechas sin timezone de negocio.** 16 sitios usaban
      `new Date(x).toLocaleDateString(...)` sin `timeZone`, pudiendo mostrar
      un día distinto al real de Panamá según dónde renderizara (SSR en
      Vercel corre en UTC) — la causa más probable de que un gasto pareciera
      "faltar" en Gastos mientras sí aparecía en Cuentas. Nuevo
      `formatEnTimezonaDeNegocio` en `lib/dates.ts`, aplicado en Gastos,
      Análisis, historial de cuentas/metas, tarjetas, salario, y en los
      mensajes "Cuenta bloqueada hasta..." de 5 Server Actions.
- [x] 26.3 **GAS-05: exportar CSV en móvil.** `downloadCSV` ahora usa Web
      Share (archivos) cuando el navegador lo soporta — selector nativo de
      apps en vez de abrir el CSV como texto plano ilegible.
- [x] 26.4 **Incidente real: pago de deuda duplicado por falta de
      historial.** El usuario, auditando Cuentas, encontró un gasto
      ("Cindy", categoría "Deudas") que no aparecía en Gastos aunque sí en
      el historial de la cuenta. Causa raíz: `payLoan`/pagar-tarjeta
      reutilizaban por NOMBRE EXACTO cualquier categoría "Deudas"/"Pagos
      Tarjeta" que el usuario ya tuviera para gastos personales, y
      `gastosVisiblesEnElMes` excluía todo lo de esa categoría del mes. El
      usuario llegó a pagar la misma deuda dos veces por esto.
      → Nuevo campo `isDebtSettlement` en `Expense` (migración
      `20261019000000_add_expense_is_debt_settlement`, con backfill por
      patrón de nombre), que solo marcan payLoan/pagar-tarjeta; `esPagoDeDeuda`
      ya no compara nombres de categoría.
      → **GAS-08**: no existía ningún historial de pagos de préstamo/tarjeta
      (a diferencia de Cuentas o Metas). Nuevo `loanId`/`creditCardSettledId`
      en `Expense` (migración `20261020000000_add_expense_debt_links`),
      `getLoanPayments`/`getCreditCardPayments`, y `DebtHistoryModal.tsx` con
      botón "Historial" en las tarjetas de préstamo y de crédito.
      → **GAS-09**: un pago mal registrado no se podía corregir.
      `deleteLoanPayment`/`deleteCreditCardPayment` revierten el monto al
      saldo de la deuda y a la cuenta de origen, dejan `AuditLog` y borran el
      gasto, todo en una transacción; rechazan la corrección con un mensaje
      explícito si el préstamo ya se auto-eliminó por llegar a $0. Verificado
      con un script real contra la base de datos de prueba (pagar $200 de un
      préstamo de $1000 y corregirlo deja todo exactamente en su saldo
      original).
- [x] 26.5 **Auditoría ligera de Cuentas/Ingresos/Metas** y su corrección:
      `GEN-01` (~45 sitios en 12 archivos armaban el monto a mano como
      `${valor.toFixed(2)}` en vez de `formatMoney()`, perdiendo el
      separador de miles en montos ≥ $1,000 — BudgetDashboard, Metas,
      Cuentas, Salario, Tarjetas) y `GEN-02` (el ícono de "Nuevo Ingreso"
      era un `<div onClick>`, no accesible por teclado) corregidos. Se
      verificó y se descartó como bug la fórmula de "Ausencias" del
      desglose de salario (`GEN-03`, coincide algebraicamente con
      `calculateSalary` en `lib/financial-engine.ts`).
      → `npx tsc --noEmit`, `npm run lint` y `npm test` (198/198) limpios.
      → Cuentas, Ingresos y Metas: pasada ligera, no una auditoría tan
      exhaustiva como Panorama — queda como trabajo futuro si el usuario
      quiere profundizar ahí con el mismo nivel de detalle.

**Estado final del tablero Scrum al cierre de la Fase 26:** 21 de 23
hallazgos resueltos. Quedan abiertos únicamente `GAS-03` (corregir a mano
los datos ya duplicados en producción — necesita que el usuario mande la
captura completa de su lista real de Suscripciones) y `GAS-04` (por qué una
suscripción aparecía "Pagado" sin gasto real en el historial — investigación
abierta, necesita datos reales). Ninguno de los dos se puede avanzar sin
información que solo tiene el usuario.

**Verificación de toda la Fase 26:** `npx tsc --noEmit`, `npm run lint` y
`npm test` (198/198) limpios después de cada commit; las dos migraciones de
Prisma se probaron de verdad contra una base Postgres local (no solo
`prisma validate`), incluida la reversión transaccional de 26.4 con un
script que paga y corrige un préstamo real. `npx next build` se intentó y
falló por una limitación del sandbox sin red hacia Google Fonts
(`next/font/google` en `app/layout.tsx`, nada que ver con ningún archivo
tocado en esta fase) — no se pudo correr una build de producción completa
ni Playwright esta vez.

## Fase 27: PWA instalable + app móvil con widget de alta rápida

> El usuario pidió tener Finanzas Maestras como app instalable con acceso
> rápido tipo widget. Ante la disyuntiva real (un widget nativo de verdad
> necesita código nativo, no hay forma de evitarlo), se le preguntó y eligió
> "PWA instalable ahora, widget nativo después". Más adelante, ya con la PWA
> lista, pidió explícitamente el widget nativo real — elige Android primero
> (sin cuenta de Apple ni Mac necesarios, vs. iOS que exige Swift/WidgetKit y
> firma con cuenta de Apple Developer de pago).

- [x] 27.1 **PWA instalable.** `app/manifest.ts` (nombre, íconos, `display:
      standalone`, colores del tema Marino). Íconos generados con un script
      `sharp` (monograma "F" vectorial, no texto, para no depender de fuentes)
      en 192/512/512-maskable + `app/apple-icon.png` (180px, autodetectado por
      Next). `viewport` (export separado de `metadata` — breaking change de
      Next 14+ confirmado leyendo `node_modules/next/dist/docs/` tal como
      exige `AGENTS.md`) con `themeColor`, y `appleWebApp` en `metadata`.
      Service worker (`public/sw.js`) deliberadamente **sin caché** —
      `fetch` pasa directo a la red en cada request — porque cachear una
      Server Action o una página con saldos arriesgaría mostrar un número
      viejo en una app de plata; el único propósito del service worker es la
      señal de instalabilidad, no acelerar nada.
      → `tsc`, `lint`, `jest` (201/201) limpios. `next build` se intentó y
      falló por la misma limitación de red sin Google Fonts que en la Fase
      26 (confirmado comparando con el mismo build sobre el commit anterior,
      falla igual) — no es un error introducido acá.
- [x] 27.2 **API móvil con token Bearer.** El navegador autentica con cookie
      `httpOnly`; una app nativa no tiene cookie jar. `requireAuth()` en
      `lib/auth-utils.ts` ahora acepta `Authorization: Bearer <jwt>` como
      respaldo cuando no hay cookie — mismo JWT, sin tocar ninguno de los
      ~9 sitios que ya dependen de `requireOwnership`/`requireAuth`. Cuatro
      rutas nuevas en `app/api/mobile/`: `login` (devuelve el JWT en el
      body), `context` (cuentas + categorías del perfil, para los selectores
      de la app), `quick-expense` y `quick-income` (reusan `createExpense`/
      `createIncome` tal cual — misma validación de fondos, bloqueo de
      cuenta y pertenencia anti-IDOR que ya tenían). Validación con Zod
      (`quickExpenseSchema`, `quickIncomeSchema`, `loginSchema`).
      → Test nuevo `__tests__/auth-utils.test.ts` (5 casos: cookie, header,
      sin ninguno, token inválido, header sin prefijo `Bearer`) — primera
      vez que algo en la suite importa `auth-utils.ts`, lo que expuso que
      `jose` (ESM puro) no tenía transform en `jest.config.js`; se mockeó
      `jose` en el test en vez de tocar la config global de Jest.
      → `tsc`, `lint`, `jest` (206/206) limpios.
- [x] 27.3 **App Android (Expo/React Native) con el widget real.** Carpeta
      `mobile/` nueva, Expo SDK 58 + expo-router (rutas en `src/app/`: boot
      `index`, `login`, `quick-add`). JWT guardado en `expo-secure-store`
      (Keychain/Keystore), nunca en texto plano. `quick-add` lee cuenta y
      categorías de `/api/mobile/context`, manda el alta a
      `/api/mobile/quick-expense` o `/quick-income`, y al terminar cierra la
      pantalla sola (`BackHandler.exitApp` en Android) — vuelve al home tal
      cual se abrió desde el widget, no deja la app abierta sin motivo.
      Widget real con `react-native-android-widget` (dos botones, "+ Gasto"
      / "+ Ingreso", que abren `quick-add` por deep link `OPEN_URI` al
      scheme `finanzasmaestras://`) — confirmado compatible con Expo 58/RN
      0.88.1 leyendo el changelog del propio paquete en GitHub (`docs.expo.dev`
      no es alcanzable desde este sandbox; SDK 58 es más nuevo que cualquier
      documentación de entrenamiento, así que se leyó la API real desde
      `node_modules` y desde un proyecto de referencia descartable generado
      con `create-expo-app` default, no de memoria).
      → Verificado de verdad, no solo tipado: `npx tsc --noEmit` limpio,
      `npx expo export` bundlea sin errores (1156 módulos), y
      `npx expo prebuild --platform android` generó el `AndroidManifest.xml`
      con el `<receiver>` del widget y su `widgetprovider_quickadd.xml` —
      prueba de que el config plugin aplica de verdad, no solo que
      "debería" funcionar. `android/`/`ios/` se descartan después (generados
      por CNG, no se versionan).
      → **Pendiente, no se pudo hacer desde este sandbox:** compilar el
      `.apk` real. `api.expo.dev` y `reactnative.directory` están bloqueados
      por la política de red del contenedor, y generar un APK con EAS exige
      además una cuenta de Expo del usuario (`eas login`) que esta sesión no
      tiene ni puede crear. Pasos exactos para el usuario en
      `mobile/README.md`. También pendiente: las rutas `/api/mobile/*` viven
      en esta rama, no en producción — el login desde el celular no
      funcionará contra `finanzas-maestras.vercel.app` hasta que se
      mergeen y desplieguen.

## Fase 28: Pagar un préstamo del todo borraba su propio historial

> El usuario reportó: "necesito historial de deudas... falta un pago que sí
> hice". El historial de pagos (Fase 26, GAS-08) sí existía — el bug estaba
> en que desaparecía exactamente cuando más importaba.

- [x] 28.1 **Causa raíz encontrada y verificada en código, no adivinada.**
      `payLoan` (`app/actions/debts.ts`) borraba el préstamo entero
      (`tx.loan.delete`) en cuanto `currentBalance` llegaba a $0 — en la
      MISMA transacción donde recién se había creado el gasto del pago
      final. Los gastos de pago (`isDebtSettlement:true, loanId`) sí
      sobreviven esa transacción (no hay relación `@relation`/FK real entre
      `Expense.loanId` y `Loan` en el schema, así que no hay cascada), pero
      `getLoanPayments` empieza con
      `prisma.loan.findUnique({where:{id:loanId}})` y **tira
      "Préstamo no encontrado" si el préstamo ya no existe** — y la tarjeta
      del préstamo, de donde sale el botón "Historial", tampoco se vuelve a
      mostrar porque ya no está en la lista. Resultado: pagar un préstamo
      del todo hacía inaccesible para siempre su historial completo,
      incluido ese mismo pago final — exactamente lo que el usuario notó.
      Mismo patrón, ya documentado como limitación conocida en GAS-09 (Fase
      26.4): "si el préstamo ya no existe... se rechaza en vez de
      adivinar" al intentar deshacer el pago que lo liquidó.
- [x] 28.2 **Fix de raíz: marcar pagado, nunca borrar.** Nuevo campo
      `Loan.paidOffAt` (migración `20261202000000_add_loan_paid_off_at`,
      probada de verdad contra Postgres local, no solo `prisma validate`).
      `payLoan` ahora hace `tx.loan.update({data:{paidOffAt: new Date()}})`
      en vez de `tx.loan.delete()` al llegar a $0. `deleteLoanPayment`
      (deshacer un pago) limpia `paidOffAt` si el pago deshecho era el que
      había liquidado el préstamo — de paso resuelve la limitación conocida
      de GAS-09: deshacer el pago final ya no se rechaza, reabre el
      préstamo con su saldo correcto.
      `DebtsTab.tsx` separa `loans` en `prestamosActivos` (sin `paidOffAt`,
      los que ya veía "Mis Préstamos", y los únicos que cuentan para
      `calcularDeudaTotal`/`calcularFechaDeLibertad`) y `prestamosPagados`
      (nueva sección "Préstamos pagados": nombre, fecha de pago con
      `formatEnTimezonaDeNegocio` —GAS-07—, botón "Historial" que abre el
      mismo `DebtHistoryModal` de siempre, y "Eliminar" para quien de verdad
      quiera borrarlo de la lista).
      → Verificado contra la base real de Postgres local con un script
      temporal (no committeado) que ejercita `createLoan`/`payLoan`/
      `getLoanPayments`/`deleteLoanPayment` reales (mockeando solo
      `requireAuth`/`revalidatePath`, que exigen un request de Next.js):
      pagar un préstamo de $100 en dos cuotas (60 + 40) deja el préstamo
      vivo con `paidOffAt` seteado y las DOS cuotas visibles en
      `getLoanPayments` (antes: `null` y error), y deshacer la cuota de 40
      devuelve el saldo a $40 y limpia `paidOffAt`.
      → `tsc`, `lint`, `jest` (206/206) y `prisma validate` limpios.
      → **No tocado a propósito:** `deleteCreditCard` tiene el mismo patrón
      de "el historial se vuelve inaccesible si el registro padre no
      existe", pero ahí es una acción explícita del usuario (cerrar una
      tarjeta), no algo automático y silencioso como el auto-delete de
      préstamos — no es el bug reportado, y tratarlo igual sería asumir que
      también se quiere conservar el historial de una tarjeta cerrada a
      propósito. Queda como pregunta abierta si el usuario también lo
      quiere así.

## Fase 29: Auditoría de Suscripciones y cobro automático

> El usuario pidió revisar cómo funciona Suscripciones y los cobros
> automáticos, sin apuntar a un síntoma concreto. Auditoría de
> `app/actions/budget/expenses.ts` (createExpense, processRecurringExpenses,
> markSubscriptionPaid/Unpaid), `lib/subscription-status.ts`, `lib/budgets.ts`
> y la UI (`SubscriptionsPanel.tsx`, `SubscriptionCalendar.tsx`).

- [x] 29.1 **Encontrado y corregido: el estado Pagado/Pendiente/Vencido se
      calculaba con el reloj del dispositivo, no con la timezone de
      negocio.** `getSubscriptionStatus`/`getMostRecentDueDate`
      (`lib/subscription-status.ts`) y `montoPendienteEsteMes`
      (`lib/budgets.ts`) usaban `today: Date = new Date()` como default —
      evaluado en el navegador de quien mira la pantalla, no en Panamá.
      `SubscriptionCalendar.tsx` tenía el mismo problema para marcar "hoy"
      en el calendario (`new Date().getDate()`). Esto NO afecta el cobro
      real (`processRecurringExpenses`, en el servidor, ya usaba
      `businessToday()` correctamente) — es puramente el estado que se
      muestra en pantalla —, pero cerca de la medianoche alguien mirando
      desde otra timezone podía ver "Pendiente"/"Vencido" un día antes o
      después de lo real. Mismo criterio que GAS-07 (Fase 26): se
      reemplazaron los tres defaults por `businessToday()`.
      → Nuevos tests en `__tests__/subscription-status.test.ts` que fijan
      el reloj del sistema a una hora en que Panamá y UTC caen en días
      distintos (`jest.useFakeTimers`) y comprueban que el resultado sigue
      el día de Panamá — sin esto, un test con `today` explícito no
      detecta una regresión en el *default*.
      → `tsc`, `lint`, `jest` (208/208) limpios.
- [ ] 29.2 **Encontrado, NO corregido — pendiente de decisión del usuario:
      el cron y "Marcar pagado" pueden cobrar la misma suscripción dos
      veces si coinciden el mismo día.** `processRecurringExpenses` (cron
      diario) y `markSubscriptionPaid` (botón manual) comparten la misma
      guardia — `isPaidThisCycle(lastPaidAt, today)` — pero los dos la
      LEEN antes de que cualquiera de los dos la ESCRIBA (`lastPaidAt` se
      actualiza al final de cada transacción, no al principio). Si ambos
      caminos se ejecutan el mismo día de cobro sin que uno termine antes
      de que el otro empiece (ej. alguien hace clic en "Marcar pagado"
      justo cuando corre el cron, o el cron se dispara dos veces por un
      reintento de la plataforma), los dos pueden pasar la guardia y
      descontar la cuenta/tarjeta dos veces. Es un riesgo real pero de baja
      probabilidad (requiere coincidencia casi exacta en el tiempo, no solo
      en el día) — no confirmado en producción, a diferencia del incidente
      de la Fase 25 (que fue por nombres duplicados, ya corregido). El
      arreglo correcto es el mismo patrón atómico que ya usa
      `confirmExpense` (`updateMany` con condición, que solo uno de dos
      llamados concurrentes puede ganar) aplicado a `lastPaidAt` ANTES de
      mover dinero, no después.
- [ ] 29.3 **Encontrado, NO corregido — pendiente de decisión del usuario:
      si el cron no corre exactamente el día de cobro, ese ciclo se salta
      para siempre, sin aviso.** `processRecurringExpenses` solo cobra
      cuando `effectiveDueDay === currentDay` exacto — no hay ninguna
      lógica de "recuperar" un día de cobro que pasó sin que el cron
      corriera (caída de Vercel, error de deploy, el cron pausado, etc.).
      Si eso pasa, la suscripción se queda honestamente en "Pendiente" en
      la pantalla (no miente diciendo "Pagado"), pero el cobro automático
      real nunca ocurre ese ciclo y nada le avisa al usuario que el cron
      falló — se entera solo si nota que el dinero real (en el banco) no
      salió pero la app seguía mostrando "Pendiente". No hay evidencia de
      que esto haya pasado ya (los logs de runtime de Vercel en este plan
      no retienen más de 1 hora, así que no se pudo confirmar ni descartar
      con logs reales) — es un hueco de diseño encontrado por lectura de
      código, no un incidente confirmado.
      → Posible arreglo: que el cron también cobre cualquier suscripción
      `autoCharge:true` cuyo `effectiveDueDay` ya pasó este mes y sigue sin
      `lastPaidAt` de este ciclo (catch-up), en vez de exigir el día exacto.
      Requiere decidir primero si ese es el comportamiento que el usuario
      quiere (cobrar tarde automáticamente) o si prefiere que, al perderse
      el día exacto, quede pendiente de pago manual — son dos decisiones de
      producto distintas, no solo una corrección de bug.
- [ ] 29.4 **Nota, no es un bug:** la coincidencia por `name + amount +
      día` que usan `processRecurringExpenses` (chequeo de "ya procesado
      hoy") y `markSubscriptionUnpaid` (identificar qué gasto revertir) ya
      estaba documentada como limitación conocida en el propio código
      (Fase 25/17) — dos suscripciones con nombre y monto idénticos
      cobradas el mismo día podrían confundirse entre sí. Sigue sin una
      solución de raíz (necesitaría una relación directa gasto↔plantilla en
      el esquema, como `loanId` en Deudas) — se deja registrado aquí para
      que quede junto al resto de la auditoría, no porque haya cambiado.

## Fase 30: Suscripciones por ciclo de cobro
- [x] 30.1 El estado "Pagado" se decide por ciclo cubierto (`lastPaidCycle`), no por el mes del pago.
- [x] 30.2 Respeta la frecuencia (trimestral, semestral, anual) y permite pagar hasta 10 días antes.
- [x] 30.3 Un cobro automático fallido (`failedCycle`) se reintenta a diario y se muestra en la tarjeta.
- [ ] 30.4 Verificar en una base real y aplicar la migración al publicar.

## 31. Propuestas de la sesión nocturna (sin aplicar: necesitan decisión)

- [ ] 31.1 **Correo único sin distinguir mayúsculas en la base.** El código ya
      guarda los correos nuevos en minúsculas y busca sin distinguir
      (`lib/perfil-por-correo.ts`), pero la restricción `@unique` de
      `Profile.email` sigue distinguiendo mayúsculas. Propuesta: migración que
      (1) liste los perfiles cuyo `lower(email)` se repite y los resuelva a
      mano, (2) pase los correos existentes a minúsculas y (3) cree
      `CREATE UNIQUE INDEX profile_email_lower ON "Profile" (lower(email))`.
      No se aplicó: cambia el esquema y puede chocar con datos reales.
- [ ] 31.2 **Tinta de los temas bosque, cuarzo y salvia en claro.** Sus grises
      secundarios (mezclas de `--foreground`) quedan entre 2.6:1 y 3.9:1 sobre
      sus fondos (mínimo WCAG 4.5:1). Arreglarlo exige oscurecer su
      `--foreground` en `app/globals.css`, que no se tocó por regla.

## Fase 32: Captura automática y alta rápida

### 32.A Banco General y Yappy por correo
- [x] 32.1 Parsers y pruebas: compra, rechazo, transferencia, recarga, Yappy enviado/recibido/pagado.
- [x] 32.2 Migración: `IngestToken`, `BankSource`, `ImportedTransaction`.
- [x] 32.3 `/api/ingest`: token, Zod, rate limit, huella, conciliación y transacción atómica.
- [x] 32.4 Bandeja "Por revisar" y pantalla "Conectar banco" (token, terminación -> cuenta).
- [x] 32.5 Apps Script con instrucciones de instalación.

### 32.B Alta rápida
- [x] 32.6 Alta nativa en Android: widget, ajustes rápidos, accesos del icono y cola sin conexión.
- [x] 32.7 Accesos directos de la PWA (+ Gasto, + Ingreso).

### 32.C Banistmo
- [x] 32.8 Confirmar por qué canal avisa de las transacciones (correo o solo notificación).
- [x] 32.9 Lector de notificaciones en la app Android (Banistmo no avisa sus movimientos por correo).
- [ ] 32.9bis Parser de Banistmo con avisos reales, cuando lleguen los primeros.
- [ ] 32.9ter Compilar el APK y probar el módulo nativo en un teléfono: no se ha compilado.

### 32.D Apariencia y funcionalidad
- [x] 32.10 Inicio nuevo: saldo real, movimientos recientes, bandeja y alta rápida a la vista.
- [x] 32.11 Gastos como lista compacta por día en móvil, con búsqueda y filtros.
- [x] 32.12 Reglas aprendidas: comercio -> categoría.
