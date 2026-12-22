# Decisiones de Diseño y Arquitectura — Plan Maestro Global

## 1. Arquitectura de Seguridad y Flujo de Peticiones

```mermaid
graph TD
    Client[Cliente / Navegador] --> Edge[middleware.ts en Next.js Edge]
    Edge -->|Filtro de Rutas y Tokens JWT| Gatekeeper{Evaluación de Ruta}
    Gatekeeper -->|/admin sin rol ADMIN| HomeRedirect[Redirigir a /]
    Gatekeeper -->|Ruta privada sin sesión| LoginRedirect[Redirigir a /login]
    Gatekeeper -->|Ruta permitida| ServerComponent[Server Component / Page]
    
    ServerComponent --> ServerAction[Server Action]
    ServerAction --> ZodLayer[Validación de Esquema Zod]
    ZodLayer --> AuthCheck[requireOwnership / Anti-IDOR]
    AuthCheck --> DBTransaction[Prisma Transaction con Índices]
```

## 2. Decisiones de Diseño Clave

### A. Módulo de Validación de Entorno (`lib/env.ts`)
- Implementar validación Fail-Fast: la aplicación no arranca si faltan secretos esenciales o si `JWT_SECRET` es menor a 32 caracteres.

### B. Corrección Algorítmica en el Motor Financiero (`lib/financial-engine.ts`)
- **Mejor día de compra:**
  ```typescript
  if (currentDay > cutoffDay) {
    // Si ya pasó el corte este mes, el mejor día es el día después del corte del mes siguiente
    bestDayDate = new Date(currentYear, currentMonth + 1, cutoffDay + 1);
  } else {
    // Si el corte aún no ha ocurrido, el mejor día fue o será cutoffDay + 1
    bestDayDate = new Date(currentYear, currentMonth, cutoffDay + 1);
  }
  ```

### C. Desacoplamiento de Mutaciones en Server Components
- El Server Component `app/page.tsx` debe ser **idempotente y de solo lectura**.
- La creación de la cuenta 'Efectivo' y categorías iniciales se encapsula en una función de servicio invocada únicamente en `register()` o mediante una Server Action explícita de onboarding.

### D. Indexación en Base de Datos (`prisma/schema.prisma`)
- En PostgreSQL sobre Neon DB, agregar índices explícitos:
  - `Expense`: `@@index([profileId])`, `@@index([accountId])`, `@@index([categoryId])`, `@@index([createdAt])`
  - `Account`: `@@index([profileId])`
  - `Goal`: `@@index([profileId])`
  - `CreditCard`: `@@index([profileId])`
  - `Loan`: `@@index([profileId])`
  - `Transfer`: `@@index([sourceAccountId])`, `@@index([destinationAccountId])`

### E. Modularización de la UI bajo SRP
- Subdividir `DebtsTab.tsx` en `components/dashboard/tabs/debts/`:
  - `LoanCard.tsx`
  - `CreditCardCard.tsx`
  - `DebtModal.tsx`
  - `AmortizationScheduleModal.tsx`

---

## Decisiones tomadas durante la revisión de integridad y del primer uso

### F. Todo movimiento de dinero pasa por `lib/ledger.ts`

Los helpers `decrementAccountBalance`, `decrementCreditCardBalance` y
`decrementLoanBalance` hacen un UPDATE condicionado (`WHERE saldo >= monto`) en
una sola sentencia, en lugar de "leer, validar, escribir". La condición viaja
dentro del `WHERE` porque dos peticiones concurrentes —un doble clic, un
reintento de red— leerían el mismo saldo antes de que ninguna confirme y ambas
pasarían una validación hecha en el código. Que `count` vuelva en 0 es la señal
de que no había saldo, y se convierte en error en lugar de dejar pasar la
operación.

Esto no es opcional ni una preferencia de estilo: el defecto que motivó la
revisión fue exactamente un `decrement` crudo que se saltaba el guard existente.

### G. La intención del onboarding viaja como estado, no como efecto

Cuando la bienvenida manda al usuario a crear una cuenta, una tarjeta o un
ingreso, la pestaña de destino lee esa intención en su **estado inicial**, no en
un `useEffect`. Las pestañas se montan de cero al navegar, así que un `setState`
dentro de un efecto solo añadiría un render en cascada.

El caso que obliga a documentarlo: "Cuentas" ya es la pestaña activa por
defecto, de modo que navegar allí no la remonta y el estado inicial no se relee.
Por eso las tres pestañas llevan una `key` ligada a la intención, que es lo que
fuerza el remontaje. Sin esa `key` el botón principal de la bienvenida no abría
nada, y el fallo solo aparecía en ese camino concreto.

### H. Alturas de viewport en `dvh`

Ninguna altura se expresa en `vh`. En móvil `vh` mide el viewport grande —el de
cuando la barra del navegador está retraída—, así que un diálogo dimensionado en
`vh` puede quedar más alto que el área realmente visible y dejar sus acciones por
debajo de la barra. `dvh` sigue al viewport real.

Además, los botones de acción de un diálogo viven **fuera** del área que se
desplaza: con scroll solo, en una pantalla de 320x568 la acción principal queda
bajo el pliegue justo en el primer momento de uso.

### I. Pantallas vacías con un único patrón

`components/shared/EmptyState.tsx` concentra el "aquí todavía no hay nada":
icono, título, una frase y hasta dos acciones, todo con tokens del tema. Antes
cada pestaña lo resolvía a su manera —y Deudas y Presupuesto no lo resolvían—,
de modo que un usuario recién llegado recibía un trato distinto en cada pestaña.

### J. El color sale siempre de los tokens del tema

Ningún componente fija un hex ni `bg-black`. Los seis temas se derivan de
`--t-accent`, `--t-surface` y `--t-dark`, y la gama decorativa rota el tono del
acento con un desfase por familia, comprimible por tema con `--t-hue-spread`.
Un color fijo rompe cinco temas de los seis.

## Propuesta: bandeja "Por confirmar" (pendiente de aprobación, sin programar)

### Objetivo
Que los movimientos de Yappy y Lulubit lleguen solos a la app, sin claves del banco,
y que ningún saldo cambie sin confirmación del usuario.

### Flujo
1. Un Google Apps Script en el Gmail del usuario corre cada hora y lee solo los
   remitentes `notificaciones@yappy.com.pa` y `noreply@lulubit.app`.
2. Extrae tipo, monto, fecha, contraparte y número de confirmación.
3. Los envía a `POST /api/movimientos` con un token propio.
4. La app los guarda como pendientes; el usuario elige cuenta y categoría y confirma o descarta.

### Datos
Modelo nuevo `PendingMovement`: `id`, `profileId`, `source`, `externalId`, `kind`
(`INCOME` | `EXPENSE` | `CRYPTO_BUY` | `DEPOSIT`), `amount`, `asset`, `quantity`,
`occurredAt`, `counterparty`, `status` (`PENDING` | `CONFIRMED` | `DISCARDED`).
Único por (`profileId`, `source`, `externalId`) para no duplicar.

### Seguridad
- El token vive en variables de Vercel y en Script Properties; nunca en el repositorio.
- El token solo permite crear pendientes: no lee datos ni mueve saldos.
- Validación con Zod y límite de peticiones. Confirmar exige sesión y `requireOwnership`,
  dentro de `prisma.$transaction`.
- No se guarda el cuerpo del correo.

### Etapas
1. Modelo, endpoint y pruebas.
2. Pantalla de bandeja.
3. Script de Gmail para Yappy.
4. Lulubit y vista de inversiones (incluye activos manuales, como ganado).

### Fuera de alcance
Banistmo y PagoyUso (no se encontraron correos con montos) y CMF (estado de cuenta mensual).

## Fase 32: Captura automática y alta rápida

```mermaid
graph LR
    G[Gmail: avisos del banco] --> S[Apps Script del usuario, cada 5 min]
    N[Notificaciones Android: Banistmo] --> A[App móvil]
    S --> I["/api/ingest"]
    A --> I
    W[Widget, ajustes rápidos, icono] --> A
    I --> P[Parser por banco] --> D[Deduplicar y conciliar]
    D -->|claro| M[Expense / AdditionalIncome / Transfer]
    D -->|dudoso| B[Bandeja Por revisar]
```

- **Apps Script en vez de OAuth de Gmail dentro de la app.** Corre en la cuenta del usuario con
  permiso de solo lectura y envía únicamente mensajes de remitentes bancarios permitidos,
  excluyendo los de códigos. La app no guarda credenciales de Google. Con OAuth en modo de
  prueba el token caduca a los 7 días. Si la app se abre a más usuarios, se revisa.
- **Token de ingesta** por perfil: aleatorio, guardado como hash, revocable, solo sirve para
  ingerir (no es el JWT de sesión). Rate limit y Zod en el endpoint.
- **Parsers puros** en `lib/ingest/parser.ts` (texto -> movimiento | ignorar | desconocido), con
  pruebas sobre avisos reales anonimizados.
- **Modelos nuevos:** `IngestToken`, `BankSource` (banco + terminación -> cuenta o tarjeta) e
  `ImportedTransaction` (huella única por perfil, estado, motivo y relación al movimiento creado).
- **Huella:** referencia/confirmación si existe; si no, tipo + monto + contraparte + minuto.
  Banco General manda dos correos por cada recarga y transferencia, con ids distintos, así que
  el id del correo no sirve para deduplicar.
- **Conciliación:** antes de crear, se busca un gasto del mismo monto y fecha cercana (manual o
  de suscripción); si lo hay, se propone enlazarlo en vez de duplicarlo.
- **Dinero:** importar y mover saldo va en una sola `prisma.$transaction` usando `lib/ledger.ts`.
- **Punto de partida:** se ajusta el saldo real de cada cuenta al activar y se importa desde esa
  fecha; importar historia sobre un saldo ya ajustado lo descuadraría.
- **Android nativo** (`mobile/modules/captura`): una sola cola para altas manuales y avisos de Banistmo. La
  envía un `JobService` cuando hay internet, aunque la app esté cerrada. El `NotificationListenerService`
  descarta todo lo que no venga del paquete de Banistmo y nunca envía códigos. La llave vive en un archivo
  privado de la app, fuera de las copias de seguridad: sin cifrar, porque solo permite anotar movimientos y
  leer cuentas y categorías, y se revoca desde la web.
- **Banistmo sin parser propio todavía:** no hay muestras de sus notificaciones. Las que traen monto llegan
  a "Por revisar" como formato nuevo, con monto y terminación ya leídos.
