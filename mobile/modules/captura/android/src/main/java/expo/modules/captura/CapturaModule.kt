package expo.modules.captura

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CapturaModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Captura")

    Function("conectar") { url: String, llave: String, perfil: Int -> Captura.conectar(context, url, llave, perfil) }
    Function("desconectar") { Captura.desconectar(context) }
    Function("estado") { Captura.estado(context) }
    Function("llave") { Captura.llave(context) }
    Function("encolar") { item: String -> Captura.encolar(context, item) }
    Function("contexto") { Captura.contexto(context) }
    Function("guardarContexto") { json: String -> Captura.guardarContexto(context, json) }
    Function("abrirPermiso") { Captura.abrirPermiso(context) }
  }
}
