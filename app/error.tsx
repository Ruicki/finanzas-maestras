"use client";

import { useEffect } from "react";
import { btnPrimary, btnSecondary } from "@/components/ui/styles";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Esto corre en el navegador, asi que el error del servidor ya no viene
    // completo: Next solo deja pasar el `digest`. Ese digest es lo unico que
    // permite emparejar lo que ve el usuario con la linea del registro del
    // servidor, asi que se imprime con esa etiqueta y no suelto.
    console.error("Fallo no controlado", {
      digest: error.digest,
      mensaje: error.message,
    });
  }, [error]);

  return (
    <main className="min-h-dvh flex items-center justify-center p-4">
      <div role="alert" className="max-w-md w-full text-center bg-surface dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-3xl shadow-sm p-6 sm:p-10 space-y-6">
        <div className="space-y-3">
          <div aria-hidden="true" className="mx-auto inline-flex items-center justify-center size-14 rounded-2xl bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400 text-2xl font-black">
            !
          </div>
          <h1 className="font-title text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Algo salió mal
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Ha ocurrido un error inesperado. Tus datos no se han perdido: intenta de nuevo.
          </p>
          {error.digest && (
            <p className="text-xs text-zinc-600 dark:text-zinc-300 font-mono">
              Código del error: {error.digest}
            </p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button type="button" onClick={reset} className={`${btnPrimary} sm:flex-1`}>
            Intentar de nuevo
          </button>
          {/* Antes este boton iba a "/", que es justo la pagina que suele
              fallar: dejaba al usuario dando vueltas entre el error y el
              error. Cerrar sesion siempre es una salida real. */}
          <button
            type="button"
            onClick={() => (window.location.href = "/login?salir=1")}
            className={`${btnSecondary} sm:flex-1`}
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </main>
  );
}
