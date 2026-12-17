'use client';

import { useState, useEffect } from 'react';
import ModalShell from '@/components/ui/ModalShell';
import { categoryChipClass } from '@/lib/category-colors';
// import { Account, CreditCard, Category } from '@prisma/client';
import { ProfileWithData } from '@/types';
import { createExpense, updateExpense } from '@/app/actions/budget';
import { getCategories } from '@/app/actions/categories';
import { toast } from 'sonner';
import { CreditCardIcon, WalletIcon, CalendarIcon, SaveIcon } from '@animateicons/react/lucide';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { SmartMoneyInput } from '@/components/shared/SmartMoneyInput';
import { useScrollLock } from '@/hooks/useScrollLock';
import { parseDateOnly, formatDateOnly } from '@/lib/dates';
import { formatMoney, formatMontoConSimbolo } from '@/lib/utils';
import { mensajeDeError } from '@/lib/error-usuario';

type Account = ProfileWithData['accounts'][number];
type CreditCard = ProfileWithData['creditCards'][number];
type Category = ProfileWithData['categories'][number];
type Expense = ProfileWithData['expenses'][number];

interface ExpenseWizardProps {
    accounts: Account[];
    creditCards: CreditCard[];
    categories: Category[];
    profileId: number;
    onClose: () => void;
    onSuccess: () => void;
    onInit?: () => void;
    initialData?: Partial<Expense> | null; // New prop for editing
    isEditing?: boolean;
    recentNames?: string[];
}

export default function ExpenseWizard({
    accounts,
    creditCards,
    categories,
    profileId,
    onClose,
    onSuccess,
    onInit,
    initialData,
    isEditing = false,
    recentNames = []
}: ExpenseWizardProps) {
    const [step, setStep] = useState(isEditing ? 2 : 1); // Skip to step 2 if editing

    // Estado del Formulario
    const [categoryId, setCategoryId] = useState<number | null>(null);
    const [amount, setAmount] = useState('');
    const [name, setName] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CREDIT'>('CASH');
    const [accountId, setAccountId] = useState<string>('');
    const [cardId, setCardId] = useState<string>('');
    const [date, setDate] = useState<string>(() => formatDateOnly(new Date()));
    const [isRecurring, setIsRecurring] = useState(false);
    const [recurrenceType, setRecurrenceType] = useState('MONTHLY');
    const [graceDays, setGraceDays] = useState('');
    const [autoCharge, setAutoCharge] = useState(true);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [isProjected, setIsProjected] = useState(false);

    // Filtered name suggestions
    const filteredNames = name.length > 0
        ? recentNames.filter(n => n.toLowerCase().includes(name.toLowerCase()) && n.toLowerCase() !== name.toLowerCase()).slice(0, 5)
        : recentNames.slice(0, 5);

    // Load Initial Data
    useEffect(() => {
        if (isEditing && initialData) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- carga los valores del gasto a editar una sola vez al abrir el wizard
            setAmount(initialData.amount?.toString() ?? '');
            setName(initialData.name ?? '');
            setCategoryId(initialData.categoryId || null);
            setDate(initialData.createdAt ? formatDateOnly(initialData.createdAt) : formatDateOnly(new Date()));
            setIsRecurring(initialData.isRecurring || false);
            setRecurrenceType(initialData.recurrenceType || 'MONTHLY');
            setGraceDays(initialData.graceDays != null ? initialData.graceDays.toString() : '');
            setAutoCharge(initialData.autoCharge ?? true);
            setIsProjected(initialData.isProjected || false);

            if (initialData.linkedCardId) {
                setPaymentMethod('CREDIT');
                setCardId(initialData.linkedCardId.toString());
            } else if (initialData.accountId) {
                setPaymentMethod('CASH');
                setAccountId(initialData.accountId.toString());
            }
        }
    }, [isEditing, initialData]);

    // Carga Inicial (Si las categorías son válidas pero la lista local está vacía)
    useEffect(() => {
        if (categories.length === 0) {
            getCategories(profileId).then((cats) => {
                if (cats.length > 0 && onInit) {
                    onInit();
                }
            });
        }
    }, [categories.length, profileId, onInit]);

    useScrollLock(true);

    // Manejadores
    const handleCategorySelect = (catId: number) => {
        setCategoryId(catId);
        setStep(2);
    };

    const handleSave = async () => {
        const val = parseFloat(amount);
        if (!name || isNaN(val) || val <= 0 || !categoryId) {
            toast.error("Por favor completa los campos obligatorios");
            return;
        }

        // Validaciones Financieras
        // Skip balance check on edit if amount didn't increase significantly? Or simpler: warn but allow.
        // For simplicity, we keep checks but maybe less strict or just warn.

        if (paymentMethod === 'CASH') {
            if (!accountId) {
                toast.error("Selecciona una cuenta de origen");
                return;
            }
            // Logic to check balance? If editing, we revert old amount first. 
            // Checking strictly is tricky without knowing old impact precisely here.
            // We just let backend handle negatives or simple check.
        }

        if (paymentMethod === 'CREDIT') {
            if (!cardId) {
                toast.error("Selecciona la tarjeta utilizada");
                return;
            }
        }

        // Buscar nombre de categoría para compatibilidad con versiones anteriores
        const selectedCat = categories.find(c => c.id === categoryId);

        const payload = {
            name,
            amount: val,
            category: selectedCat?.name || "Gasto",
            categoryId: categoryId,
            profileId,
            dueDate: isRecurring ? parseDateOnly(date).getUTCDate() : null,
            graceDays: isRecurring && graceDays ? parseInt(graceDays, 10) : null,
            isRecurring,
            isOneTime: !isRecurring,
            recurrenceType: isRecurring ? recurrenceType : 'MONTHLY',
            autoCharge: isRecurring ? autoCharge : true,
            paymentMethod,
            accountId: paymentMethod === 'CASH' ? Number(accountId) : null,
            linkedCardId: paymentMethod === 'CREDIT' ? Number(cardId) : null,
            date: parseDateOnly(date),
            isProjected: !isRecurring && isProjected,
        };

        try {
            if (isEditing && initialData?.id) {
                await updateExpense(initialData.id, payload);
                toast.success("Gasto actualizado con éxito");
            } else {
                await createExpense(payload);
                toast.success("Gasto registrado con éxito");
            }
            onSuccess();
        } catch (error) {
            console.error(error);
            // El mensaje real (fondos insuficientes, cuenta bloqueada,
            // suscripción duplicada, etc.) se perdía detrás de un texto
            // genérico — reportado en vivo tras un caso de suscripciones
            // duplicadas donde el usuario necesitaba ver justo ese mensaje.
            const mensaje = mensajeDeError(error, "Hubo un error al guardar el gasto");
            toast.error(mensaje);
        }
    };

    // Helper eliminado, usando componente CategoryIcon directamente

    // Pasos de Renderizado
    const renderStep1_Categories = () => (
        <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-1">
                {categories.filter(cat => cat.type !== 'SAVING').map(cat => (
                    <button
                        key={cat.id}
                        onClick={() => handleCategorySelect(cat.id)}
                        className="min-h-24 p-4 rounded-3xl border border-zinc-200 dark:border-zinc-800 hover:border-indigo-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors group flex flex-col items-center justify-center gap-2.5"
                    >
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center group-hover:scale-105 transition-transform ${categoryChipClass(cat.color)}`}>
                            <CategoryIcon iconName={cat.icon} size={24} />
                        </div>
                        <span className="font-bold text-sm text-center text-zinc-800 dark:text-zinc-200 break-words">{cat.name}</span>
                    </button>
                ))}
            </div>

            {/* Fallback si no hay categorías */}
            {categories.length === 0 && (
                <div className="text-center text-zinc-500 py-10">
                    <p>Cargando categorías...</p>
                </div>
            )}
        </div>
    );

    const renderStep2_Details = () => (
        <div className="space-y-6 animate-in slide-in-from-right-8 duration-300">
            <div className="flex items-center justify-between">
                <button
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-2 min-h-11 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-bold text-sm px-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                    ← Volver
                </button>
                <div className="flex items-center gap-2 bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 rounded-full min-w-0">
                    {(() => {
                        const cat = categories.find(c => c.id === categoryId);
                        if (!cat) return null;
                        return (
                            <>
                                <span className={cat.color}><CategoryIcon iconName={cat.icon} size={18} /></span>
                                <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">{cat.name}</span>
                            </>
                        );
                    })()}
                </div>
            </div>

            {isEditing && isProjected && (
                <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-2xl px-5 py-3 text-center">
                    <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                        Esto es una proyección: aún no ha descontado el saldo. Para confirmarlo como pagado, usa el botón &quot;Confirmar&quot; en la lista de gastos.
                    </p>
                </div>
            )}

            {/* Input Principal */}
            <div className="text-center space-y-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">Monto del Gasto</label>
                <div className="relative inline-block w-full max-w-[280px]">
                    <SmartMoneyInput aria-label="Monto del gasto"
                        value={amount}
                        onMoneyChange={setAmount}
                        autoFocus
                        className="w-full bg-transparent text-center text-5xl md:text-7xl font-black tracking-tighter outline-none placeholder-zinc-200 dark:placeholder-zinc-800 focus:placeholder-zinc-100 transition-all border-b-2 border-transparent focus:border-zinc-200 dark:focus:border-zinc-800 pb-2 text-zinc-900 dark:text-white"
                        placeholder="0.00"
                    />
                    <span className="absolute -left-4 md:-left-6 top-1/2 -translate-y-1/2 text-2xl md:text-3xl font-bold text-zinc-300 select-none">$</span>
                </div>
            </div>

            {/* Cuadrícula de Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-4">
                    <div className="relative">
                        <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-2 pl-1">Descripción</label>
                        <input aria-label="Descripción"
                            type="text"
                            value={name} maxLength={200}
                            onChange={e => { setName(e.target.value); setShowSuggestions(true); }}
                            onFocus={() => setShowSuggestions(true)}
                            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                            className="w-full bg-zinc-50 dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800 rounded-2xl px-5 py-4 font-bold outline-none focus:ring-2 ring-purple-500/50 transition-all"
                            placeholder="¿En qué gastaste?"
                        />
                        {showSuggestions && filteredNames.length > 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-lg overflow-hidden">
                                {filteredNames.map((suggestion, i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        onMouseDown={() => { setName(suggestion); setShowSuggestions(false); }}
                                        className="w-full text-left px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-purple-50 dark:hover:bg-purple-500/10 transition-colors flex items-center gap-2"
                                    >
                                        <span className="text-zinc-600 dark:text-zinc-300">↩</span> {suggestion}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-4">
                    {/* Selector de Método de Pago */}
                    <div>
                        <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-2 pl-1">Método de Pago</label>
                        <div className="flex bg-zinc-100 dark:bg-zinc-900 p-1 rounded-2xl">
                            <button
                                onClick={() => setPaymentMethod('CASH')}
                                className={`flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 font-bold text-sm transition-all ${paymentMethod === 'CASH' ? 'bg-white dark:bg-zinc-800 shadow-sm text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-600'}`}
                            >
                                <WalletIcon className="w-4 h-4" />
                                Efectivo/Débito
                            </button>
                            <button
                                onClick={() => setPaymentMethod('CREDIT')}
                                className={`flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 font-bold text-sm transition-all ${paymentMethod === 'CREDIT' ? 'bg-white dark:bg-zinc-800 shadow-sm text-purple-600 dark:text-purple-400' : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-600'}`}
                            >
                                <CreditCardIcon className="w-4 h-4" />
                                Crédito
                            </button>
                        </div>
                    </div>

                    {/* Selección Dinámica de Cuenta/Tarjeta */}
                    <div>
                        {paymentMethod === 'CASH' ? (
                            <div className="animate-in fade-in slide-in-from-right-4">
                                <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-2 pl-1">Cuenta de Origen</label>
                                <select aria-label="Cuenta de Origen"
                                    value={accountId}
                                    onChange={e => setAccountId(e.target.value)}
                                    className="w-full bg-zinc-50 dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800 rounded-2xl px-5 py-4 font-bold outline-none focus:ring-2 ring-emerald-500/50 appearance-none text-zinc-800 dark:text-zinc-200 transition-all"
                                >
                                    <option value="" disabled>Seleccionar Cuenta...</option>
                                    {accounts.filter(acc => acc.purpose !== 'SAVINGS').map(acc => (
                                        <option key={acc.id} value={acc.id}>{acc.name} ({formatMontoConSimbolo(acc.balance, acc.symbol)})</option>
                                    ))}
                                </select>
                            </div>
                        ) : (
                            <div className="animate-in fade-in slide-in-from-right-4">
                                <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-2 pl-1">Tarjeta de Crédito</label>
                                <select aria-label="Tarjeta de Crédito"
                                    value={cardId}
                                    onChange={e => setCardId(e.target.value)}
                                    className="w-full bg-zinc-50 dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800 rounded-2xl px-5 py-4 font-bold outline-none focus:ring-2 ring-purple-500/50 appearance-none text-zinc-800 dark:text-zinc-200 transition-all"
                                >
                                    <option value="" disabled>Seleccionar Tarjeta...</option>
                                    {creditCards.map(card => (
                                        <option key={card.id} value={card.id}>{card.name} (Disp: {formatMoney(card.limit - card.balance - (card.balance * ((card.insuranceRate || 0.25) / 100)))})</option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Fecha y Recurrencia - Sección destacada */}
            <div className="bg-zinc-50 dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 space-y-4">
                <div>
                    <label className="flex items-center gap-2 text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-3 pl-1">
                        <CalendarIcon className="w-4 h-4" />
                        Fecha del Gasto
                    </label>
                    <input aria-label="Fecha del Gasto"
                        type="date"
                        value={date}
                        onChange={e => setDate(e.target.value)}
                        className="w-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl px-5 py-4 font-bold text-base text-zinc-800 dark:text-zinc-200 outline-none focus:ring-2 ring-purple-500/50 transition-all"
                    />
                </div>

                {!isProjected && (
                    <div className="flex items-center justify-between bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl px-5 py-4">
                        <div className="flex flex-col">
                            <span className="font-bold text-sm text-zinc-800 dark:text-zinc-200">Gasto recurrente</span>
                            <span className="text-xs text-zinc-600 dark:text-zinc-300">Se repite automáticamente</span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={isRecurring}
                            aria-label="Gasto recurrente"
                            onClick={() => setIsRecurring(!isRecurring)}
                            className={`w-14 h-8 rounded-full transition-colors relative shrink-0 ${isRecurring ? 'bg-purple-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                        >
                            <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-transform shadow-sm ${isRecurring ? 'left-7' : 'left-1'}`} />
                        </button>
                    </div>
                )}

                {!isRecurring && !isEditing && (
                    <div className="flex items-center justify-between bg-white dark:bg-zinc-800 border border-amber-200 dark:border-amber-500/30 rounded-2xl px-5 py-4">
                        <div className="flex flex-col pr-4">
                            <span className="font-bold text-sm text-zinc-800 dark:text-zinc-200">Es una proyección</span>
                            <span className="text-xs text-zinc-600 dark:text-zinc-300">Aún no ha pasado: no descuenta el saldo hasta que lo confirmes.</span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={isProjected}
                            aria-label="Es una proyección"
                            onClick={() => setIsProjected(!isProjected)}
                            className={`w-14 h-8 rounded-full transition-colors relative shrink-0 ${isProjected ? 'bg-amber-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                        >
                            <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-transform shadow-sm ${isProjected ? 'left-7' : 'left-1'}`} />
                        </button>
                    </div>
                )}

                {isRecurring && (
                    <div className="bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl px-5 py-4">
                        <span className="font-bold text-sm text-zinc-800 dark:text-zinc-200 block mb-3">Frecuencia</span>
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { value: 'MONTHLY', label: 'Mensual' },
                                { value: 'ANNUAL', label: 'Anual' },
                            ].map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setRecurrenceType(opt.value)}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                                        recurrenceType === opt.value
                                            ? 'bg-purple-500 text-white shadow-sm'
                                            : 'bg-zinc-100 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-600'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center justify-between mt-4 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-4 py-3">
                            <div className="flex flex-col pr-3">
                                <span className="font-bold text-sm text-zinc-800 dark:text-zinc-200">Cobro automático</span>
                                <span className="text-xs text-zinc-600 dark:text-zinc-300">
                                    {autoCharge ? 'Se descuenta solo el día de cobro (débito directo).' : 'No se descuenta sola: se descuenta cuando tú marques "Pagado" en Suscripciones.'}
                                </span>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={autoCharge}
                                aria-label="Cobro automático"
                                onClick={() => setAutoCharge(!autoCharge)}
                                className={`w-14 h-8 rounded-full transition-colors relative shrink-0 ${autoCharge ? 'bg-purple-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                            >
                                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-transform shadow-sm ${autoCharge ? 'left-7' : 'left-1'}`} />
                            </button>
                        </div>

                        <div className="mt-4">
                            <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-2">
                                Días de gracia (opcional)
                            </label>
                            <input aria-label="Días de gracia (opcional)"
                                type="number" inputMode="numeric"
                                min={0}
                                max={60}
                                value={graceDays}
                                onChange={e => setGraceDays(e.target.value)}
                                placeholder="Ej. 16 (ej. factura de datos: cobra el 22, pagas hasta el 7-9)"
                                className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 ring-purple-500/50 transition-all"
                            />
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-1.5">
                                Días extra para pagar sin que se marque como vencido. Déjalo vacío si se cobra directo (ej. Netflix).
                            </p>
                        </div>
                    </div>
                )}
            </div>

            <div className="pt-2 flex justify-end">
                <button
                    onClick={handleSave}
                    className="w-full md:w-auto md:max-w-[240px] bg-indigo-600 dark:bg-white text-white dark:text-black py-4 rounded-2xl font-black text-lg hover:scale-105 active:scale-95 transition-all shadow-xl flex items-center justify-center gap-2"
                >
                    <SaveIcon className="w-5 h-5" />
                    {!isEditing && isProjected ? 'Guardar Proyección' : 'Guardar'}
                </button>
            </div>
        </div>
    );

    return (
        <ModalShell
            onClose={onClose}
            title={step === 1 ? '¿Qué estás pagando?' : (isEditing ? 'Editar gasto' : 'Nuevo gasto')}
            maxWidthClass="sm:max-w-2xl"
        >
            {step === 1 && renderStep1_Categories()}
            {step === 2 && renderStep2_Details()}
        </ModalShell>
    );
}
