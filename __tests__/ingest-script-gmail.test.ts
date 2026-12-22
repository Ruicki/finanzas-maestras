import { scriptDeGmail } from '@/lib/ingest/script-gmail';
import { interpretarAviso } from '@/lib/ingest/parser';

// Ejecuta el script generado con los servicios de Google simulados.
const b64 = (t: string) => Buffer.from(t).toString('base64url');
const correo = (id: string, de: string, asunto: string, html: string, ms: number) => ({
    id, internalDate: String(ms), snippet: '',
    payload: { mimeType: 'multipart/alternative', headers: [{ name: 'From', value: de }, { name: 'Subject', value: asunto }], parts: [{ mimeType: 'text/html', body: { data: b64(html) } }] },
});
test('el script envía solo avisos válidos, en orden, y no avanza si falla', () => {
    const ahora = Date.now();
    const correos = [
        correo('3', 'BG <mensajesyalertas@bgeneral.com>', 'Código para tu compra con tarjeta', '<p>Código 123 $5.00</p>', ahora),
        correo('2', 'transaccionesBG@bgeneral.com', 'Notif', '<style>x{}</style><td>terminaci&oacute;n 1234 pag&oacute; $2.00 en FACEBK *X.</td><td>Si no reconoces</td>', ahora - 1000),
        correo('1', 'Otro <x@y.com>', 'a', 'b', ahora - 2000),
    ];
    const props: Record<string, string> = { desde: String(ahora - 60000) };
    const envios: { items: { externalId: string; sender: string; title: string; text: string }[] }[] = [];
    let codigo = 500;
    const g = {
        PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k], setProperty: (k: string, v: string) => { props[k] = v; } }) },
        LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => undefined }) },
        Gmail: { Users: { Messages: { list: () => ({ messages: correos.map(({ id }) => ({ id })) }), get: (_: string, id: string) => correos.find((c) => c.id === id) } } },
        Utilities: { base64DecodeWebSafe: (d: string) => Buffer.from(d, 'base64url'), newBlob: (b: Buffer) => ({ getDataAsString: () => b.toString() }) },
        UrlFetchApp: { fetch: (_: string, o: { payload: string }) => { envios.push(JSON.parse(o.payload)); return { getResponseCode: () => codigo }; } },
        ScriptApp: {},
    };
    const revisar = new Function(...Object.keys(g), `${scriptDeGmail('https://x', 'fmi_a')}; return revisar;`)(...Object.values(g));
    const antes = props.desde;
    expect(() => revisar()).toThrow('500');
    expect(props.desde).toBe(antes);
    codigo = 200;
    revisar();
    expect(props.desde).toBe(String(ahora));
    expect(envios[1].items.map((i) => i.externalId)).toEqual(['gmail:2']);
    const i = envios[1].items[0];
    expect(interpretarAviso({ canal: 'CORREO', remitente: i.sender, titulo: i.title, texto: i.text })).toMatchObject({ resultado: 'MOVIMIENTO', monto: 2 });
});
