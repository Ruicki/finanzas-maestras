import { useEffect, useRef } from 'react';

/**
 * Cierra con Escape. Para los modales con diseño propio que no usan
 * ModalShell (que ya lo trae). Guarda onClose en una ref para no
 * reengancharse en cada render.
 */
export function useEscapeToClose(onClose: () => void) {
    const ref = useRef(onClose);
    useEffect(() => {
        ref.current = onClose;
    }, [onClose]);
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === 'Escape') ref.current();
        }
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);
}
