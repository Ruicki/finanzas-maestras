import { skeleton } from '@/components/ui/styles';

/**
 * Esqueleto del panel mientras carga: misma silueta que la pantalla real
 * (cabecera, selector de mes, 4 indicadores y pestañas), así la página no
 * "salta" cuando llegan los datos. Antes era un círculo girando en el centro.
 */
export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full max-w-7xl mx-auto px-4 py-5 sm:px-6 md:p-10 lg:p-12 space-y-6 md:space-y-10"
    >
      <span className="sr-only">Cargando tus finanzas…</span>

      <div aria-hidden="true" className="space-y-6 md:space-y-10">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="space-y-3">
            <div className={`${skeleton} h-8 w-56`} />
            <div className={`${skeleton} h-4 w-40`} />
            <div className={`${skeleton} h-11 w-full md:w-72`} />
          </div>
          <div className="flex gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={`${skeleton} size-11`} />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <div className={`${skeleton} h-32 rounded-3xl col-span-2 lg:col-span-1`} />
          <div className={`${skeleton} h-32 rounded-3xl col-span-2 lg:col-span-1`} />
          <div className={`${skeleton} h-28 rounded-3xl`} />
          <div className={`${skeleton} h-28 rounded-3xl`} />
        </div>

        <div className={`${skeleton} hidden md:block h-14 rounded-3xl`} />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={`${skeleton} h-36 rounded-3xl`} />
          ))}
        </div>
      </div>
    </div>
  );
}
