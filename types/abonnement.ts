/**
 * Types du module abonnements / demandes / favoris / notifications
 * (contrat de l'API Laravel — voir CONTRACT-V2).
 */
import type { ArtisanCard, Metier, PaginationMeta } from './artisan';

export type CibleAbonnement = 'artisan' | 'client' | 'agent';
export type PeriodeAbonnement = 'hebdomadaire' | 'mensuel' | 'annuel';
export type StatutSouscription = 'en_attente' | 'actif' | 'expire' | 'annule' | 'echoue';
export type StatutPaiement = 'en_attente' | 'reussi' | 'echoue' | 'annule';
export type StatutDemande = 'nouvelle' | 'vue' | 'en_cours' | 'terminee' | 'refusee' | 'annulee';
export type TypeFavori = 'propriete' | 'artisan' | 'agent';
export type MoyenPaiement = 'djomy' | 'fedapay';

/** GET /paiements/moyens : moyens de paiement en ligne proposés par l'API. */
export interface MoyenPaiementDisponible {
  code: MoyenPaiement;
  actif: boolean;
  /** Devise débitée par le prestataire (GNF pour Djomy, XOF pour FedaPay). */
  devise: string;
  /** FedaPay : nombre de GNF pour 1 XOF. */
  taux?: number | null;
  /** FedaPay : montant minimum accepté, en XOF. */
  minimum_xof?: number | null;
}

/** Montant réellement débité par le prestataire (après conversion éventuelle). */
export interface FacturationPaiement {
  moyen_paiement?: MoyenPaiement | null;
  montant_facture?: number | null;
  devise_facture?: string | null;
}

export interface PlanAbonnement {
  id_plan: number;
  cible: CibleAbonnement;
  periode: PeriodeAbonnement;
  nom_fr: string;
  nom_en: string;
  description_fr: string | null;
  description_en: string | null;
  avantages_fr: string[];
  avantages_en: string[];
  duree_jours: number;
  prix_base: number;
  taux_reduction: number;
  prix: number;
  economie: number;
  devise: string;
  populaire: boolean;
  actif: boolean;
  ordre: number;
}

export interface ParametresPublics {
  client_demandes_gratuites: number;
  client_quota_periode: 'total' | 'mensuel';
  artisan_contact_public: boolean;
  devise: string;
}

export interface Souscription {
  id_souscription: number;
  id_plan: number | null;
  cible: CibleAbonnement;
  periode: PeriodeAbonnement;
  libelle: string;
  duree_jours: number;
  montant: number;
  devise: string;
  date_debut: string | null;
  date_fin: string | null;
  jours_restants: number;
  statut: StatutSouscription;
  en_cours: boolean;
  mode_paiement: 'djomy' | 'fedapay' | 'manuel' | 'simulation';
  reference: string;
  created_at: string;
}

export interface QuotaDemandes {
  gratuites: number;
  utilisees: number;
  restantes: number;
  periode: 'total' | 'mensuel';
  abonnement_actif: boolean;
  peut_demander: boolean;
}

export interface MonAbonnement {
  cible: CibleAbonnement;
  actif: boolean;
  souscription_active: Souscription | null;
  historique: Souscription[];
  quota: QuotaDemandes | null;
  plans: PlanAbonnement[];
}

export interface ReponseSouscription extends FacturationPaiement {
  error: 0;
  message: string;
  reference: string;
  lien_paiement: string | null;
  simulation: boolean;
  souscription: Souscription;
  /** Nombre de GNF pour 1 XOF appliqué (FedaPay), sinon null. */
  taux_conversion?: number | null;
}

export interface ReponseStatutPaiement extends FacturationPaiement {
  error: 0;
  reference: string;
  statut: StatutPaiement;
  souscription: Souscription | null;
}

export interface ContactArtisan {
  telephone: string | null;
  whatsapp: string | null;
  email_pro: string | null;
}

/** Demande vue par le client qui l'a envoyée. */
export interface DemandeClient {
  id_demande: number;
  titre: string;
  description: string;
  ville: string | null;
  commune: string | null;
  quartier: string | null;
  adresse: string | null;
  date_souhaitee: string | null;
  budget: string | null;
  telephone: string | null;
  statut: StatutDemande;
  reponse: string | null;
  repondu_at: string | null;
  vue_at: string | null;
  gratuite: boolean;
  created_at: string;
  metier: Metier | null;
  artisan: Pick<ArtisanCard, 'id_artisan' | 'slug' | 'nom_affiche' | 'photo_profil' | 'ville' | 'note_moyenne' | 'nombre_avis' | 'verifie' | 'metier_principal'>;
  contact_artisan: ContactArtisan;
}

/** Demande vue par l'artisan (contact masqué tant qu'il n'est pas abonné). */
export interface DemandeRecue {
  id_demande: number;
  titre: string;
  description: string;
  ville: string | null;
  commune: string | null;
  quartier: string | null;
  date_souhaitee: string | null;
  budget: string | null;
  statut: StatutDemande;
  reponse: string | null;
  repondu_at: string | null;
  vue_at: string | null;
  created_at: string;
  metier: Metier | null;
  contact_visible: boolean;
  client: {
    prenom: string | null;
    nom: string | null;       // null si masqué
    initiale_nom: string | null;
    telephone: string | null; // null si masqué
    email: string | null;     // null si masqué
    adresse: string | null;   // null si masqué
  };
  message_incitation: string | null;
}

export interface ListeDemandesRecues {
  error: 0;
  data: DemandeRecue[];
  meta: PaginationMeta;
  abonnement_actif: boolean;
  non_lues: number;
}

export interface NotificationApp {
  id: number;
  type: string;
  titre: string;
  message: string;
  lien: string | null;
  donnees: Record<string, unknown> | null;
  lu: boolean;
  lu_at: string | null;
  created_at: string;
}

export interface FavorisRegroupes {
  proprietes: any[];
  artisans: ArtisanCard[];
  agents: any[];
}

export type IdsFavoris = Record<TypeFavori, number[]>;

export interface MonAvis {
  type: 'artisan' | 'agent';
  id: number;
  cible: { id: number; nom: string; slug?: string | null; photo?: string | null };
  note: number;
  commentaire: string;
  reponse: string | null;
  statut: string | null;
  created_at: string;
}
