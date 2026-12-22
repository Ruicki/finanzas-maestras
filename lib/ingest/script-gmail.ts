/** Permisos del script: leer Gmail (solo lectura), conectarse y programarse. */
export const MANIFIESTO_GMAIL = JSON.stringify({
    timeZone: 'America/Panama',
    runtimeVersion: 'V8',
    exceptionLogging: 'STACKDRIVER',
    dependencies: { enabledAdvancedServices: [{ userSymbol: 'Gmail', version: 'v1', serviceId: 'gmail' }] },
    oauthScopes: [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/script.external_request',
        'https://www.googleapis.com/auth/script.scriptapp',
    ],
}, null, 2);

/** Código que la persona pega en script.google.com, con su llave ya puesta. */
export function scriptDeGmail(urlBase: string, llave: string): string {
    return String.raw`// Finanzas Maestras: envía los avisos de tus bancos a tu app cada 5 minutos.
// Solo lee los remitentes de la lista y nunca envía códigos ni claves.
// Para detenerlo: ejecuta "desinstalar" o revoca la llave desde la app.
const URL_APP = ${JSON.stringify(`${urlBase}/api/ingest`)};
const LLAVE = ${JSON.stringify(llave)};
const REMITENTES = [
  'transaccionesbg@bgeneral.com',
  'mensajesyalertas@bgeneral.com',
  'notificaciones@yappy.com.pa',
  'notificaciones@banistmo.com',
];
const NO_ENVIAR = /c[oó]digo (?:de (?:seguridad|verificaci[oó]n|acceso|confirmaci[oó]n)|para tu compra|temporal|otp|es )|clave (?:din[aá]mica|temporal|de acceso)|inicio de sesi[oó]n/i;

function instalar() {
  desinstalar();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('desde')) props.setProperty('desde', String(Date.now()));
  ScriptApp.newTrigger('revisar').timeBased().everyMinutes(5).create();
  revisar();
  console.log('Listo. Tus próximos movimientos llegarán solos.');
}

function desinstalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

function revisar() {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(1000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const inicio = Date.now();
    let desde = Number(props.getProperty('desde') || inicio);
    // 10 minutos de solape por si un correo llega tarde; la app descarta repetidos.
    const consulta = 'from:(' + REMITENTES.join(' OR ') + ') after:' + Math.floor(desde / 1000 - 600);

    let ids = [];
    let pagina = null;
    do {
      const opciones = { q: consulta, maxResults: 100 };
      if (pagina) opciones.pageToken = pagina;
      const r = Gmail.Users.Messages.list('me', opciones);
      ids = ids.concat((r.messages || []).map(function (m) { return m.id; }));
      pagina = r.nextPageToken;
    } while (pagina);
    ids.reverse(); // del más viejo al más nuevo

    for (let i = 0; i < ids.length; i += 20) {
      const leidos = ids.slice(i, i + 20).map(leer);
      const avisos = leidos.filter(function (a) {
        return REMITENTES.indexOf(a.sender) >= 0 && !NO_ENVIAR.test(a.title + ' ' + a.text);
      });
      if (avisos.length) enviar(avisos);
      leidos.forEach(function (a) { desde = Math.max(desde, Date.parse(a.occurredAt)); });
      props.setProperty('desde', String(desde));
    }
    if (!ids.length) props.setProperty('desde', String(Math.max(desde, inicio - 600000)));
  } finally {
    candado.releaseLock();
  }
}

function leer(id) {
  const m = Gmail.Users.Messages.get('me', id, { format: 'full' });
  const cab = {};
  (m.payload.headers || []).forEach(function (h) { cab[h.name.toLowerCase()] = h.value; });
  const de = cab.from || '';
  const entre = de.match(/<([^>]+)>/);
  return {
    type: 'message', channel: 'CORREO', externalId: 'gmail:' + id,
    sender: (entre ? entre[1] : de).trim().toLowerCase().slice(0, 200) || 'desconocido',
    title: (cab.subject || '').slice(0, 300),
    text: aTexto(cuerpo(m.payload, 'text/html') || cuerpo(m.payload, 'text/plain') || m.snippet || ''),
    occurredAt: new Date(Number(m.internalDate)).toISOString(),
  };
}

function cuerpo(parte, tipo) {
  if (parte.mimeType === tipo && parte.body && parte.body.data) {
    const d = parte.body.data;
    const bytes = typeof d === 'string' ? Utilities.base64DecodeWebSafe(d) : d;
    return Utilities.newBlob(bytes).getDataAsString('UTF-8');
  }
  const hijas = parte.parts || [];
  for (let i = 0; i < hijas.length; i++) {
    const r = cuerpo(hijas[i], tipo);
    if (r) return r;
  }
  return '';
}

function aTexto(html) {
  return html
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&oacute;/g, 'ó')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 8000);
}

function enviar(items) {
  const r = UrlFetchApp.fetch(URL_APP, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + LLAVE },
    payload: JSON.stringify({ items: items }),
  });
  // Al fallar no se avanza "desde": se reintenta en 5 minutos.
  if (r.getResponseCode() !== 200) throw new Error('La app respondió ' + r.getResponseCode());
}
`;
}
