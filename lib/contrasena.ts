import bcrypt from 'bcryptjs';

/**
 * Hash bcrypt (coste 12, como `BCRYPT_ROUNDS`) de un texto que no es la
 * contraseña de nadie. Solo sirve para gastar el mismo tiempo que una
 * comparación real.
 */
const HASH_FICTICIO = '$2b$12$jkFnl3JQ8uEJBnNVdvD/2.ElXpO0f2h9w7AMtJoR6PbIkoS6Cmy86';

/**
 * ¿La contraseña coincide con el hash del perfil?
 *
 * Si el correo no existe (o el perfil aún no tiene contraseña) compara igual
 * contra un hash ficticio y devuelve `false`. Antes el login respondía al
 * instante con un correo desconocido y tardaba lo de bcrypt con uno
 * registrado, así que midiendo el tiempo se podía saber qué correos tienen
 * cuenta.
 */
export async function contrasenaValida(contrasena: string, hash: string | null | undefined): Promise<boolean> {
    if (!hash) {
        await bcrypt.compare(contrasena, HASH_FICTICIO);
        return false;
    }
    return bcrypt.compare(contrasena, hash);
}
