'use client';
import ModalShell from '@/components/ui/ModalShell';
import { btnPrimary } from '@/components/ui/styles';

import { useState } from 'react';
import { toast } from 'sonner';
import { BANK_PRESETS, BANK_OPTIONS } from '@/lib/credit-card-presets';
import { ChevronLeftIcon, ChevronRightIcon, CheckIcon } from '@animateicons/react/lucide';
import { useScrollLock } from '@/hooks/useScrollLock';
import { SmartMoneyInput } from '@/components/shared/SmartMoneyInput';
import { CreateCreditCardInput } from '@/app/actions/budget';
import { mensajeDeError } from '@/lib/error-usuario';

interface CreditCardWizardProps {
    profileId: number;
    onClose: () => void;
    onSuccess: () => void;
    onCreate: (data: CreateCreditCardInput) => Promise<unknown>;
    onUpdate?: (id: number, data: Partial<CreateCreditCardInput>) => Promise<unknown>;
    editingCard?: {
        id: number;
        name: string;
        limit: number;
        balance: number;
        cutoffDay: number;
        paymentDay: number;
        interestRate: number;
        insuranceRate?: number;
        annualFee?: number;
        annualFeeMonth?: number | null;
        bank?: string | null;
        itbmsRate?: number;
        minPaymentFloor?: number;
        minPaymentPercentage?: number;
        lateFee?: number;
    };
}

export default function CreditCardWizard({ profileId, onClose, onSuccess, onCreate, onUpdate, editingCard }: CreditCardWizardProps) {
    // Al editar ya se conoce el banco/nombre: se salta directo al detalle.
    const [step, setStep] = useState(editingCard ? 2 : 1);
    const [loading, setLoading] = useState(false);

    // Step 1
    const [bank, setBank] = useState(editingCard?.bank || '');
    const [name, setName] = useState(editingCard?.name || '');

    // Step 2
    const [limit, setLimit] = useState(editingCard?.limit.toString() || '');
    const [balance, setBalance] = useState(editingCard?.balance.toString() || '');
    const [interestRate, setInterestRate] = useState(editingCard?.interestRate.toString() || '');
    const [cutoffDay, setCutoffDay] = useState(editingCard?.cutoffDay.toString() || '');
    const [paymentDay, setPaymentDay] = useState(editingCard?.paymentDay.toString() || '');
    const [hasAnnualFee, setHasAnnualFee] = useState(!!editingCard?.annualFee);
    const [annualFee, setAnnualFee] = useState(editingCard?.annualFee?.toString() || '');
    const [annualFeeMonth, setAnnualFeeMonth] = useState(editingCard?.annualFeeMonth?.toString() || '');
    const [insuranceRate, setInsuranceRate] = useState(editingCard?.insuranceRate?.toString() ?? '0.25');
    const [itbmsRate, setItbmsRate] = useState(editingCard?.itbmsRate?.toString() ?? '0.07');
    const [minPaymentFloor, setMinPaymentFloor] = useState(editingCard?.minPaymentFloor?.toString() ?? '0');
    const [minPaymentPercentage, setMinPaymentPercentage] = useState(editingCard?.minPaymentPercentage?.toString() ?? '3.0');
    const [lateFee, setLateFee] = useState(editingCard?.lateFee?.toString() ?? '25');

    useScrollLock(true);

    // Autocompletar SOLO cuando el usuario elige un banco a mano — nunca al
    // montar el componente, para no pisar los valores reales de una tarjeta
    // que ya se está editando con los del preset del banco.
    const handleBankChange = (newBank: string) => {
        setBank(newBank);
        const preset = newBank ? BANK_PRESETS[newBank] : null;
        if (preset) {
            setInterestRate(preset.interestRate.toString());
            setAnnualFee(preset.annualFee.toString());
            setHasAnnualFee(preset.annualFee > 0);
            setInsuranceRate(preset.insuranceRate.toString());
            setItbmsRate(preset.itbmsRate.toString());
            setMinPaymentFloor(preset.minPaymentFloor.toString());
            setMinPaymentPercentage(preset.minPaymentPercentage.toString());
            setLateFee(preset.lateFee.toString());
        }
    };

    const getPreset = () => bank ? BANK_PRESETS[bank] : null;

    const getDisplayName = () => {
        if (name.trim()) return name.trim();
        if (bank && BANK_PRESETS[bank]) return BANK_PRESETS[bank].label;
        return 'Mi Tarjeta';
    };

    const handleCreate = async () => {
        setLoading(true);
        try {
            const data = {
                name: getDisplayName(),
                limit: parseFloat(limit) || 0,
                initialBalance: parseFloat(balance) || 0,
                interestRate: parseFloat(interestRate) || 0,
                insuranceRate: parseFloat(insuranceRate) || 0.25,
                itbmsRate: parseFloat(itbmsRate) || 0.07,
                minPaymentFloor: parseFloat(minPaymentFloor) || 0,
                minPaymentPercentage: parseFloat(minPaymentPercentage) || 3.0,
                lateFee: parseFloat(lateFee) || 0,
                cutoffDay: parseInt(cutoffDay) || 1,
                paymentDay: parseInt(paymentDay) || 1,
                annualFee: hasAnnualFee ? (parseFloat(annualFee) || 0) : null,
                annualFeeMonth: hasAnnualFee ? (parseInt(annualFeeMonth) || null) : null,
                bank: bank || null,
                profileId,
            };
            
            if (editingCard && onUpdate) {
                await onUpdate(editingCard.id, data);
            } else {
                await onCreate(data);
            }
            onSuccess();
            onClose();
        } catch (error) {
            toast.error(mensajeDeError(error, 'Error al guardar la tarjeta'));
        } finally {
            setLoading(false);
        }
    };

    // Step 1: Bank and Name
    if (step === 1) {
        return (
            <ModalShell
                onClose={onClose}
                title={editingCard ? 'Editar tarjeta de crédito' : 'Nueva tarjeta de crédito'}
                subtitle="Paso 1 de 2"
                maxWidthClass="sm:max-w-md"
                footer={<>
                        <button
                            onClick={() => setStep(2)}
                            disabled={!bank}
                            className={`${btnPrimary} w-full min-h-12 text-base`}
                        >
                            Siguiente
                            <ChevronRightIcon className="w-4 h-4" />
                        </button>
                </>}
            >
                    <div className="space-y-4">
                        {/* Bank select */}
                        <div>
                            <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Banco emisor</label>
                            <select aria-label="Banco emisor"
                                value={bank}
                                onChange={(e) => handleBankChange(e.target.value)}
                                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl p-4 font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                            >
                                <option value="">Seleccionar banco...</option>
                                {BANK_OPTIONS.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>

                        {/* Name */}
                        <div>
                            <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Nombre (opcional)</label>
                            <input aria-label="Nombre (opcional)"
                                type="text"
                                value={name} maxLength={100}
                                onChange={(e) => setName(e.target.value)}
                                placeholder={bank ? BANK_PRESETS[bank]?.label : 'Mi Tarjeta'}
                                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl p-4 font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500 placeholder:text-zinc-400"
                            />
                            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">Si lo dejas vacío, usaremos el nombre del banco</p>
                        </div>
                    </div>
            </ModalShell>
        );
    }

    // Step 2: Details
    return (
        <ModalShell
            onClose={onClose}
            title={getDisplayName()}
            subtitle={<>Paso 2 de 2{bank && BANK_PRESETS[bank]?.label ? ` · ${BANK_PRESETS[bank]?.label}` : ''}</>}
            maxWidthClass="sm:max-w-md"
            footer={<>
                    <button
                        onClick={handleCreate}
                        disabled={!limit || loading}
                        className={`${btnPrimary} w-full min-h-12 text-base`}
                    >
                        {loading ? (
                            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <>
                                <CheckIcon className="w-4 h-4" />
                                {editingCard ? 'Guardar Cambios' : 'Crear Tarjeta'}
                            </>
                        )}
                    </button>
            </>}
        >
                <button
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 min-h-11 px-3 -ml-3 mb-2 rounded-xl text-sm font-bold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                    <ChevronLeftIcon className="w-4 h-4" />
                    Volver
                </button>
                <div className="space-y-5">
                    {/* Montos */}
                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Límite de crédito</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">$</span>
                            <SmartMoneyInput aria-label="Límite de crédito"
                                value={limit}
                                onMoneyChange={setLimit}
                                placeholder={getPreset() ? '500.00' : '0.00'}
                                className="w-full pl-8 pr-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Saldo actual (deuda anterior)</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">$</span>
                            <SmartMoneyInput aria-label="Saldo actual (deuda anterior)"
                                value={balance}
                                onMoneyChange={setBalance}
                                placeholder={getPreset() ? '172.50' : '0.00'}
                                className="w-full pl-8 pr-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                            />
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">Lo que debes actualmente en esta tarjeta</p>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Tasa de interés mensual</label>
                        <div className="relative">
                            <input aria-label="Tasa de interés mensual"
                                type="number" inputMode="decimal"
                                value={interestRate}
                                onChange={(e) => setInterestRate(e.target.value)}
                                placeholder={getPreset()?.interestRate.toString() || '2.00'}
                                step="0.01"
                                className="w-full pl-4 pr-8 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">%</span>
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">En tu estado de cuenta: &quot;Tasa de interés nominal mensual&quot;</p>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Tasa desgravamen mensual</label>
                        <div className="relative">
                            <input aria-label="Tasa desgravamen mensual"
                                type="number" inputMode="decimal"
                                value={insuranceRate}
                                onChange={(e) => setInsuranceRate(e.target.value)}
                                placeholder={getPreset()?.insuranceRate.toString() || '0.25'}
                                step="0.001"
                                className="w-full pl-4 pr-8 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">%</span>
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">Seguro de desgravamen (0.2% - 0.33%)</p>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Cargo por mora</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">$</span>
                            <SmartMoneyInput aria-label="Cargo por mora"
                                value={lateFee}
                                onMoneyChange={setLateFee}
                                placeholder={getPreset() ? getPreset()!.lateFee.toString() : '25.00'}
                                className="w-full pl-8 pr-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                            />
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">Lo que cobra el banco si el pago llega tarde</p>
                    </div>

                    {/* Fechas */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Día de corte</label>
                            <input aria-label="Día de corte"
                                type="number" inputMode="numeric"
                                value={cutoffDay}
                                onChange={(e) => setCutoffDay(e.target.value)}
                                placeholder="22"
                                min="1"
                                max="31"
                                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Día límite de pago</label>
                            <input aria-label="Día límite de pago"
                                type="number" inputMode="numeric"
                                value={paymentDay}
                                onChange={(e) => setPaymentDay(e.target.value)}
                                placeholder="18"
                                min="1"
                                max="31"
                                className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                            />
                        </div>
                    </div>

                    {/* Membresía */}
                    <div>
                        <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-3 block">¿Cobra membresía anual?</label>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setHasAnnualFee(false)}
                                className={`flex-1 py-3 rounded-xl font-bold border-2 transition-all ${
                                    !hasAnnualFee
                                        ? 'border-zinc-900 dark:border-white bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-500'
                                }`}
                            >
                                No cobra
                            </button>
                            <button
                                onClick={() => setHasAnnualFee(true)}
                                className={`flex-1 py-3 rounded-xl font-bold border-2 transition-all ${
                                    hasAnnualFee
                                        ? 'border-zinc-900 dark:border-white bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-500'
                                }`}
                            >
                                Sí cobra
                            </button>
                        </div>
                    </div>

                    {hasAnnualFee && (
                        <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div>
                                <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Monto anual</label>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">$</span>
                                    <SmartMoneyInput aria-label="Monto anual"
                                        value={annualFee}
                                        onMoneyChange={setAnnualFee}
                                        placeholder={getPreset()?.annualFee ? getPreset()!.annualFee.toString() : '40.00'}
                                        className="w-full pl-8 pr-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-2 block">Mes de cobro</label>
                                <input aria-label="Mes de cobro"
                                    type="number" inputMode="numeric"
                                    value={annualFeeMonth}
                                    onChange={(e) => setAnnualFeeMonth(e.target.value)}
                                    placeholder="3"
                                    min="1"
                                    max="12"
                                    className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl font-bold text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                                />
                            </div>
                        </div>
                    )}
                </div>
        </ModalShell>
    );
}
