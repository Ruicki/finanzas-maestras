package expo.modules.captura

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** Botón de los ajustes rápidos: abre "Anotar gasto" desde cualquier pantalla. */
class BotonGasto : TileService() {
  override fun onStartListening() {
    qsTile?.apply {
      state = Tile.STATE_INACTIVE
      updateTile()
    }
  }

  override fun onClick() {
    if (isLocked) unlockAndRun(::abrir) else abrir()
  }

  @SuppressLint("StartActivityAndCollapseDeprecated")
  private fun abrir() {
    val intent = intentDeAlta(this, "gasto")
    if (Build.VERSION.SDK_INT >= 34) {
      startActivityAndCollapse(PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE))
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(intent)
    }
  }
}

internal fun intentDeAlta(context: Context, tipo: String): Intent =
  Intent(Intent.ACTION_VIEW, Uri.parse("finanzasmaestras://quick-add?tipo=$tipo"))
    .setPackage(context.packageName)
    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
