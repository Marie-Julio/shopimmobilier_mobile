/**
 * Types partagés du module Artisans (contrat de l'API Laravel).
 * Les chemins de fichiers (photo_profil, chemin, fichier...) sont RELATIFS au
 * disque public : utiliser `urlStockage()` (utils/stockage.ts) pour les afficher.
 */

export type Disponibilite = 'disponible' | 'occupe' | 'indisponible';
export type StatutArtisan = 'actif' | 'en_attente' | 'suspendu';
export type StatutAvis = 'publie' | 'signale' | 'masque';

export interface Metier {
  id_metier: number;
  nom_fr: string;
  nom_en: string;
  slug: string;
  icone: string | null;
  description_fr?: string | null;
  description_en?: string | null;
  /** Présent dans le contexte d'un artisan. */
  principal?: boolean;
  /** Présent dans GET /metiers. */
  nombre_artisans?: number;
  /** Chemin relatif (disque public) de l'image du métier. */
  image?: string | null;
  id_famille?: number | null;
  famille?: { id_famille: number; slug: string; nom_fr: string; nom_en: string } | null;
}

/** Famille de métiers (GET /familles-metiers), métiers triés du plus d'artisans au moins. */
export interface FamilleMetier {
  id_famille: number;
  nom_fr: string;
  nom_en: string;
  slug: string;
  icone: string | null;
  image: string | null;
  description_fr?: string | null;
  description_en?: string | null;
  nombre_artisans?: number;
  nombre_metiers?: number;
  metiers: Metier[];
}

export interface ArtisanImage {
  id_image: number;
  id_realisation: number | null;
  chemin: string;
  legende: string | null;
  ordre: number;
}

export interface Realisation {
  id_realisation: number;
  titre: string;
  description: string | null;
  lieu: string | null;
  date_realisation: string | null;
  id_metier: number | null;
  metier: Metier | null;
  images: ArtisanImage[];
  nombre_commentaires: number;
  created_at: string;
}

export interface Diplome {
  id_diplome: number;
  intitule: string;
  etablissement: string | null;
  annee: number | null;
  verifie: boolean;
  /** Uniquement dans l'espace artisan / l'admin. */
  fichier?: string | null;
}

export interface ArtisanCard {
  id_artisan: number;
  slug: string;
  nom_affiche: string;
  nom_entreprise: string | null;
  prenom: string | null;
  nom: string | null;
  photo_profil: string | null;
  photo_couverture: string | null;
  ville: string | null;
  commune: string | null;
  quartier: string | null;
  latitude: number | null;
  longitude: number | null;
  annees_experience: number;
  disponibilite: Disponibilite;
  verifie: boolean;
  en_vedette: boolean;
  note_moyenne: number;
  nombre_avis: number;
  nombre_realisations: number;
  telephone: string | null;
  whatsapp: string | null;
  /** V2 : coordonnées masquées (téléphone/WhatsApp/e-mail à null) → proposer « Demander un devis ». */
  contact_masque?: boolean;
  metier_principal: Metier | null;
  metiers: Metier[];
  distance_km: number | null;
}

export interface ArtisanDetail extends ArtisanCard {
  bio: string | null;
  email_pro: string | null;
  site_web: string | null;
  facebook: string | null;
  adresse: string | null;
  pays: string | null;
  zone_intervention: string | null;
  tarif_indicatif: string | null;
  vues: number;
  membre_depuis: string;
  realisations: Realisation[];
  galerie: ArtisanImage[];
  diplomes: Diplome[];
  repartition_notes: Record<'1' | '2' | '3' | '4' | '5', number>;
}

export interface ProfilCompletion {
  pourcentage: number;
  manquants: string[];
}

export interface ArtisanPrive extends ArtisanDetail {
  statut: StatutArtisan;
  contacts: number;
  utilisateur: {
    id_utilisateur: number;
    nom: string | null;
    prenom: string | null;
    email: string;
    telephone: string | null;
    photo_profil: string | null;
  };
  profil_completion: ProfilCompletion;
}

export interface Avis {
  id_avis: number;
  nom_auteur: string;
  note: number;
  commentaire: string;
  reponse: string | null;
  reponse_at: string | null;
  created_at: string;
  /** Espace artisan / admin uniquement. */
  statut?: StatutAvis;
}

export interface Commentaire {
  id_commentaire: number;
  id_realisation: number;
  nom_auteur: string;
  contenu: string;
  created_at: string;
  statut?: 'publie' | 'masque';
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ReponseListe<T> {
  error: 0 | 1;
  data: T[];
  meta: PaginationMeta;
}

export interface TableauDeBordArtisan {
  vues: number;
  contacts: number;
  note_moyenne: number;
  nombre_avis: number;
  nombre_realisations: number;
  nombre_images: number;
  nombre_diplomes: number;
  avis_recents: Avis[];
  profil_completion: ProfilCompletion;
  statut: StatutArtisan;
  verifie: boolean;
  en_vedette: boolean;
}

export interface FiltresArtisans {
  q?: string;
  famille?: string;
  metier?: string;
  ville?: string;
  commune?: string;
  note_min?: number;
  disponible?: 1;
  verifie?: 1;
  lat?: number;
  lng?: number;
  rayon_km?: number;
  tri?: 'pertinence' | 'note' | 'avis' | 'recent' | 'experience' | 'distance';
  page?: number;
  per_page?: number;
}
