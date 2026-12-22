package expo.modules.captura

import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.os.Build
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject

/** Operaciones que usa la app. Sin nada de Expo, para poder compilarlas aparte. */
internal object Captura {
  fun conectar(context: Context, url: String, llave: String, perfil: Int) {
    Almacen.cambiar(context) { datos ->
      // Lo que quedó de otra persona no se envía a esta cuenta.
      if (datos.optInt("perfil", perfil) != perfil) {
        datos.put("cola", JSONArray())
        datos.remove("contexto")
        datos.remove("fallidos")
      }
      datos.put("url", url).put("llave", llave).put("perfil", perfil).put("rechazada", false)
    }
    crearAccesosDirectos(context)
    EnvioJob.programar(context)
  }

  fun desconectar(context: Context) = Almacen.cambiar(context) { datos ->
    datos.keys().asSequence().toList().forEach(datos::remove)
  }

  fun estado(context: Context): Map<String, Any?> {
    val datos = Almacen.leer(context)
    return mapOf(
      "conectado" to (datos.optString("llave").isNotEmpty() && !datos.optBoolean("rechazada")),
      "pendientes" to Almacen.cola(datos).length(),
      "fallidos" to datos.optInt("fallidos"),
      "ultimoEnvio" to datos.optLong("ultimoEnvio").toDouble(),
      "leeAvisos" to leeAvisos(context),
      "dispositivo" to "${Build.MANUFACTURER} ${Build.MODEL}",
    )
  }

  fun llave(context: Context): String = Almacen.leer(context).optString("llave")

  fun encolar(context: Context, item: String) = Almacen.encolar(context, JSONObject(item))

  fun contexto(context: Context): String = Almacen.leer(context).optString("contexto")

  fun guardarContexto(context: Context, json: String) = Almacen.cambiar(context) { it.put("contexto", json) }

  fun abrirPermiso(context: Context) =
    context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

  private fun leeAvisos(context: Context): Boolean =
    Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
      .orEmpty().split(':').any { it.substringBefore('/') == context.packageName }

  /** Al mantener pulsado el icono de la app. */
  private fun crearAccesosDirectos(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N_MR1) return
    val icono = Icon.createWithResource(context, context.applicationInfo.icon)
    context.getSystemService(ShortcutManager::class.java)?.dynamicShortcuts =
      listOf("gasto" to "Anotar gasto", "ingreso" to "Anotar ingreso").map { (tipo, nombre) ->
        ShortcutInfo.Builder(context, tipo)
          .setShortLabel(nombre)
          .setIcon(icono)
          .setIntent(intentDeAlta(context, tipo))
          .build()
      }
  }
}
