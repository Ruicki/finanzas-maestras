"use client";

import { useEffect } from "react";
import { btnPrimary, btnSecondary } from "@/components/ui/styles";
import "./globals.css";
import "./ui.css";

/**
 * Último recurso: un fallo en el layout raíz (proveedores de tema, fuentes…).
 * `app/error.tsx` no lo cubre porque vive dentro de ese layout; sin este
 * archivo Next mostraba su pantalla por defecto, en inglés y sin estilos.
 *
 * Reemplaza al layout entero, así que trae su propio `<html>` y `<body>` y
 * carga las hojas de estilo él mismo. Sin proveedor de tema: se ve en el tema
 * claro por defecto, que basta para salir del paso.
 */
export default function ErrorDelLayout({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Fallo no controlado en el layout raíz", {
      digest: error.digest,
      mensaje: error.message,
    });
  }, [error]);

  return (
    <html lang="es">
      <body className="antialiased">
        <main className="min-h-dvh flex items-center justify-center p-4">
          <div role="alert" className="max-w-md w-full text-center bg-surface border border-zinc-200/80 rounded-3xl shadow-sm p-6 sm:p-10 space-y-6">
            <div className="space-y-3">
              <div aria-hidden="true" className="mx-auto inline-flex items-center justify-center size-14 rounded-2xl bg-red-100 text-red-700 text-2xl font-black">
                !
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                Algo salió mal
              </h1>
              <p className="text-sm text-zinc-600">
                La aplicación no pudo cargar. Tus datos no se han perdido: intenta de nuevo.
              </p>
              {error.digest && (
                <p className="text-xs text-zinc-600 font-mono">
                  Código del error: {error.digest}
                </p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button type="button" onClick={reset} className={`${btnPrimary} sm:flex-1`}>
                Intentar de nuevo
              </button>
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
      </body>
    </html>
  );
}
