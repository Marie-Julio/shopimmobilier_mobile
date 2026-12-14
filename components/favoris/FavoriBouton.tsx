/**
 * Bouton « favori » (cœur) pour une propriété, un artisan ou un agent.
 *
 *   <FavoriBouton type="artisan" id={artisan.id_artisan} couleur="#fff" />
 *
 * Les identifiants favoris de l'utilisateur sont chargés UNE fois
 * (GET /mes-favoris/ids) et gardés dans un cache de module partagé par tous
 * les boutons ; l'ajout / le retrait est optimiste (annulé en cas d'échec).
 * Non connecté → ouverture de « Mon compte » puis retour à l'écran courant.
 */
import { demanderRetourApresConnexion } from '@/components/compte/outils';
import { ecouterSession, getSessionCourante, rafraichirSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { ajouterFavori, estOk, getIdsFavoris, retirerFavori } from '@/services/abonnements';
import type { IdsFavoris, TypeFavori } from '@/types/abonnement';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable } from 'react-native';

export interface FavoriBoutonProps {
  type: TypeFavori;
  id: number;
  taille?: number;
  /** Couleur du cœur vide (le cœur plein est toujours rouge). */
  couleur?: string;
}

export const COULEUR_FAVORI = '#EF4444';

// ── Cache de module ────────────────────────────────────────────────────────

const VIDE: IdsFavoris = { propriete: [], artisan: [], agent: [] };
let ids: IdsFavoris = VIDE;
let tokenCharge: string | null = null;
let chargementEnCours: Promise<void> | null = null;
const abonnes = new Set<() => void>();

function definir(nouveaux: IdsFavoris) {
  ids = nouveaux;
  abonnes.forEach((cb) => cb());
}

function abonner(cb: () => void) {
  abonnes.add(cb);
  return () => {
    abonnes.delete(cb);
  };
}

const normaliser = (liste: unknown): number[] =>
  Array.isArray(liste) ? liste.map(Number).filter((n) => Number.isFinite(n)) : [];

/** Charge (ou recharge avec `force`) les identifiants favoris de la session courante. */
export function chargerIdsFavoris(force = false): Promise<void> {
  const { token } = getSessionCourante();
  if (!token) {
    tokenCharge = null;
    if (ids !== VIDE) definir(VIDE);
    return Promise.resolve();
  }
  if (!force && tokenCharge === token) return chargementEnCours ?? Promise.resolve();
  tokenCharge = token;
  const promesse = getIdsFavoris()
    .then((res) => {
      if (tokenCharge !== token) return;
      if (estOk(res)) {
        const d = res.data.data ?? VIDE;
        definir({ propriete: normaliser(d.propriete), artisan: normaliser(d.artisan), agent: normaliser(d.agent) });
      } else if (res.status === 401) {
        tokenCharge = null;
        rafraichirSession();
      } else {
        tokenCharge = null;
      }
    })
    .catch(() => {
      // Hors ligne : nouvel essai au prochain affichage.
      if (tokenCharge === token) tokenCharge = null;
    })
    .finally(() => {
      if (chargementEnCours === promesse) chargementEnCours = null;
    });
  chargementEnCours = promesse;
  return promesse;
}

// Connexion / déconnexion / changement de compte : le cache suit la session.
ecouterSession((e) => {
  if (e.token !== tokenCharge) chargerIdsFavoris();
});

/** Vrai si l'élément est dans les favoris (se met à jour en direct). */
export function useEstFavori(type: TypeFavori, id: number): boolean {
  return useSyncExternalStore(
    abonner,
    () => ids[type].includes(Number(id)),
    () => false
  );
}

/** Identifiants favoris d'un type (se met à jour en direct). */
export function useIdsFavoris(type: TypeFavori): number[] {
  return useSyncExternalStore(abonner, () => ids[type], () => VIDE[type]);
}

export type ResultatBascule = 'ajoute' | 'retire' | 'connexion' | 'erreur';

function avecOuSans(type: TypeFavori, id: number, present: boolean): IdsFavoris {
  const sans = ids[type].filter((x) => x !== id);
  return { ...ids, [type]: present ? [...sans, id] : sans };
}

/** Ajoute ou retire un favori (mise à jour optimiste, annulée en cas d'échec). */
export async function basculerFavori(type: TypeFavori, idBrut: number): Promise<ResultatBascule> {
  const id = Number(idBrut);
  if (!getSessionCourante().token) return 'connexion';
  const etait = ids[type].includes(id);
  definir(avecOuSans(type, id, !etait));
  try {
    const res = etait ? await retirerFavori(type, id) : await ajouterFavori(type, id);
    // Retrait d'un favori déjà absent (404) : l'état final est le bon.
    if (res.status < 400 || (etait && res.status === 404)) return etait ? 'retire' : 'ajoute';
    definir(avecOuSans(type, id, etait));
    if (res.status === 401) {
      rafraichirSession();
      return 'connexion';
    }
    return 'erreur';
  } catch {
    definir(avecOuSans(type, id, etait));
    return 'erreur';
  }
}

/** Ouvre « Mon compte » (connexion) puis revient à l'écran courant. */
export function ouvrirConnexion() {
  demanderRetourApresConnexion();
  router.push('/compte' as Href);
}

// ── Composant ──────────────────────────────────────────────────────────────

// Abonnement léger à la session (pas de relecture du stockage par bouton :
// une liste peut afficher des dizaines de cœurs).
const abonnerSession = (cb: () => void) => ecouterSession(() => cb());
let initialisationDemandee = false;

export default function FavoriBouton({ type, id, taille = 22, couleur = '#64748B' }: FavoriBoutonProps) {
  const { tr } = useLangue();
  const session = useSyncExternalStore(abonnerSession, getSessionCourante, getSessionCourante);
  const estConnecte = Boolean(session.token);
  const actif = useEstFavori(type, id);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    if (!initialisationDemandee) {
      initialisationDemandee = true;
      if (!getSessionCourante().token) rafraichirSession();
    }
  }, []);

  useEffect(() => {
    if (estConnecte) chargerIdsFavoris();
  }, [estConnecte]);

  const surPress = async () => {
    if (occupe) return;
    setOccupe(true);
    try {
      // Session peut-être pas encore relue au démarrage de l'app.
      if (!getSessionCourante().token && !(await rafraichirSession()).token) {
        ouvrirConnexion();
        return;
      }
      const resultat = await basculerFavori(type, id);
      if (resultat === 'connexion') ouvrirConnexion();
      else if (resultat === 'erreur') {
        showAlert(
          tr('Favoris', 'Favorites'),
          tr(
            'Impossible de mettre à jour vos favoris pour le moment. Vérifiez votre connexion et réessayez.',
            'Unable to update your favorites right now. Please check your connection and try again.'
          )
        );
      }
    } finally {
      setOccupe(false);
    }
  };

  return (
    <Pressable
      onPress={surPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={actif ? tr('Retirer des favoris', 'Remove from favorites') : tr('Ajouter aux favoris', 'Add to favorites')}
      accessibilityState={{ selected: actif, busy: occupe }}
      style={({ pressed }) => ({ opacity: pressed || occupe ? 0.6 : 1 })}
      testID={`favori-${type}-${id}`}
    >
      <Ionicons name={actif ? 'heart' : 'heart-outline'} size={taille} color={actif ? COULEUR_FAVORI : couleur} />
    </Pressable>
  );
}
