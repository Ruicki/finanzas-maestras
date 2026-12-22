const BANCOS: Record<string, string> = {
    BANCO_GENERAL: 'Banco General',
    BANISTMO: 'Banistmo',
    YAPPY: 'Yappy',
    MANUAL: 'Anotado en el celular',
};

export function nombreDeFuente(bank: string, last4: string): string {
    const nombre = BANCOS[bank] ?? bank;
    return last4 ? `${nombre} ···${last4}` : nombre;
}
