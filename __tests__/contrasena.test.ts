import bcrypt from 'bcryptjs';
import { contrasenaValida } from '@/lib/contrasena';

describe('contrasenaValida', () => {
    const hash = bcrypt.hashSync('Correcta123', 4);

    it('true solo con la contraseña correcta', async () => {
        await expect(contrasenaValida('Correcta123', hash)).resolves.toBe(true);
        await expect(contrasenaValida('otra', hash)).resolves.toBe(false);
    });

    it('sin perfil o sin contraseña: false, tras comparar igual contra un hash ficticio', async () => {
        const espia = jest.spyOn(bcrypt, 'compare');
        await expect(contrasenaValida('lo-que-sea', null)).resolves.toBe(false);
        await expect(contrasenaValida('lo-que-sea', undefined)).resolves.toBe(false);
        // Se gastó una comparación bcrypt en cada caso: el tiempo no delata
        // si el correo existe.
        expect(espia).toHaveBeenCalledTimes(2);
        espia.mockRestore();
    });

    it('el hash ficticio no coincide con una contraseña vacía', async () => {
        await expect(contrasenaValida('', null)).resolves.toBe(false);
    });
});
