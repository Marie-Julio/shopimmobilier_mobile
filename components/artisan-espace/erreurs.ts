import { trad } from '@/i18n';
import { showAlert } from '@/utils/alert';
import Toast from 'react-native-toast-message';

/**
 * Lecture des erreurs réseau / serveur pour afficher un message précis plutôt
 * qu'un « Erreur » générique (même logique que l'espace DjamaBizz).
 * Textes en français ou en anglais selon la langue active au moment de l'appel.
 */
export function decrireErreur(e: any, titreParDefaut = trad('Erreur', 'Error')): { titre: string; message: string } {
  if (!e?.response) {
    if (String(e?.message ?? '').includes('Network')) {
      return {
        titre: trad('Pas de connexion', 'No connection'),
        message: trad(
          'Impossible de joindre le serveur. Vérifiez votre connexion internet et réessayez.',
          'Unable to reach the server. Check your internet connection and try again.'
        ),
      };
    }
    return {
      titre: trad('Serveur injoignable', 'Server unreachable'),
      message: trad(
        'Le serveur ne répond pas actuellement. Réessayez dans quelques instants.',
        'The server is not responding right now. Please try again in a few moments.'
      ),
    };
  }
  return decrireReponse(e.response, titreParDefaut);
}

/** Message adapté à une réponse HTTP d'erreur (renvoyée ou levée). */
export function decrireReponse(res: any, titreParDefaut = trad('Erreur', 'Error')): { titre: string; message: string } {
  const status: number = res?.status ?? 0;
  const messageServeur: string | undefined =
    typeof res?.data?.message === 'string' && res.data.message ? res.data.message : undefined;

  if (status === 401) {
    return { titre: trad('Session expirée', 'Session expired'), message: messageServeur || trad('Merci de vous reconnecter.', 'Please sign in again.') };
  }
  if (status === 403) {
    return {
      titre: trad('Accès refusé', 'Access denied'),
      message: messageServeur || trad("Cette action n'est pas autorisée.", 'This action is not allowed.'),
    };
  }
  if (status === 404) {
    return {
      titre: trad('Introuvable', 'Not found'),
      message: messageServeur || trad("L'élément demandé n'existe plus.", 'The requested item no longer exists.'),
    };
  }
  if (status === 409) {
    return {
      titre: trad('Conflit', 'Conflict'),
      message: messageServeur || trad('Cette opération est impossible.', 'This operation is not possible.'),
    };
  }
  if (status === 422) {
    const premier = premiereErreur(res?.data?.errors);
    return {
      titre: trad('Champs invalides', 'Invalid fields'),
      message: premier || messageServeur || trad('Vérifiez les informations saisies.', 'Check the information you entered.'),
    };
  }
  if (status === 429) {
    // « Too Many Attempts. » est le message brut de Laravel : on le remplace par un texte explicite.
    const messageExplicite = messageServeur && messageServeur !== 'Too Many Attempts.';
    return {
      titre: trad('Trop de tentatives', 'Too many attempts'),
      message: messageExplicite
        ? messageServeur!
        : trad('Trop de tentatives. Patientez une minute puis réessayez.', 'Too many attempts. Wait a minute and try again.'),
    };
  }
  if (status >= 500) {
    return {
      titre: trad('Problème serveur', 'Server problem'),
      message: trad('Une erreur est survenue côté serveur. Réessayez plus tard.', 'A server error occurred. Please try again later.'),
    };
  }
  return {
    titre: titreParDefaut,
    message: messageServeur || trad('Une erreur inattendue est survenue.', 'An unexpected error occurred.'),
  };
}

function premiereErreur(errors: any): string | null {
  if (!errors || typeof errors !== 'object') return null;
  for (const valeur of Object.values(errors)) {
    if (Array.isArray(valeur) && valeur.length) return String(valeur[0]);
    if (typeof valeur === 'string') return valeur;
  }
  return null;
}

/**
 * `errors` Laravel → { champ: premier message }. Les clés indexées
 * (`metiers.0`, `images.2`) sont ramenées à leur champ (`metiers`, `images`).
 */
export function erreursDeChamps(errors: any): Record<string, string> {
  const resultat: Record<string, string> = {};
  if (!errors || typeof errors !== 'object') return resultat;
  Object.entries(errors).forEach(([cle, valeur]) => {
    const champ = cle.split('.')[0];
    const message = Array.isArray(valeur) ? valeur[0] : valeur;
    if (message && !resultat[champ]) resultat[champ] = String(message);
  });
  return resultat;
}

export function toastSucces(texte: string, detail?: string) {
  Toast.show({ type: 'success', text1: texte, text2: detail, visibilityTime: 2500 });
}

export function toastErreur(texte: string, detail?: string) {
  Toast.show({ type: 'error', text1: texte, text2: detail, visibilityTime: 3500 });
}

/** Affiche l'erreur d'une requête (exception réseau ou réponse 4xx/5xx). */
export function alerterErreur(e: any, titreParDefaut = trad('Erreur', 'Error')) {
  const { titre, message } = decrireErreur(e, titreParDefaut);
  showAlert(titre, message);
}

/** Affiche l'erreur d'une réponse non levée (400/401/403/404/422). */
export function alerterReponse(res: any, titreParDefaut = trad('Erreur', 'Error')) {
  const { titre, message } = decrireReponse(res, titreParDefaut);
  showAlert(titre, message);
}

/** Demande de confirmation (fonctionne aussi sur le web). */
export function confirmer(titre: string, message: string, libelle = trad('Confirmer', 'Confirm')): Promise<boolean> {
  return new Promise((resolve) => {
    showAlert(titre, message, [
      { text: trad('Annuler', 'Cancel'), style: 'cancel', onPress: () => resolve(false) },
      { text: libelle, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}
