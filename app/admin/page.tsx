import { getGlobalStats } from "@/app/actions/budget";
import { Users, DollarSign, CreditCard, Activity } from "lucide-react";
import { formatMoney } from "@/lib/utils";

export default async function AdminDashboard() {
    const stats = await getGlobalStats();

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
            <header>
                <h1 className="text-3xl font-black text-white mb-2">Panel de control</h1>
                <p className="text-zinc-600 dark:text-zinc-300">Visión global del sistema en tiempo real.</p>
            </header>

            {/* KPI Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Usuarios Totales"
                    value={stats.users.toString()}
                    icon={Users}
                    trend="Perfiles"
                    color="text-indigo-400"
                    bg="bg-indigo-500/10"
                />
                <StatCard
                    title="Dinero Gestionado"
                    value={formatMoney(stats.money)}
                    icon={DollarSign}
                    trend="En todas las cuentas"
                    color="text-emerald-400"
                    bg="bg-emerald-500/10"
                />
                <StatCard
                    title="Deuda Total"
                    value={formatMoney(stats.debt)}
                    icon={CreditCard}
                    trend="Tarjetas y préstamos"
                    color="text-rose-400"
                    bg="bg-rose-500/10"
                />
                <StatCard
                    title="Gastos registrados"
                    value={formatMoney(stats.expenses)}
                    icon={Activity}
                    trend="Sin proyecciones"
                    color="text-amber-400"
                    bg="bg-amber-500/10"
                />
            </div>

            {/* Placeholder for future widgets */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
                <div className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 min-h-[300px] flex items-center justify-center border-dashed">
                    <p className="text-zinc-600 dark:text-zinc-300 font-bold">Gráfico de actividad (próximamente)</p>
                </div>
                <div className="p-6 rounded-3xl bg-zinc-900 border border-zinc-800 min-h-[300px] flex items-center justify-center border-dashed">
                    <p className="text-zinc-600 dark:text-zinc-300 font-bold">Distribución de usuarios (próximamente)</p>
                </div>
            </div>
        </div>
    );
}

interface StatCardProps {
    title: string;
    value: string | number;
    icon: React.ComponentType<{ size?: number }>;
    trend: string;
    color: string;
    bg: string;
}

function StatCard({ title, value, icon: Icon, trend, color, bg }: StatCardProps) {
    return (
        <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all group">
            <div className="flex justify-between items-start mb-4">
                <div className={`p-3 rounded-xl ${bg} ${color}`} aria-hidden="true">
                    <Icon size={20} />
                </div>
                <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 py-1 px-2 rounded-full bg-zinc-800/50">{trend}</span>
            </div>
            <div>
                <p className="text-zinc-600 dark:text-zinc-300 text-xs font-bold uppercase tracking-wider mb-1">{title}</p>
                <p className="text-2xl font-black text-white tabular-nums">{value}</p>
            </div>
        </div>
    );
}
