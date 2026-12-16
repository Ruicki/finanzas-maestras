import Link from 'next/link';
import { ArrowRightIcon, WalletIcon } from '@animateicons/react/lucide';
import { BarChart3, Target } from 'lucide-react';

export default function LandingPage() {
    return (
        <div className="min-h-screen text-zinc-900 dark:text-white selection:bg-indigo-500 selection:text-white overflow-x-hidden">
            {/* Navbar */}
            <nav className="fixed top-0 w-full z-50 bg-white/80 dark:bg-black/80 backdrop-blur-md border-b border-zinc-100 dark:border-zinc-900">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="w-10 h-10 bg-indigo-600 dark:bg-white rounded-xl flex items-center justify-center text-white dark:text-black font-black text-xl rotate-3">
                            $
                        </div>
                        <span className="font-black text-xl tracking-tight hidden sm:block">Finanzas Maestras</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <Link href="/login" className="inline-flex items-center min-h-11 px-2 font-bold text-sm hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors">
                            Iniciar Sesión
                        </Link>
                        <Link
                            href="/register"
                            className="inline-flex items-center min-h-11 bg-indigo-600 dark:bg-white text-white dark:text-black px-5 rounded-full font-bold text-sm hover:scale-105 transition-transform"
                        >
                            Comenzar Gratis
                        </Link>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="pt-24 sm:pt-32 pb-16 sm:pb-20 px-4 sm:px-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-500/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-500/20 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2 pointer-events-none" />

                <div className="max-w-7xl mx-auto text-center relative z-10">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold uppercase tracking-wider mb-6 sm:mb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Versión 2.0 Ahora Disponible
                    </div>

                    <h1 className="text-[2.5rem] sm:text-5xl md:text-7xl lg:text-8xl font-black tracking-tighter mb-6 sm:mb-8 leading-[0.95] text-balance bg-clip-text text-transparent bg-linear-to-b from-zinc-900 to-zinc-500 dark:from-white dark:to-zinc-500 animate-in fade-in slide-in-from-bottom-8 duration-700">
                        Domina tu dinero <br className="hidden md:block" />
                        <span className="text-indigo-600 dark:text-indigo-400">sin complicaciones.</span>
                    </h1>

                    <p className="max-w-2xl mx-auto text-base sm:text-lg md:text-xl text-zinc-600 dark:text-zinc-300 font-medium mb-8 sm:mb-10 leading-relaxed animate-in fade-in slide-in-from-bottom-10 duration-1000">
                        Olvídate de las hojas de cálculo aburridas. Gestiona ingresos, gastos, deudas y metas con una interfaz diseñada para enamorarte de tus finanzas.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 animate-in fade-in slide-in-from-bottom-12 duration-1000">
                        <Link
                            href="/register"
                            className="w-full sm:w-auto min-h-12 px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 text-white rounded-2xl font-black text-lg shadow-xl shadow-indigo-500/20 hover:scale-105 transition-all flex items-center justify-center gap-2"
                        >
                            Crear Cuenta Gratis
                            <ArrowRightIcon size={20} />
                        </Link>
                        <Link
                            href="/login"
                            className="w-full sm:w-auto min-h-12 px-8 py-3.5 bg-surface dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white rounded-2xl font-bold text-lg transition-all"
                        >
                            Ya tengo cuenta
                        </Link>
                    </div>
                </div>

                {/* Vista previa del panel. Antes era una foto de stock borrosa
                    traída de unsplash.com (dependencia externa, y no mostraba la
                    app). Ahora es una maqueta con las mismas tarjetas y los
                    colores del tema activo. Decorativa: aria-hidden. */}
                <div className="mt-12 sm:mt-20 max-w-4xl mx-auto relative z-10 animate-in fade-in zoom-in-95 duration-1000 delay-300" aria-hidden="true">
                    <div className="rounded-4xl border border-zinc-200/80 dark:border-zinc-800 bg-surface dark:bg-zinc-900 shadow-2xl p-4 sm:p-8 text-left">
                        <div className="flex items-center justify-between mb-4 sm:mb-6">
                            <div>
                                <p className="font-title font-bold text-lg sm:text-2xl text-zinc-900 dark:text-white">Diciembre</p>
                                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">Tu mes de un vistazo</p>
                            </div>
                            <div className="flex gap-1.5">
                                <span className="size-2.5 rounded-full bg-emerald-500" />
                                <span className="size-2.5 rounded-full bg-amber-500" />
                                <span className="size-2.5 rounded-full bg-red-500" />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
                            <MiniKpi etiqueta="Disponible" valor="$2,635" clase="text-indigo-600 dark:text-indigo-300" />
                            <MiniKpi etiqueta="Ingresos" valor="+$2,260" clase="text-emerald-700 dark:text-emerald-400" />
                            <MiniKpi etiqueta="Gastos" valor="-$1,182" clase="text-red-700 dark:text-red-400" />
                            <MiniKpi etiqueta="Ahorro" valor="48%" clase="text-zinc-900 dark:text-white" />
                        </div>
                        <div className="mt-4 sm:mt-6 space-y-3">
                            {[['Vivienda', 'w-4/5', 'bg-indigo-500'], ['Comida', 'w-3/5', 'bg-emerald-500'], ['Ocio', 'w-1/3', 'bg-amber-500']].map(([n, w, c]) => (
                                <div key={n} className="flex items-center gap-3">
                                    <span className="w-16 sm:w-20 text-xs font-bold text-zinc-600 dark:text-zinc-300">{n}</span>
                                    <div className="flex-1 h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                                        <div className={`h-full rounded-full ${w} ${c}`} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Features Grid */}
            <section className="py-16 md:py-32 px-4 sm:px-6 bg-surface">
                <div className="max-w-7xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
                        <FeatureCard
                            icon={<WalletIcon className="w-8 h-8 text-pink-500" />}
                            title="Control de Gastos"
                            desc="Categoriza cada centavo. Visualiza a dónde va tu dinero con gráficos intuitivos."
                        />
                        <FeatureCard
                            icon={<Target className="w-8 h-8 text-indigo-500 lucide-animated" />}
                            title="Metas de Ahorro"
                            desc="Define objetivos, asigna fondos y celebra cada vez que rompes la alcancía."
                        />
                        <FeatureCard
                            icon={<BarChart3 className="w-8 h-8 text-emerald-700 dark:text-emerald-400" />}
                            title="Reportes Inteligentes"
                            desc="Entiende tus hábitos de consumo y optimiza tu presupuesto mes a mes."
                        />
                    </div>
                </div>
            </section>

            {/* Steps Section */}
            <section className="py-16 md:py-32 px-4 sm:px-6 border-t border-zinc-100 dark:border-zinc-900">
                <div className="max-w-7xl mx-auto text-center mb-10 md:mb-20">
                    <h2 className="text-3xl md:text-5xl font-black text-balance">Empezar es ridículamente fácil</h2>
                </div>

                <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-12 relative">
                    <div className="hidden md:block absolute top-12 left-0 w-full h-0.5 bg-zinc-100 dark:bg-zinc-800 -z-10" />

                    <StepCard number="01" title="Crea tu Cuenta" desc="Regístrate en segundos. Solo necesitas un correo." />
                    <StepCard number="02" title="Registra Saldos" desc="Ingresa tus cuentas, efectivo y tarjetas actuales." />
                    <StepCard number="03" title="Toma el Control" desc="Empieza a registrar movimientos y ver estadísticas." />
                </div>
            </section>

            {/* CTA Final */}
            <section className="py-16 md:py-32 px-4 sm:px-6 relative overflow-hidden">
                <div className="max-w-4xl mx-auto bg-zinc-900 dark:bg-zinc-50 rounded-[2.5rem] px-6 py-12 md:p-20 text-center relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-indigo-500/30 rounded-full blur-[80px] pointer-events-none" />

                    <h2 className="text-3xl md:text-6xl font-black text-white dark:text-black mb-8 relative z-10 text-balance">
                        ¿Listo para dominar tus finanzas?
                    </h2>
                    <Link
                        href="/register"
                        className="inline-flex items-center gap-2 whitespace-nowrap min-h-12 bg-surface text-zinc-900 dark:text-white px-8 py-4 rounded-2xl font-black text-lg md:text-xl hover:scale-105 transition-transform shadow-xl relative z-10"
                    >
                        Únete Ahora
                        <ArrowRightIcon />
                    </Link>
                </div>
            </section>

            <footer className="py-10 px-4 text-center text-zinc-600 dark:text-zinc-300 text-sm font-medium border-t border-zinc-100 dark:border-zinc-900">
                <p>&copy; {new Date().getFullYear()} Finanzas Maestras. Diseñado para la excelencia.</p>
            </footer>
        </div>
    );
}

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) {
    return (
        <div className="bg-white dark:bg-zinc-900 p-6 md:p-8 rounded-4xl border border-zinc-100 dark:border-zinc-800 shadow-xl shadow-zinc-200/50 dark:shadow-none hover:-translate-y-2 transition-transform duration-300">
            <div className="w-14 h-14 bg-zinc-50 dark:bg-zinc-800 rounded-2xl flex items-center justify-center mb-4 md:mb-6" aria-hidden="true">
                {icon}
            </div>
            <h3 className="text-xl font-black mb-3">{title}</h3>
            <p className="text-zinc-600 dark:text-zinc-300 font-medium leading-relaxed">{desc}</p>
        </div>
    );
}

function StepCard({ number, title, desc }: { number: string, title: string, desc: string }) {
    return (
        <div className="bg-surface p-6 rounded-2xl md:bg-transparent">
            <div className="w-16 h-16 md:w-24 md:h-24 bg-indigo-600 dark:bg-white text-white dark:text-black rounded-3xl flex items-center justify-center text-2xl md:text-3xl font-black mb-4 md:mb-6 mx-auto shadow-xl rotate-3" aria-hidden="true">
                {number}
            </div>
            <h3 className="text-xl md:text-2xl font-black mb-2 md:mb-3 text-center">{title}</h3>
            <p className="text-zinc-600 dark:text-zinc-300 font-medium text-center leading-relaxed">{desc}</p>
        </div>
    );
}


function MiniKpi({ etiqueta, valor, clase }: { etiqueta: string; valor: string; clase: string }) {
    return (
        <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800 p-3 sm:p-4">
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">{etiqueta}</p>
            <p className={`font-title text-lg sm:text-2xl font-bold tabular-nums ${clase}`}>{valor}</p>
        </div>
    );
}
