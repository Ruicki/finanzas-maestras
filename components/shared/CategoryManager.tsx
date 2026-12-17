'use client';

import { categoryChipClass, categorySwatchClass } from '@/lib/category-colors';
import { useState } from 'react';
// import { Category } from '@prisma/client'; 
import { ProfileWithData } from '@/types';
import { createCategory, deleteCategory, updateCategory } from '@/app/actions/categories';
import { toast } from 'sonner';
import { PlusIcon, Trash2Icon, PencilIcon, CheckIcon } from '@animateicons/react/lucide';
import ModalShell from '@/components/ui/ModalShell';
import { btnPrimary, btnSecondary, fieldLabel, iconButton, input } from '@/components/ui/styles';
import { CategoryIcon, AVAILABLE_ICONS } from './CategoryIcon';
import { confirmDelete } from './DeleteConfirmation';
import { mensajeDeError } from '@/lib/error-usuario';

type Category = ProfileWithData['categories'][number];

interface CategoryManagerProps {
    categories: Category[];
    profileId: number;
    onClose: () => void;
    onUpdate: () => void;
}

function etiquetaTipo(tipo: string): string {
    if (tipo === 'FIXED') return 'Fijo';
    if (tipo === 'VARIABLE') return 'Variable';
    if (tipo === 'LUXURY') return 'Lujo';
    if (tipo === 'SAVING') return 'Ahorro';
    return tipo;
}

const COLORS = [
    'text-blue-500', 'text-orange-500', 'text-zinc-500', 'text-pink-500',
    'text-amber-700 dark:text-amber-400', 'text-red-700 dark:text-red-400', 'text-indigo-500', 'text-cyan-500',
    'text-emerald-700 dark:text-emerald-400', 'text-purple-500', 'text-lime-500', 'text-fuchsia-500'
];

export default function CategoryManager({ categories, profileId, onClose, onUpdate }: CategoryManagerProps) {
    const [view, setView] = useState<'list' | 'form'>('list');
    const [editId, setEditId] = useState<number | null>(null);

    // ModalShell bloquea el scroll del fondo mientras está montado.

    // Estado del Formulario
    const [newName, setNewName] = useState('');
    const [newIcon, setNewIcon] = useState('Home');
    const [newColor, setNewColor] = useState('text-blue-500');
    const [newType, setNewType] = useState('VARIABLE'); // FIXED, VARIABLE, LUXURY

    function openCreate() {
        setEditId(null);
        setNewName('');
        setNewIcon('Home');
        setNewColor('text-blue-500');
        setNewType('VARIABLE');
        setView('form');
    }

    function openEdit(cat: Category) {
        setEditId(cat.id);
        setNewName(cat.name);
        setNewIcon(cat.icon);
        setNewColor(cat.color);
        setNewType(cat.type);
        setView('form');
    }

    async function handleSave() {
        if (!newName) return toast.error("El nombre es requerido");

        try {
            if (editId) {
                await updateCategory(editId, newName, newIcon, newColor, newType);
                toast.success("Categoría actualizada");
            } else {
                await createCategory(profileId, newName, newIcon, newColor, newType);
                toast.success("Categoría creada");
            }
            onUpdate();
            setView('list');
        } catch (error) {
            toast.error(mensajeDeError(error, "Error guardando categoría"));
        }
    }

    async function handleDelete(id: number) {
        confirmDelete(async () => {
            try {
                await deleteCategory(id);
                onUpdate();
                toast.success("Categoría eliminada");
            } catch (error) {
                toast.error(mensajeDeError(error, "Error eliminando categoría"));
            }
        }, '¿Eliminar categoría?', 'Los gastos asociados perderán su categoría.');
    }

    const tituloCampo = fieldLabel;

    return (
        <ModalShell
            onClose={onClose}
            title={view === 'list' ? 'Categorías' : editId ? 'Editar categoría' : 'Nueva categoría'}
            subtitle={view === 'list' ? `${categories.length} ${categories.length === 1 ? 'categoría' : 'categorías'}` : undefined}
            maxWidthClass="sm:max-w-2xl"
            footer={view === 'form' ? (
                <div className="flex gap-2">
                    <button type="button" onClick={() => setView('list')} className={`${btnSecondary} flex-1`}>← Volver</button>
                    <button type="button" onClick={handleSave} className={`${btnPrimary} flex-1`}>
                        {editId ? 'Guardar' : 'Crear categoría'}
                    </button>
                </div>
            ) : undefined}
        >
            {view === 'list' ? (
                <div className="space-y-3">
                    <button type="button" onClick={openCreate} className={`${btnPrimary} w-full`}>
                        <PlusIcon size={18} /> Nueva categoría
                    </button>

                    {categories.length === 0 ? (
                        <p className="text-center text-sm text-zinc-600 dark:text-zinc-300 py-8">
                            Aún no tienes categorías. Crea la primera para ordenar tus gastos.
                        </p>
                    ) : (
                        <ul className="space-y-2">
                            {categories.map(cat => (
                                <li key={cat.id} className="flex items-center gap-3 p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                                    <div className={`size-10 shrink-0 rounded-xl flex items-center justify-center ${categoryChipClass(cat.color)}`} aria-hidden="true">
                                        <CategoryIcon iconName={cat.icon} size={20} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold text-zinc-900 dark:text-white truncate">{cat.name}</p>
                                        <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">{etiquetaTipo(cat.type)}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openEdit(cat)}
                                        className={iconButton}
                                        aria-label={`Editar ${cat.name}`}
                                        title="Editar"
                                    >
                                        <PencilIcon size={18} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(cat.id)}
                                        className={`${iconButton} hover:bg-red-50! hover:text-red-600! dark:hover:bg-red-900/20! dark:hover:text-red-400!`}
                                        aria-label={`Eliminar ${cat.name}`}
                                        title="Eliminar"
                                    >
                                        <Trash2Icon size={18} />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-5">
                        <div>
                            <label htmlFor="categoria-nombre" className={tituloCampo}>Nombre</label>
                            <input
                                id="categoria-nombre"
                                value={newName}
                                onChange={e => setNewName(e.target.value)}
                                className={input}
                                placeholder="Ej: Gimnasio"
                                maxLength={50}
                                autoFocus
                            />
                        </div>

                        <div>
                            <p id="categoria-tipo" className={tituloCampo}>Tipo</p>
                            <div role="group" aria-labelledby="categoria-tipo" className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-2xl">
                                {['FIXED', 'VARIABLE', 'LUXURY'].map(t => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => setNewType(t)}
                                        aria-pressed={newType === t}
                                        className={`min-h-11 rounded-xl text-sm font-bold transition-colors ${newType === t ? 'bg-surface dark:bg-zinc-700 shadow-sm text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-700 dark:hover:text-zinc-200'}`}
                                    >
                                        {etiquetaTipo(t)}
                                    </button>
                                ))}
                            </div>
                            <p className="mt-1.5 ml-1 text-xs text-zinc-600 dark:text-zinc-300">
                                {newType === 'FIXED' ? 'Gastos que se repiten igual cada mes (alquiler, internet).' : newType === 'VARIABLE' ? 'Necesarios pero cambian de un mes a otro (comida, transporte).' : 'Gustos y deseos que podrías recortar.'}
                            </p>
                        </div>

                        <div>
                            <p id="categoria-color" className={tituloCampo}>Color</p>
                            <div role="group" aria-labelledby="categoria-color" className="grid grid-cols-6 gap-2">
                                {COLORS.map((c, i) => (
                                    <button
                                        key={c}
                                        type="button"
                                        onClick={() => setNewColor(c)}
                                        aria-pressed={newColor === c}
                                        // Cada tema reinterpreta estos tonos (en Bosque el "azul" se ve
                                        // verde), así que nombrarlos por su tono engañaría.
                                        aria-label={`Color ${i + 1} de ${COLORS.length}`}
                                        className="size-11 rounded-full flex items-center justify-center"
                                    >
                                        <span className={`size-8 rounded-full flex items-center justify-center transition-transform ${categorySwatchClass(c)} ${newColor === c ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-zinc-900 ring-zinc-500 scale-110' : ''}`}>
                                            {newColor === c && <CheckIcon size={14} className="text-white" />}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div>
                        <p id="categoria-icono" className={tituloCampo}>Icono</p>
                        <div role="group" aria-labelledby="categoria-icono" className="bg-zinc-50 dark:bg-zinc-800/50 p-3 rounded-3xl border border-zinc-100 dark:border-zinc-800 max-h-80 overflow-y-auto">
                            <div className="grid grid-cols-5 md:grid-cols-4 gap-2">
                                {AVAILABLE_ICONS.map(icon => (
                                    <button
                                        key={icon}
                                        type="button"
                                        onClick={() => setNewIcon(icon)}
                                        aria-pressed={newIcon === icon}
                                        aria-label={`Icono ${icon}`}
                                        className={`aspect-square min-h-11 rounded-2xl flex items-center justify-center transition-colors ${newIcon === icon ? 'bg-indigo-600 dark:bg-zinc-50 text-white dark:text-zinc-900 shadow-sm' : 'bg-surface dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700'}`}
                                    >
                                        <CategoryIcon iconName={icon} size={22} />
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </ModalShell>
    );
}
