import {
  deleteResource,
  getResource,
  patchResource,
  postFile,
  postResource,
  putResource,
} from '@/services/api';
import type {
  ArtisanImage,
  ArtisanPrive,
  Avis,
  Commentaire,
  Diplome,
  Metier,
  PaginationMeta,
  Realisation,
  TableauDeBordArtisan,
} from '@/types/artisan';
import type { AxiosResponse } from 'axios';

/**
 * ---------------------------------------------------------------------------
 * ESPACE ARTISAN — appels API (voir CONTRACT.md §3 « Artisan space »)
 * ---------------------------------------------------------------------------
 * Toutes les routes `/artisan/*` exigent un token de rôle « artisan ».
 * Les réponses 400/401/403/404/422 ne lèvent PAS d'exception (intercepteur
 * axios / postFile) : toujours tester `reponseOk(res)`.
 */

export type Reponse<T> = { error: number; message?: string; data: T; errors?: Record<string, string[]> };
export type ReponsePaginee<T> = Reponse<T[]> & { meta?: PaginationMeta };

/** Résumé de l'abonnement artisan renvoyé par GET /artisan/dashboard (V2). */
export type ResumeAbonnementArtisan = { actif: boolean; date_fin: string | null; jours_restants: number | null };

/** GET /artisan/dashboard (V1 + demandes de devis et abonnement, CONTRACT-V2 §4). */
export type TableauDeBordArtisanV2 = TableauDeBordArtisan & {
  demandes_nouvelles?: number;
  demandes_total?: number;
  abonnement?: ResumeAbonnementArtisan | null;
};

export type CommentaireArtisan = Commentaire & {
  realisation?: { id_realisation: number; titre: string } | null;
};

export type ReponseConnexion = {
  error: number;
  message?: string;
  role?: string;
  dashboard?: string;
  user?: {
    id_utilisateur: number;
    nom: string | null;
    prenom: string | null;
    email: string;
    telephone: string | null;
    role: string;
    photo_profil: string | null;
  };
  token?: { access_token: string; token_type: string; expires_in: number; refresh_expires_in?: number };
  errors?: Record<string, string[]>;
  code_invalide?: boolean;
};

const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000/api').replace(/\/+$/, '');

/** Succès selon la convention de l'API : HTTP < 400 et `error === 0`. */
export function reponseOk(res?: AxiosResponse<any> | null): boolean {
  return !!res && res.status < 400 && res.data?.error === 0;
}

// ── Authentification / inscription ─────────────────────────────────────────

/** `identifiant` = e-mail OU numéro de téléphone. */
export const connexion = (identifiant: string, password: string) =>
  postResource<ReponseConnexion>('/login', { email: identifiant.trim(), password });

export type DonneesInscriptionArtisan = {
  prenom: string;
  nom: string;
  nom_entreprise?: string;
  telephone: string;
  email: string;
  metiers: number[];
  ville?: string;
  commune?: string;
  password: string;
  password_confirmation: string;
};

export const demanderCodeInscription = (donnees: DonneesInscriptionArtisan) =>
  postResource<ReponseConnexion>('/auth/register/request-code', { ...donnees, typeCompte: 'artisan' });

export const verifierCodeInscription = (email: string, code: string) =>
  postResource<ReponseConnexion>('/auth/register/verify-code', { email: email.trim(), code });

export const renvoyerCodeInscription = (email: string) =>
  postResource<ReponseConnexion>('/auth/register/resend-code', { email: email.trim() });

export const demanderCodeMotDePasse = (email: string) =>
  postResource<ReponseConnexion>('/mobile/password/request-code', { email: email.trim() });

export const verifierCodeMotDePasse = (email: string, code: string) =>
  postResource<ReponseConnexion>('/mobile/password/verify-code', { email: email.trim(), code });

export const reinitialiserMotDePasse = (
  email: string,
  code: string,
  password: string,
  password_confirmation: string
) =>
  postResource<ReponseConnexion>('/mobile/password/reset', {
    email: email.trim(),
    code,
    password,
    password_confirmation,
  });

export const changerMotDePasse = (current_password: string, password: string, password_confirmation: string) =>
  postResource<Reponse<null>>('/change-password', { current_password, password, password_confirmation });

/**
 * Invalide côté serveur un token qui n'a PAS été enregistré (ex. compte non
 * artisan refusé à la connexion). On passe par fetch : l'instance axios
 * remplacerait l'en-tête par le token de la session en cours.
 */
export function invaliderToken(token: string) {
  fetch(`${API_URL}/logout`, {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

// ── Référentiel public ─────────────────────────────────────────────────────

export const listerMetiers = () => getResource<Reponse<Metier[]>>('/metiers');

// ── Espace artisan ─────────────────────────────────────────────────────────

export const lireMoi = () => getResource<Reponse<ArtisanPrive>>('/artisan/me');

export const lireTableauDeBord = () => getResource<Reponse<TableauDeBordArtisanV2>>('/artisan/dashboard');

/** Profil : JSON simple, ou multipart (`FormData`) quand des photos sont envoyées. */
export const majProfil = (donnees: Record<string, any> | FormData) =>
  typeof FormData !== 'undefined' && donnees instanceof FormData
    ? postFile<Reponse<ArtisanPrive>>('/artisan/profil', donnees)
    : postResource<Reponse<ArtisanPrive>>('/artisan/profil', donnees);

export const majMetiers = (metiers: number[], principal: number) =>
  putResource<Reponse<Metier[]>>('/artisan/metiers', { metiers, principal });

export const listerRealisations = () => getResource<Reponse<Realisation[]>>('/artisan/realisations');

export const enregistrerRealisation = (formData: FormData, id?: number | null) =>
  postFile<Reponse<Realisation>>(id ? `/artisan/realisations/${id}` : '/artisan/realisations', formData);

export const supprimerRealisation = (id: number) => deleteResource<Reponse<null>>(`/artisan/realisations/${id}`);

export const listerGalerie = () => getResource<Reponse<ArtisanImage[]>>('/artisan/galerie');

export const ajouterGalerie = (formData: FormData) => postFile<Reponse<ArtisanImage[]>>('/artisan/galerie', formData);

export const majImageGalerie = (id: number, donnees: { legende?: string | null; ordre?: number }) =>
  patchResource<Reponse<ArtisanImage>>(`/artisan/galerie/${id}`, donnees);

export const supprimerImageGalerie = (id: number) => deleteResource<Reponse<null>>(`/artisan/galerie/${id}`);

export const listerDiplomes = () => getResource<Reponse<Diplome[]>>('/artisan/diplomes');

export const enregistrerDiplome = (formData: FormData, id?: number | null) =>
  postFile<Reponse<Diplome>>(id ? `/artisan/diplomes/${id}` : '/artisan/diplomes', formData);

export const supprimerDiplome = (id: number) => deleteResource<Reponse<null>>(`/artisan/diplomes/${id}`);

export const listerAvis = (page = 1) => getResource<ReponsePaginee<Avis>>('/artisan/avis', { page });

export const repondreAvis = (id: number, reponse: string) =>
  postResource<Reponse<Avis>>(`/artisan/avis/${id}/reponse`, { reponse });

export const signalerAvis = (id: number, motif?: string) =>
  postResource<Reponse<Avis>>(`/artisan/avis/${id}/signaler`, { motif: motif?.trim() || null });

export const listerCommentaires = (page = 1) =>
  getResource<ReponsePaginee<CommentaireArtisan>>('/artisan/commentaires', { page });

export const masquerCommentaire = (id: number) => deleteResource<Reponse<null>>(`/artisan/commentaires/${id}`);
