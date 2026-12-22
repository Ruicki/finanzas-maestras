package expo.modules.captura

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Lee las notificaciones de Banistmo, que no avisa sus movimientos por correo.
 * Android entrega las de todas las apps; las demás se descartan en la primera
 * línea sin mirar su contenido.
 */
class LectorDeAvisos : NotificationListenerService() {

  override fun onNotificationPosted(sbn: StatusBarNotification) = procesar(sbn)

  /** Recupera las que llegaron mientras Android tenía el servicio desconectado. */
  override fun onListenerConnected() {
    try {
      activeNotifications?.forEach(::procesar)
    } catch (e: SecurityException) {
      // Se quitó el permiso justo al conectar: no hay nada que leer.
    }
  }

  private fun procesar(sbn: StatusBarNotification) {
    if (sbn.packageName !in BANCOS) return
    val aviso = sbn.notification ?: return
    if (aviso.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
    if (Almacen.leer(this).optString("llave").isEmpty()) return

    val titulo = aviso.extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val texto = (aviso.extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
      ?: aviso.extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
    val todo = "$titulo $texto"
    if (ES_SECRETO.containsMatchIn(todo) || !TIENE_MONTO.containsMatchIn(todo)) return

    val instante = if (aviso.`when` > 0) aviso.`when` else sbn.postTime
    val item = JSONObject()
      .put("type", "message")
      .put("channel", "NOTIFICACION")
      .put("externalId", "aviso:" + huella("${sbn.packageName}|$instante|$todo"))
      .put("sender", sbn.packageName)
      .put("title", titulo.take(300))
      .put("text", texto.take(10_000))
      .put("occurredAt", fechaIso(instante))
    try {
      Almacen.encolar(this, item)
    } catch (e: IllegalStateException) {
      // Cola llena: la pantalla de conexión ya muestra cuántos hay sin enviar.
    }
  }

  private fun huella(texto: String): String =
    MessageDigest.getInstance("SHA-256").digest(texto.toByteArray(Charsets.UTF_8))
      .joinToString("") { "%02x".format(it) }

  private fun fechaIso(instante: Long): String =
    SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
      .apply { timeZone = TimeZone.getTimeZone("UTC") }
      .format(Date(instante))

  private companion object {
    val BANCOS = setOf("com.banistmo.transaccional.personas")

    /** Igual que ES_SECRETO en lib/ingest/parser.ts: los códigos no salen del teléfono. */
    val ES_SECRETO = Regex(
      "c[oó]digo (?:de (?:seguridad|verificaci[oó]n|acceso|confirmaci[oó]n)|para tu compra|temporal|otp|es\\b)" +
        "|clave (?:din[aá]mica|temporal|de acceso)|contrase[nñ]a|\\botp\\b|\\bpin\\b|token",
      RegexOption.IGNORE_CASE,
    )
    val TIENE_MONTO = Regex("(?:\\$|B/\\.?|USD)\\s*\\d", RegexOption.IGNORE_CASE)
  }
}
