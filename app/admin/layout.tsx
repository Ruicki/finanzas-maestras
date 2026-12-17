import { getSession } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
    LayoutDashboard,
    Database,
    ServerCrash,
    ArrowLeft,
} from "lucide-react";

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await getSession();
    if (!session) redirect("/login");

    const profile = await prisma.profile.findUnique({ where: { id: session } });
    if (!profile || profile.role !== 'ADMIN') redirect("/");

    // Nota: "Usuarios" y "Auditoría" ya viven en el modal de Gestión de Perfiles
    // del dashboard principal (components/profiles/ProfileManager.tsx), no aquí.
    // No se listan páginas de Admin que todavía no existen (evita links muertos).
    const navItems = [
        { name: "Resumen", href: "/admin", icon: LayoutDashboard },
        { name: "Sistema", href: "/admin/system", icon: Database },
    ];

    return (
        <div className="flex h-screen bg-zinc-950 text-zinc-200 overflow-hidden font-sans selection:bg-indigo-500/30">
            {/* Sidebar Desktop */}
            <aside className="hidden  md:flex w-64 flex-col border-r border-zinc-800 bg-zinc-900/50 backdrop-blur-xl">
                <div className="p-6 border-b border-zinc-800 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <ServerCrash className="text-white" size={20} />
                    </div>
                    <span className="font-black text-lg tracking-tight text-white">Power<span className="text-zinc-500">Suite</span></span>
                </div>

                <nav className="flex-1 p-4 space-y-1">
                    {navItems.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all hover:bg-zinc-800/50 hover:text-white group"
                        >
                            <item.icon size={18} className="text-zinc-500 group-hover:text-indigo-400 transition-colors" />
                            <span className="font-bold text-sm">{item.name}</span>
                        </Link>
                    ))}
                </nav>

                <div className="p-4 border-t border-zinc-800 space-y-2">
                    <Link href="/" className="flex items-center gap-3 min-h-11 px-4 rounded-xl text-sm font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-800/50 hover:text-white transition-colors">
                        <ArrowLeft size={18} /> Volver a mis finanzas
                    </Link>
                    <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                        <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-1">Sesión de administrador</p>
                        <p className="text-sm font-bold text-white truncate">{profile.name}</p>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto bg-black relative">
                {/* Navegación en móvil. Antes no había ninguna: la barra lateral
                    se oculta bajo md y en el teléfono no se podía ir a
                    Sistema ni volver a la app. */}
                <nav aria-label="Administración" className="md:hidden sticky top-0 z-20 flex items-center gap-2 overflow-x-auto px-4 py-3 bg-zinc-950/90 backdrop-blur-xl border-b border-zinc-800">
                    <Link href="/" aria-label="Volver a mis finanzas" className="inline-flex items-center justify-center size-11 shrink-0 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300">
                        <ArrowLeft size={18} />
                    </Link>
                    {navItems.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="inline-flex items-center gap-2 min-h-11 shrink-0 px-4 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-bold text-zinc-200"
                        >
                            <item.icon size={16} className="text-zinc-500" />
                            {item.name}
                        </Link>
                    ))}
                </nav>
                <div className="absolute inset-0 opacity-20 pointer-events-none" style={{backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.7' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")"}}></div>
                <div className="relative z-10 p-4 md:p-8 max-w-7xl mx-auto">
                    {children}
                </div>
            </main>
        </div>
    );
}
