import { z } from 'zod';
import { MONTO_MAXIMO } from '@/lib/montos';
import { errorDeFechaDeMovimiento } from '@/lib/dates';

// Mensajes por defecto de zod en español. Sin esto, un error sin texto propio
// (p. ej. un monto enviado como texto a la API móvil) llegaba al usuario como
// "Invalid input: expected number, received string".
z.config(z.locales.es());

export const accountSchema = z.object({
    name: z.string().min(1, 'Nombre requerido').max(100),
    type: z.enum(['BANK', 'CASH', 'WALLET', 'SAVINGS']),
    balance: z.number().min(0, 'Saldo no puede ser negativo').max(999999999),
    profileId: z.number().int().positive(),
    lockDate: z.date().optional(),
    purpose: z.enum(['SPENDING', 'SAVINGS']).default('SPENDING'),
    symbol: z.string().max(10).optional(),
});

export const expenseSchema = z.object({
    name: z.string().min(1, 'Nombre requerido').max(200),
    amount: z.number().positive('Monto debe ser positivo').max(999999999),
    category: z.string().min(1),
    profileId: z.number().int().positive(),
    dueDate: z.number().int().min(1).max(31).optional(),
    graceDays: z.number().int().min(0).max(60).optional(),
    isRecurring: z.boolean().optional(),
    isOneTime: z.boolean().optional(),
    recurrenceType: z.string().optional(),
    paymentMethod: z.string().optional(),
    linkedCardId: z.number().int().positive().optional(),
    accountId: z.number().int().positive().optional(),
    categoryId: z.number().int().positive().optional(),
    date: z.union([z.date(), z.string()]).optional(),
});

export const goalSchema = z.object({
    name: z.string().min(1, 'Nombre requerido').max(100),
    targetAmount: z.number().positive('Monto debe ser positivo').max(999999999),
    deadline: z.date().optional(),
    profileId: z.number().int().positive(),
    type: z.enum(['VARIABLE', 'FIXED']).default('VARIABLE'),
    frequency: z.string().optional(),
    contributionAmount: z.number().positive().optional(),
    priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('MEDIUM'),
    category: z.string().optional(),
    notes: z.string().max(500).optional(),
    sourceAccountId: z.number().int().positive().optional(),
    destinationAccountId: z.number().int().positive().optional(),
});

export const transferSchema = z.object({
    amount: z.number().positive('Monto debe ser positivo').max(999999999),
    sourceAccountId: z.number().int().positive(),
    destinationAccountId: z.number().int().positive(),
    description: z.string().max(200).optional(),
    exchangeRate: z.number().positive().optional(),
    sourceAmount: z.number().positive().optional(),
    destAmount: z.number().positive().optional(),
});

export const creditCardSchema = z.object({
    name: z.string().min(1, 'Nombre requerido').max(100),
    limit: z.number().positive('Límite debe ser positivo').max(999999999),
    cutoffDay: z.number().int().min(1).max(31),
    paymentDay: z.number().int().min(1).max(31),
    profileId: z.number().int().positive(),
    interestRate: z.number().min(0).max(100).optional(),
    insuranceRate: z.number().min(0).max(100).optional(),
    itbmsRate: z.number().min(0).max(100).optional(),
    minPaymentFloor: z.number().min(0).optional(),
    annualFee: z.number().min(0).optional(),
    annualFeeMonth: z.number().int().min(1).max(12).optional(),
    bank: z.string().max(100).optional(),
    initialBalance: z.number().min(0).optional(),
});

export const loanSchema = z.object({
    name: z.string().min(1, 'Nombre requerido').max(100),
    lender: z.string().min(1, 'Prestamista requerido').max(100),
    type: z.string().min(1),
    totalAmount: z.number().positive('Monto debe ser positivo').max(999999999),
    currentBalance: z.number().min(0).max(999999999),
    interestRate: z.number().min(0).max(100).optional(),
    termMonths: z.number().int().positive().optional(),
    monthlyPayment: z.number().positive().optional(),
    paymentDay: z.number().int().min(1).max(31).optional(),
    isAutomatic: z.boolean().default(false),
    profileId: z.number().int().positive(),
    startDate: z.date().optional(),
});

export const authSchema = z.object({
    email: z.string().email('Correo inválido'),
    password: z.string().min(8, 'Mínimo 8 caracteres').regex(/[A-Z]/, 'Debe contener al menos 1 mayúscula').regex(/[a-z]/, 'Debe contener al menos 1 minúscula').regex(/[0-9]/, 'Debe contener al menos 1 número')
        // bcrypt solo mira los primeros 72 bytes: dos frases largas que solo
        // difieren al final serían la misma contraseña. Mejor decirlo.
        .refine((p) => new TextEncoder().encode(p).length <= 72, 'Máximo 72 caracteres'),
    name: z.string().min(1, 'Nombre requerido').max(100, 'El nombre admite como máximo 100 caracteres').optional(),
});

/**
 * Canje de código de acceso (estrenar perfil o recuperar el acceso). Antes
 * no validaba nada: se podía fijar "a" como contraseña o un correo mal
 * escrito, saltándose la política que sí exigen el registro y el cambio de
 * contraseña desde Ajustes.
 */
export const claimSchema = authSchema.pick({ email: true, password: true });

export const loginSchema = z.object({
    email: z.string().email('Correo inválido'),
    password: z.string().min(1, 'Contraseña requerida'),
});

// ─── API móvil (widget de alta rápida) ─────────────────────────────────────

export const quickExpenseSchema = z.object({
    amount: z.number().positive('Monto debe ser positivo').max(MONTO_MAXIMO, 'El monto es demasiado alto (máximo $99,999,999.99)'),
    name: z.string().trim().min(1).max(200).optional(),
    accountId: z.number().int().positive().optional(),
    categoryId: z.number().int().positive().optional(),
});

export const quickIncomeSchema = z.object({
    amount: z.number().positive('Monto debe ser positivo').max(MONTO_MAXIMO, 'El monto es demasiado alto (máximo $99,999,999.99)'),
    name: z.string().trim().min(1).max(200).optional(),
    accountId: z.number().int().positive().optional(),
});

// ─── Entrada de movimientos (script de Gmail y app Android) ────────────────

const fechaDeMovimiento = z.iso.datetime({ offset: true, error: 'Fecha inválida' })
    .refine((f) => errorDeFechaDeMovimiento(f) === null, 'Fecha inválida');

export const ingestSchema = z.object({
    items: z.array(z.discriminatedUnion('type', [
        z.object({
            type: z.literal('message'),
            channel: z.enum(['CORREO', 'NOTIFICACION']),
            externalId: z.string().min(1).max(200),
            sender: z.string().min(1).max(200),
            title: z.string().max(300),
            text: z.string().max(10000),
            occurredAt: fechaDeMovimiento,
        }),
        z.object({
            type: z.literal('manual'),
            clientId: z.string().min(8).max(100),
            kind: z.enum(['GASTO', 'INGRESO']),
            amount: z.number().min(0.01, 'Monto debe ser positivo').max(MONTO_MAXIMO, 'El monto es demasiado alto (máximo $99,999,999.99)'),
            name: z.string().trim().max(200).optional(),
            accountId: z.number().int().positive().optional(),
            categoryId: z.number().int().positive().optional(),
            occurredAt: fechaDeMovimiento,
        }),
    ])).min(1).max(50),
});

export const decisionSchema = z.object({
    accion: z.enum(['REGISTRAR', 'ENLAZAR', 'SUSCRIPCION', 'IGNORAR']),
    tipo: z.enum(['GASTO', 'INGRESO']).optional(),
    accountId: z.number().int().positive().optional(),
    creditCardId: z.number().int().positive().optional(),
    categoryId: z.number().int().positive().optional(),
    nombre: z.string().trim().max(120, 'El nombre admite como máximo 120 caracteres').optional(),
});

export const enlaceSchema = z.object({
    bank: z.enum(['BANCO_GENERAL', 'YAPPY', 'BANISTMO']),
    last4: z.string().regex(/^(\d{4})?$/, 'La terminación son 4 números'),
    accountId: z.number().int().positive().optional(),
    creditCardId: z.number().int().positive().optional(),
}).refine((d) => d.accountId || d.creditCardId, 'Elige una cuenta o tarjeta');

/**
 * Salario (crear y editar). Antes el servidor no validaba nada: un bruto,
 * bono o días faltados negativos —o NaN— llegaban al cálculo, y el neto se
 * sumaba a la cuenta. Los límites salen de las columnas Decimal(10,2).
 */
export const salarySchema = z.object({
    grossVal: z.number().finite('Salario inválido').min(0, 'El salario no puede ser negativo').max(99999999, 'Salario demasiado alto'),
    bonus: z.number().finite('Bono inválido').min(0, 'El bono no puede ser negativo').max(99999999, 'Bono demasiado alto'),
    frequency: z.enum(['monthly', 'biweekly']),
    absentDays: z.number().int('Los días faltados deben ser un número entero').min(0, 'Los días faltados no pueden ser negativos'),
    paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de pago inválida')
        // El formato no basta: "2026-13-01", "2026-02-31" (JS lo convierte en
        // 3 de marzo sin avisar) o un año "0202" también lo cumplen.
        .refine((f) => {
            const d = new Date(`${f}T12:00:00Z`);
            return errorDeFechaDeMovimiento(d) === null && d.toISOString().slice(0, 10) === f;
        }, 'Fecha de pago inválida: revisa el día y el año (entre 2000 y 2100)'),
}).refine(
    d => d.absentDays <= (d.frequency === 'biweekly' ? 15 : 30),
    { message: 'Hay más días faltados que días en el período', path: ['absentDays'] },
);

export function validate<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; error: string } {
    const result = schema.safeParse(data);
    if (result.success) return { success: true, data: result.data };
    return { success: false, error: result.error.issues.map(e => e.message).join(', ') };
}
