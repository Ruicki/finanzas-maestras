import { useState } from 'react';
import { ProfileWithData } from '@/types';

type AdditionalIncome = ProfileWithData['incomes'][number];
type Salary = ProfileWithData['salaries'][number];
type Account = ProfileWithData['accounts'][number];
import IncomeHistory from '@/components/salary/SalaryHistory';
import IncomeWizard from '@/components/incomes/IncomeWizard';
import { PlusIcon } from '@animateicons/react/lucide';
import EmptyState from '@/components/shared/EmptyState';
import { btnPrimary, sectionSubtitle, sectionTitle } from '@/components/ui/styles';

interface IncomesTabProps {
    incomes: AdditionalIncome[];
    salaries: Salary[];
    accounts: Account[];
    profileId: number;
    customDeductions?: string | null;
    onUpdate: () => void;
    /** El recorrido de bienvenida pide abrir el alta de ingreso al llegar aqui. */
    autoOpenWizard?: boolean;
}

export default function IncomesTab({ incomes, salaries, accounts, profileId, onUpdate, autoOpenWizard = false }: IncomesTabProps) {
    // Arranca abierto si la bienvenida mando aqui a registrar el ingreso. Va en
    // el estado inicial y no en un efecto porque la pestaña se monta de cero al
    // navegar, y un setState dentro de un efecto solo añadiria un render extra.
    const [showIncomeWizard, setShowIncomeWizard] = useState(autoOpenWizard);
    const [incomeToEdit, setIncomeToEdit] = useState<AdditionalIncome | Salary | null>(null);

    const abrirNuevo = () => { setIncomeToEdit(null); setShowIncomeWizard(true); };

    // Antes: una tarjeta "Nuevo Ingreso" de media pantalla con dos botones que
    // hacían lo mismo, y el historial dentro de otra tarjeta. Ahora sigue el
    // mismo esquema que Gastos: título, acción principal y la lista.
    return (
        <div className="space-y-5 md:space-y-6 animate-in fade-in slide-in-from-bottom-4 md:pt-2">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h2 className={sectionTitle}>Mis ingresos</h2>
                    <p className={sectionSubtitle}>Salarios, bonos y dinero extra que entra a tus cuentas.</p>
                </div>
                <button
                    type="button"
                    onClick={abrirNuevo}
                    aria-label="Registrar nuevo ingreso"
                    className={`${btnPrimary} w-full sm:w-auto`}
                >
                    <PlusIcon className="w-5 h-5" />
                    Nuevo ingreso
                </button>
            </div>

            {showIncomeWizard && (
                <IncomeWizard
                    accounts={accounts}
                    profileId={profileId}
                    initialData={incomeToEdit}
                    isEditing={!!incomeToEdit}
                    onClose={() => { setShowIncomeWizard(false); setIncomeToEdit(null); }}
                    onSuccess={() => {
                        setShowIncomeWizard(false);
                        setIncomeToEdit(null);
                        onUpdate();
                    }}
                />
            )}

            {(salaries.length === 0 && incomes.length === 0) ? (
                <EmptyState
                    icon={<PlusIcon size={32} />}
                    title="Sin ingresos registrados"
                    description="Registra tu salario o tus ingresos extra: con ellos se calcula tu presupuesto y tus reglas de ahorro."
                    actionLabel="Registrar ingreso"
                    onAction={abrirNuevo}
                />
            ) : (
                <section aria-labelledby="historial-ingresos">
                    <h3 id="historial-ingresos" className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3 ml-1">
                        Últimos movimientos
                    </h3>
                    <IncomeHistory
                        salaries={salaries}
                        incomes={incomes}
                        onDataChange={onUpdate}
                        onEdit={(item) => {
                            setIncomeToEdit(item);
                            setShowIncomeWizard(true);
                        }}
                    />
                </section>
            )}
        </div>
    );
}
