/**
 * API publique de l'annuaire des artisans (aucune authentification requise ;
 * le jeton éventuel est ajouté automatiquement par `services/api`).
 * Contrat : réponses `{ error: 0, data, meta? }`, erreurs `{ error: 1, message, errors? }`.
 */
import { trad } from '@/i18n';
import { getResource, postResource } from '@/services/api';
import type {
  ArtisanCard,
  ArtisanDetail,
  Avis,
  Commentaire,
  FamilleMetier,
  FiltresArtisans,
  Metier,
  PaginationMeta,
} from '@/types/artisan';

export type CanalContact = 'telephone' | 'whatsapp' | 'email';

export interface PageResultats<T> {
  data: T[];
  meta: PaginationMeta;
}

/** Résultat d'un envoi (POST) : jamais d'exception, le statut HTTP est conservé. */
export interface ResultatEnvoi<T> {
  ok: boolean;
  status: number;
  data?: T;
  message?: string;
  erreurs?: Record<string, string[]>;
}

export class ErreurApi extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ErreurApi';
    this.status = status;
  }
}

/** Message d'erreur réseau, traduit au moment de l'appel. */
const messageReseau = () =>
  trad(
    'Connexion au serveur impossible. Vérifiez votre connexion internet.',
    'Unable to reach the server. Check your internet connection.'
  );

const META_VIDE: PaginationMeta = { current_page: 1, last_page: 1, per_page: 0, total: 0 };

/** Retire les paramètres vides pour garder des URL propres. */
function nettoyerParams(params: Record<string, unknown>): Record<string, string | number> {
  const propres: Record<string, string | number> = {};
  Object.entries(params).forEach(([cle, valeur]) => {
    if (valeur === undefined || valeur === null || valeur === '' || valeur === false) return;
    propres[cle] = typeof valeur === 'boolean' ? 1 : (valeur as string | number);
  });
  return propres;
}

async function lire<T = any>(url: string, params: Record<string, unknown> = {}): Promise<T> {
  let res;
  try {
    res = await getResource(url, nettoyerParams(params));
  } catch (e: any) {
    const status = e?.response?.status ?? 0;
    throw new ErreurApi(
      status ? e?.response?.data?.message || trad(`Erreur serveur (${status})`, `Server error (${status})`) : messageReseau(),
      status
    );
  }
  if (!res || res.status >= 400 || res.data?.error !== 0) {
    throw new ErreurApi(
      res?.data?.message || trad('Réponse inattendue du serveur.', 'Unexpected server response.'),
      res?.status ?? 0
    );
  }
  return res.data as T;
}

async function envoyer<T>(url: string, corps: Record<string, unknown>): Promise<ResultatEnvoi<T>> {
  try {
    const res = await postResource(url, corps);
    if (res.status < 400 && res.data?.error === 0) {
      return { ok: true, status: res.status, data: res.data?.data as T, message: res.data?.message };
    }
    return { ok: false, status: res.status, message: res.data?.message, erreurs: res.data?.errors };
  } catch (e: any) {
    // 429 (limitation), 409, 5xx… sont rejetés par l'intercepteur axios.
    if (e?.response) {
      return {
        ok: false,
        status: e.response.status,
        message: e.response.data?.message,
        erreurs: e.response.data?.errors,
      };
    }
    return { ok: false, status: 0, message: messageReseau() };
  }
}

/** Premier message d'erreur lisible d'un envoi refusé. */
export function messageErreur(
  resultat: ResultatEnvoi<unknown>,
  parDefaut = trad('Une erreur est survenue.', 'An error occurred.')
): string {
  const premier = resultat.erreurs ? Object.values(resultat.erreurs)[0]?.[0] : undefined;
  if (premier) return premier;
  if (resultat.status === 429 && (!resultat.message || /too many/i.test(resultat.message))) {
    return trad(
      'Trop de tentatives. Patientez une minute avant de réessayer.',
      'Too many attempts. Please wait a minute before trying again.'
    );
  }
  return resultat.message || parDefaut;
}

// ─── Lecture ────────────────────────────────────────────────────────────────

export async function listerMetiers(): Promise<Metier[]> {
  const res = await lire<{ data: Metier[] }>('/metiers');
  return Array.isArray(res.data) ? res.data : [];
}

/** Familles de métiers actives, du plus d'artisans au moins puis du plus visité (accueil). */
export async function listerFamillesMetiers(): Promise<FamilleMetier[]> {
  const res = await lire<{ data: FamilleMetier[] }>('/familles-metiers');
  return Array.isArray(res.data) ? res.data.filter((f) => Array.isArray(f.metiers) && f.metiers.length > 0) : [];
}

export async function listerArtisans(filtres: FiltresArtisans = {}): Promise<PageResultats<ArtisanCard>> {
  const res = await lire<{ data: ArtisanCard[]; meta?: PaginationMeta }>('/artisans', { ...filtres });
  return {
    data: Array.isArray(res.data) ? res.data : [],
    meta: res.meta ?? { ...META_VIDE, total: res.data?.length ?? 0 },
  };
}

export async function listerArtisansVedette(limit = 8): Promise<ArtisanCard[]> {
  const res = await lire<{ data: ArtisanCard[] }>('/artisans-vedette', { limit });
  return Array.isArray(res.data) ? res.data : [];
}

export async function listerVillesArtisans(): Promise<string[]> {
  const res = await lire<{ data: string[] }>('/artisans-villes');
  return Array.isArray(res.data) ? res.data.filter(Boolean) : [];
}

/** Fiche publique d'un artisan ; `null` si introuvable (404). */
export async function obtenirArtisan(slugOuId: string | number): Promise<ArtisanDetail | null> {
  try {
    const res = await lire<{ data: ArtisanDetail }>(`/artisans/${encodeURIComponent(String(slugOuId))}`);
    return res.data ?? null;
  } catch (e) {
    if (e instanceof ErreurApi && e.status === 404) return null;
    throw e;
  }
}

export async function listerAvisArtisan(idArtisan: number, page = 1): Promise<PageResultats<Avis>> {
  const res = await lire<{ data: Avis[]; meta?: PaginationMeta }>(`/artisans/${idArtisan}/avis`, { page });
  return {
    data: Array.isArray(res.data) ? res.data : [],
    meta: res.meta ?? { ...META_VIDE, total: res.data?.length ?? 0 },
  };
}

export async function listerCommentairesRealisation(idRealisation: number): Promise<Commentaire[]> {
  const res = await lire<{ data: Commentaire[] }>(`/realisations/${idRealisation}/commentaires`);
  return Array.isArray(res.data) ? res.data : [];
}

// ─── Écriture ───────────────────────────────────────────────────────────────

export interface NouvelAvis {
  nom_auteur?: string;
  email_auteur?: string;
  note: number;
  commentaire: string;
}

export function publierAvis(idArtisan: number, avis: NouvelAvis): Promise<ResultatEnvoi<Avis>> {
  return envoyer<Avis>(`/artisans/${idArtisan}/avis`, nettoyerParams({ ...avis }));
}

export interface NouveauCommentaire {
  nom_auteur: string;
  contenu: string;
}

export function publierCommentaire(
  idRealisation: number,
  commentaire: NouveauCommentaire
): Promise<ResultatEnvoi<Commentaire>> {
  return envoyer<Commentaire>(`/realisations/${idRealisation}/commentaires`, { ...commentaire });
}

/** Statistique de mise en relation (silencieuse : n'empêche jamais le contact). */
export async function enregistrerContact(idArtisan: number, canal: CanalContact): Promise<void> {
  await envoyer(`/artisans/${idArtisan}/contact`, { canal });
}
