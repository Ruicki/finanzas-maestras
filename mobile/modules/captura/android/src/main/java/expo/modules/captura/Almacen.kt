package expo.modules.captura

import android.content.Context
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Conexión y cola de envíos, en un archivo privado de la app que queda fuera
 * de las copias de seguridad de Google. La cola es una sola para lo que se
 * anota a mano y para los avisos del banco.
 */
internal object Almacen {
  private const val COLA = "cola"
  private const val MAXIMO_EN_COLA = 1000

  private fun archivo(context: Context) = AtomicFile(File(context.noBackupFilesDir, "captura.json"))

  @Synchronized
  fun leer(context: Context): JSONObject = try {
    JSONObject(String(archivo(context).readFully(), Charsets.UTF_8))
  } catch (e: Exception) {
    // Todavía no existe, o quedó ilegible: se empieza de cero.
    JSONObject()
  }

  @Synchronized
  fun cambiar(context: Context, cambio: (JSONObject) -> Unit) {
    val datos = leer(context)
    cambio(datos)
    val destino = archivo(context)
    val salida = destino.startWrite()
    try {
      salida.write(datos.toString().toByteArray(Charsets.UTF_8))
      destino.finishWrite(salida)
    } catch (e: Exception) {
      destino.failWrite(salida)
      throw e
    }
  }

  fun cola(datos: JSONObject): JSONArray = datos.optJSONArray(COLA) ?: JSONArray()

  /** El servidor reconoce los repetidos por este id, así que reenviar es inofensivo. */
  fun idDe(item: JSONObject): String = item.optString("clientId").ifEmpty { item.optString("externalId") }

  fun encolar(context: Context, item: JSONObject) {
    cambiar(context) { datos ->
      val cola = cola(datos)
      val repetido = (0 until cola.length()).any { idDe(cola.getJSONObject(it)) == idDe(item) }
      if (!repetido) {
        check(cola.length() < MAXIMO_EN_COLA) { "Hay demasiados movimientos sin enviar" }
        cola.put(item)
      }
      datos.put(COLA, cola)
    }
    EnvioJob.programar(context)
  }

  fun quitar(context: Context, id: String, rechazado: Boolean) = cambiar(context) { datos ->
    val restantes = JSONArray()
    val cola = cola(datos)
    for (i in 0 until cola.length()) {
      val item = cola.getJSONObject(i)
      if (idDe(item) != id) restantes.put(item)
    }
    datos.put(COLA, restantes)
    if (rechazado) datos.put("fallidos", datos.optInt("fallidos") + 1)
    else datos.put("ultimoEnvio", System.currentTimeMillis())
  }
}
