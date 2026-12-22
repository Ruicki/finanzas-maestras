package expo.modules.captura

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/** Vacía la cola cuando hay internet, aunque la app esté cerrada. */
class EnvioJob : JobService() {
  @Volatile private var detenido = false

  override fun onStartJob(params: JobParameters): Boolean {
    thread(name = "captura-envio") {
      val reintentar = try {
        !vaciarCola()
      } catch (e: IOException) {
        true
      }
      if (!detenido) jobFinished(params, reintentar)
    }
    return true
  }

  override fun onStopJob(params: JobParameters): Boolean {
    detenido = true
    return true
  }

  /** @return false si quedó algo que conviene reintentar más tarde. */
  private fun vaciarCola(): Boolean {
    while (!detenido) {
      val datos = Almacen.leer(this)
      val llave = datos.optString("llave")
      val cola = Almacen.cola(datos)
      if (llave.isEmpty() || datos.optBoolean("rechazada") || cola.length() == 0) return true

      val item = cola.getJSONObject(0)
      val codigo = enviar(datos.getString("url"), llave, item)
      when {
        codigo in 200..299 -> Almacen.quitar(this, Almacen.idDe(item), rechazado = false)
        // La llave se revocó desde la web: se conserva la cola hasta volver a entrar.
        codigo == 401 -> {
          Almacen.cambiar(this) { if (it.optString("llave") == llave) it.put("rechazada", true) }
          return true
        }
        // Datos que el servidor nunca aceptará: no deben atascar a los demás.
        codigo == 400 || codigo == 413 -> Almacen.quitar(this, Almacen.idDe(item), rechazado = true)
        else -> return false
      }
    }
    return false
  }

  private fun enviar(url: String, llave: String, item: JSONObject): Int {
    val conexion = URL("$url/api/ingest").openConnection() as HttpURLConnection
    try {
      conexion.requestMethod = "POST"
      conexion.connectTimeout = 15_000
      conexion.readTimeout = 30_000
      // Una redirección podría llevarse la llave a otro sitio.
      conexion.instanceFollowRedirects = false
      conexion.doOutput = true
      conexion.setRequestProperty("Content-Type", "application/json; charset=utf-8")
      conexion.setRequestProperty("Authorization", "Bearer $llave")
      val cuerpo = JSONObject().put("items", JSONArray().put(item)).toString()
      conexion.outputStream.use { it.write(cuerpo.toByteArray(Charsets.UTF_8)) }
      return conexion.responseCode
    } finally {
      conexion.disconnect()
    }
  }

  companion object {
    private const val ID = 32001

    fun programar(context: Context) {
      val trabajo = JobInfo.Builder(ID, ComponentName(context, EnvioJob::class.java))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
        .setBackoffCriteria(30_000, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
        .setPersisted(true)
        .build()
      (context.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler).schedule(trabajo)
    }
  }
}
