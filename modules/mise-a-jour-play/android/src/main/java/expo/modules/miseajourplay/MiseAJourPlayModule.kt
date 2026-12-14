package expo.modules.miseajourplay

import android.content.Intent
import android.net.Uri
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CODE_DEMANDE = 4231

/**
 * Mises à jour intégrées de Google Play : indique si une version plus récente
 * est disponible sur le Play Store et lance l'écran de mise à jour « immédiate »
 * de Google, qui télécharge, installe puis relance l'application.
 *
 * Ne fonctionne que pour une application installée depuis le Play Store :
 * sinon la vérification échoue et l'application n'est jamais bloquée.
 */
class MiseAJourPlayModule : Module() {
  private val gestionnaire: AppUpdateManager by lazy {
    AppUpdateManagerFactory.create(appContext.reactContext ?: throw Exceptions.ReactContextLost())
  }

  override fun definition() = ModuleDefinition {
    Name("MiseAJourPlay")

    AsyncFunction("verifier") { promise: Promise ->
      gestionnaire.appUpdateInfo
        .addOnSuccessListener { info ->
          val disponibilite = info.updateAvailability()
          promise.resolve(
            mapOf(
              "disponible" to (disponibilite == UpdateAvailability.UPDATE_AVAILABLE),
              "enCours" to (disponibilite == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS),
              "immediateAutorisee" to info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE),
              "versionPlay" to info.availableVersionCode()
            )
          )
        }
        .addOnFailureListener { e ->
          promise.reject("ERR_VERIFICATION", e.message ?: "Vérification impossible", e)
        }
      Unit
    }

    // Renvoie false si l'écran de Google ne peut pas s'ouvrir : l'appelant
    // ouvre alors la fiche Play Store.
    AsyncFunction("lancer") { promise: Promise ->
      gestionnaire.appUpdateInfo
        .addOnSuccessListener { info -> promise.resolve(lancerFlux(info)) }
        .addOnFailureListener { e ->
          promise.reject("ERR_LANCEMENT", e.message ?: "Lancement impossible", e)
        }
      Unit
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("ouvrirFichePlay") {
      val activite = appContext.currentActivity ?: return@AsyncFunction false
      val id = activite.packageName
      val playStore = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$id"))
        .setPackage("com.android.vending")
      val web = Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$id"))
      runCatching { activite.startActivity(playStore) }.isSuccess ||
        runCatching { activite.startActivity(web) }.isSuccess
    }.runOnQueue(Queues.MAIN)
  }

  private fun lancerFlux(info: AppUpdateInfo): Boolean {
    // Téléchargement déjà terminé : il ne reste qu'à installer.
    if (info.installStatus() == InstallStatus.DOWNLOADED) {
      gestionnaire.completeUpdate()
      return true
    }
    val disponibilite = info.updateAvailability()
    val possible =
      (disponibilite == UpdateAvailability.UPDATE_AVAILABLE ||
        disponibilite == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) &&
        info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)
    val activite = appContext.currentActivity
    if (!possible || activite == null) return false
    return runCatching {
      gestionnaire.startUpdateFlowForResult(
        info,
        activite,
        AppUpdateOptions.defaultOptions(AppUpdateType.IMMEDIATE),
        CODE_DEMANDE
      )
    }.getOrDefault(false)
  }
}
