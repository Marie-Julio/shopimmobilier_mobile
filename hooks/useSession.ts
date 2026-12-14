import { getResource, postResource } from '@/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { jwtDecode } from 'jwt-decode';
import { useCallback, useEffect, useState } from 'react';

/**
 * ---------------------------------------------------------------------------
 * SESSION PARTAGÉE DE L'APPLICATION (SSO mobile)
 * ---------------------------------------------------------------------------
 * Une seule session pour toute l'app : AsyncStorage `token` / `role`.
 * L'état est gardé au niveau du module et diffusé à tous les hooks montés
 * (petit émetteur d'événements) : se connecter ou se déconnecter depuis un
 * écran met à jour immédiatement les en-têtes, favoris, badges, etc.
 *
 *   const { estConnecte, utilisateur, role, connecter, deconnecter } = useSession();
 *
 * Les écrans qui enregistrent le token autrement (ex. `useAuth().login`)
 * peuvent appeler `notifierChangementSession()` ; à défaut, chaque hook relit
 * le stockage quand son écran reprend le focus.
 */

export const CLE_TOKEN_SESSION = 'token';
export const CLE_ROLE_SESSION = 'role';

export type RoleSession = 'client' | 'artisan' | 'djamabizz' | 'agent' | 'administrateur' | string;

export interface UtilisateurSession {
  id_utilisateur: number;
  nom: string | null;
  prenom: string | null;
  email: string | null;
  telephone: string | null;
  role: RoleSession;
  photo_profil: string | null;
  dashboard?: string | null;
  artisan?: { id_artisan: number; slug: string; statut: string } | null;
  agent?: { id_agent: number } | null;
  [cle: string]: unknown;
}

export interface EtatSession {
  token: string | null;
  role: RoleSession | null;
  utilisateur: UtilisateurSession | null;
}

const ETAT_VIDE: EtatSession = { token: null, role: null, utilisateur: null };

let etat: EtatSession = ETAT_VIDE;
let initialise = false;
let chargementEnCours: Promise<EtatSession> | null = null;
const abonnes = new Set<(e: EtatSession) => void>();

function diffuser(nouvel: EtatSession) {
  etat = nouvel;
  initialise = true;
  abonnes.forEach((cb) => cb(etat));
}

/** Rôle contenu dans le JWT (claim `role`), sans appel réseau. */
export function roleDuToken(token?: string | null): string | null {
  if (!token) return null;
  try {
    const decoded: any = jwtDecode(token);
    return typeof decoded?.role === 'string' ? decoded.role.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

async function lireStockage(): Promise<{ token: string | null; role: string | null }> {
  const [[, token], [, role]] = await AsyncStorage.multiGet([CLE_TOKEN_SESSION, CLE_ROLE_SESSION]);
  return { token: token || null, role: (role || roleDuToken(token) || null) as string | null };
}

/** Interroge `GET /me` ; 401 = session expirée (le token est alors effacé). */
async function chargerUtilisateur(token: string, roleLocal: string | null): Promise<EtatSession> {
  try {
    const res = await getResource('/me');
    if (res.status === 401) {
      await AsyncStorage.multiRemove([CLE_TOKEN_SESSION, CLE_ROLE_SESSION]);
      return ETAT_VIDE;
    }
    if (res.status < 400 && res.data && (res.data.id_utilisateur || res.data.email)) {
      const { error: _e, ...utilisateur } = res.data;
      const role = String(utilisateur.role || roleLocal || '').toLowerCase() || null;
      if (role && role !== roleLocal) await AsyncStorage.setItem(CLE_ROLE_SESSION, role);
      // L'intercepteur a pu rafraîchir le token pendant l'appel.
      const tokenActuel = (await AsyncStorage.getItem(CLE_TOKEN_SESSION)) || token;
      return { token: tokenActuel, role, utilisateur: utilisateur as UtilisateurSession };
    }
  } catch {
    // Hors ligne : on garde la session locale, le profil sera rechargé plus tard.
  }
  return { token, role: roleLocal, utilisateur: etat.token === token ? etat.utilisateur : null };
}

/** Relit le stockage et recharge le profil (`GET /me`), puis prévient tous les hooks. */
export function rafraichirSession(): Promise<EtatSession> {
  if (chargementEnCours) return chargementEnCours;
  chargementEnCours = (async () => {
    try {
      const { token, role } = await lireStockage();
      const nouvel = token ? await chargerUtilisateur(token, role) : ETAT_VIDE;
      diffuser(nouvel);
      return nouvel;
    } finally {
      chargementEnCours = null;
    }
  })();
  return chargementEnCours;
}

/**
 * À appeler après avoir modifié `token` / `role` hors de ce hook
 * (ex. `useAuth().login`) : resynchronise tous les écrans montés.
 */
export const notifierChangementSession = () => rafraichirSession();

/** Enregistre une nouvelle session (réponse de /login ou /auth/register/verify-code). */
export async function connecterSession(
  token: string,
  role?: string | null,
  utilisateur?: Partial<UtilisateurSession> | null
): Promise<EtatSession> {
  const roleFinal = (role || utilisateur?.role || roleDuToken(token) || '').toString().trim().toLowerCase();
  await AsyncStorage.setItem(CLE_TOKEN_SESSION, token);
  if (roleFinal) await AsyncStorage.setItem(CLE_ROLE_SESSION, roleFinal);
  else await AsyncStorage.removeItem(CLE_ROLE_SESSION);
  // Affichage immédiat avec les données de connexion, puis profil complet via /me.
  diffuser({
    token,
    role: roleFinal || null,
    utilisateur: utilisateur ? ({ ...utilisateur, role: roleFinal } as UtilisateurSession) : null,
  });
  return rafraichirSession();
}

/** Déconnexion : `POST /logout` sans attendre + effacement de la session locale. */
export async function deconnecterSession(): Promise<void> {
  const token = await AsyncStorage.getItem(CLE_TOKEN_SESSION);
  if (token) {
    // En-tête explicite : le token est effacé juste après, avant que l'intercepteur ne le relise.
    postResource('/logout', {}, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }
  await AsyncStorage.multiRemove([CLE_TOKEN_SESSION, CLE_ROLE_SESSION]);
  diffuser(ETAT_VIDE);
}

/** État courant (lecture synchrone hors composant). */
export const getSessionCourante = (): EtatSession => etat;

/** Abonnement bas niveau aux changements de session (hors composants React). */
export function ecouterSession(cb: (e: EtatSession) => void): () => void {
  abonnes.add(cb);
  return () => {
    abonnes.delete(cb);
  };
}

export const nomComplet = (u?: Pick<UtilisateurSession, 'prenom' | 'nom'> | null): string =>
  [u?.prenom, u?.nom].filter(Boolean).join(' ').trim();

export default function useSession() {
  const [local, setLocal] = useState<EtatSession>(etat);
  const [chargement, setChargement] = useState(!initialise);

  useEffect(() => {
    const desabonner = ecouterSession((e) => {
      setLocal(e);
      setChargement(false);
    });
    if (!initialise) {
      rafraichirSession().finally(() => setChargement(false));
    } else {
      setLocal(etat);
    }
    return desabonner;
  }, []);

  // Session modifiée par un autre espace (useAuth, garde djamabizz…) pendant que l'écran était masqué.
  useFocusEffect(
    useCallback(() => {
      let actif = true;
      lireStockage()
        .then(({ token }) => {
          if (actif && initialise && token !== etat.token) rafraichirSession();
        })
        .catch(() => {});
      return () => {
        actif = false;
      };
    }, [])
  );

  const connecter = useCallback(
    (token: string, role?: string | null, utilisateur?: Partial<UtilisateurSession> | null) =>
      connecterSession(token, role, utilisateur),
    []
  );
  const deconnecter = useCallback(() => deconnecterSession(), []);
  const rafraichir = useCallback(() => rafraichirSession(), []);

  return {
    chargement,
    token: local.token,
    role: local.role,
    utilisateur: local.utilisateur,
    estConnecte: Boolean(local.token),
    connecter,
    deconnecter,
    rafraichir,
  };
}

export { useSession };
