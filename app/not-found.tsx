import Link from "next/link";
import { btnPrimary } from "@/components/ui/styles";

export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl shadow-sm p-6 sm:p-10 space-y-6">
        <div className="space-y-3">
          <p className="font-title text-5xl font-bold tracking-tight text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            404
          </p>
          <h1 className="font-title text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Página no encontrada
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            La página que buscas no existe o fue movida.
          </p>
        </div>
        <Link href="/" className={`${btnPrimary} w-full sm:w-auto`}>
          Ir al inicio
        </Link>
      </div>
    </main>
  );
}
