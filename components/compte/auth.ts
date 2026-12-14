/**
 * Appels d'authentification de l'espace client (connexion, inscription par
 * code à 6 chiffres, mot de passe oublié). Mêmes routes que les autres
 * espaces de l'app : une seule session pour toute l'application.
 */
import { postResource } from '@/services/api';

export type ReponseAuth = {
  error: number;
  message?: string;
  role?: string;
  dashboard?: string;
  user?: {
    id_utilisateur: number;
    nom: string | null;
    prenom: string | null;
    email: string | null;
    telephone: string | null;
    role: string;
    photo_profil: string | null;
  };
  token?: { access_token: string; token_type: string; expires_in: number };
  errors?: Record<string, string[]>;
  code_invalide?: boolean;
};

export type DonneesInscriptionClient = {
  prenom: string;
  nom: string;
  telephone: string;
  email: string;
  password: string;
  password_confirmation: string;
};

/** `identifiant` = e-mail OU numéro de téléphone. */
export const connecterCompte = (identifiant: string, password: string) =>
  postResource<ReponseAuth>('/login', { email: identifiant.trim(), password });

export const demanderCodeInscriptionClient = (donnees: DonneesInscriptionClient) =>
  postResource<ReponseAuth>('/auth/register/request-code', { ...donnees, typeCompte: 'client' });

export const verifierCodeInscriptionClient = (email: string, code: string) =>
  postResource<ReponseAuth>('/auth/register/verify-code', { email: email.trim(), code });

export const renvoyerCodeInscriptionClient = (email: string) =>
  postResource<ReponseAuth>('/auth/register/resend-code', { email: email.trim() });

export const demanderCodeMotDePasse = (email: string) =>
  postResource<ReponseAuth>('/mobile/password/request-code', { email: email.trim() });

export const verifierCodeMotDePasse = (email: string, code: string) =>
  postResource<ReponseAuth>('/mobile/password/verify-code', { email: email.trim(), code });

export const reinitialiserMotDePasse = (email: string, code: string, password: string, password_confirmation: string) =>
  postResource<ReponseAuth>('/mobile/password/reset', { email: email.trim(), code, password, password_confirmation });
