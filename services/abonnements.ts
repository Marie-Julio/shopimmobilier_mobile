/**
 * Appels API du module abonnements / demandes / favoris / notifications.
 * Les 400/401/403/404/422 sont renvoyés comme réponses par l'intercepteur :
 * tester `estOk(res)`. « Abonnement requis » = 403 avec
 * `code: 'ABONNEMENT_REQUIS'` (voir `estAbonnementRequis`).
 */
import { langueCourante, localeDe, trad, type Langue } from '@/i18n';
import { deleteResource, getResource, postResource } from '@/services/api';
import type { AxiosResponse } from 'axios';
import type {
  CibleAbonnement,
  DemandeClient,
  FavorisRegroupes,
  IdsFavoris,
  ListeDemandesRecues,
  MonAbonnement,
  MonAvis,
  MoyenPaiement,
  MoyenPaiementDisponible,
  NotificationApp,
  ParametresPublics,
  PlanAbonnement,
  QuotaDemandes,
  ReponseSouscription,
  ReponseStatutPaiement,
  StatutDemande,
  Souscription,
  TypeFavori,
} from '@/types/abonnement';
import type { PaginationMeta } from '@/types/artisan';

export const estOk = (res?: AxiosResponse | null): boolean =>
  Boolean(res) && (res as AxiosResponse).status < 400 && (res as AxiosResponse).data?.error === 0;

export const estAbonnementRequis = (res?: AxiosResponse | null): boolean =>
  res?.data?.code === 'ABONNEMENT_REQUIS';

/** Libellé affiché d'une devise : XOF → « FCFA ». */
export const libelleDevise = (devise?: string | null): string => (devise === 'XOF' ? 'FCFA' : devise || 'GNF');

/** « 150 000 GNF » (fr) / « 150,000 GNF » (en), « 3 226 FCFA » pour XOF — langue courante par défaut. */
export const formatPrix = (montant: number, devise = 'GNF', locale: string = localeDe(langueCourante())): string =>
  `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Number(montant) || 0)} ${libelleDevise(devise)}`;

/** Taux de conversion à 2 décimales : « 15,50 » (fr) / « 15.50 » (en). */
export const formatTaux = (taux: number, locale: string = localeDe(langueCourante())): string =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(taux) || 0);

/** Minimum FedaPay (XOF) si l'API ne le précise pas. */
export const MINIMUM_FEDAPAY_XOF = 100;

/** Montant débité par un moyen de paiement, calculé AVANT la redirection (même formule que le serveur). */
export interface EstimationMoyen {
  /** Montant dans la devise du moyen (null si le taux manque). */
  montant: number | null;
  devise: string;
  /** Nombre d'unités de la devise d'origine pour 1 unité de la devise du moyen (GNF pour 1 XOF). */
  taux: number | null;
  converti: boolean;
  minimum: number | null;
  sousMinimum: boolean;
}

/** FedaPay sur un prix en GNF : ceil(montant GNF / taux), taux = GNF pour 1 XOF. */
export function estimerMontant(moyen: MoyenPaiementDisponible, montant: number, devise = 'GNF'): EstimationMoyen {
  const deviseMoyen = moyen.devise || devise;
  const valeurOrigine = Number(montant) || 0;
  const taux = Number(moyen.taux) > 0 ? Number(moyen.taux) : null;
  const converti = deviseMoyen !== devise;
  let valeur: number | null = null;
  if (!converti) valeur = Math.ceil(valeurOrigine);
  else if (devise === 'GNF' && deviseMoyen === 'XOF' && taux) valeur = Math.ceil(valeurOrigine / taux);
  const minimum =
    moyen.code === 'fedapay' ? (Number(moyen.minimum_xof) > 0 ? Number(moyen.minimum_xof) : MINIMUM_FEDAPAY_XOF) : null;
  return {
    montant: valeur,
    devise: deviseMoyen,
    taux: converti ? taux : null,
    converti,
    minimum,
    sousMinimum: minimum !== null && deviseMoyen === 'XOF' && valeur !== null && valeur < minimum,
  };
}

/** Montant facturé par le prestataire s'il est dans une autre devise que le prix (ex. « 3 226 FCFA »), sinon null. */
export function formatMontantFacture(
  montant?: number | null,
  devise?: string | null,
  deviseOrigine?: string | null,
  locale: string = localeDe(langueCourante())
): string | null {
  if (montant === null || montant === undefined || !devise || devise === deviseOrigine) return null;
  return formatPrix(montant, devise, locale);
}

/** Libellés courts des périodes, dans la langue courante (évalués à chaque lecture). */
export const LIBELLES_PERIODE: Record<string, string> = {
  get hebdomadaire() {
    return trad('Semaine', 'Week');
  },
  get mensuel() {
    return trad('Mois', 'Month');
  },
  get annuel() {
    return trad('Année', 'Year');
  },
};

// --- Libellés bilingues des formules -------------------------------------
type Bilingue = Record<Langue, string>;

const TEXTES_PERIODE: Record<string, { long: Bilingue; suffixe: Bilingue }> = {
  hebdomadaire: { long: { fr: 'Hebdomadaire', en: 'Weekly' }, suffixe: { fr: '/ semaine', en: '/ week' } },
  mensuel: { long: { fr: 'Mensuel', en: 'Monthly' }, suffixe: { fr: '/ mois', en: '/ month' } },
  annuel: { long: { fr: 'Annuel', en: 'Yearly' }, suffixe: { fr: '/ an', en: '/ year' } },
};

/** « Mensuel » / « Monthly » ('' si la période est inconnue). */
export const libellePeriode = (periode: string, langue: Langue = langueCourante()): string =>
  TEXTES_PERIODE[periode]?.long[langue] ?? '';

/** « / mois » / « / month » ('' si la période est inconnue). */
export const suffixePeriode = (periode: string, langue: Langue = langueCourante()): string =>
  TEXTES_PERIODE[periode]?.suffixe[langue] ?? '';

/** « 7 jours » / « 7 days », « 3 mois » / « 3 months », « 1 an » / « 1 year ». */
export function dureeAbonnement(jours: number, langue: Langue = langueCourante()): string {
  const n = Number(jours) || 0;
  const en = langue === 'en';
  if (n >= 365 && n % 365 === 0) {
    const a = n / 365;
    return en ? `${a} year${a > 1 ? 's' : ''}` : `${a} an${a > 1 ? 's' : ''}`;
  }
  if (n >= 30 && n < 365 && n % 30 === 0) {
    const m = n / 30;
    return en ? `${m} month${m > 1 ? 's' : ''}` : `${m} mois`;
  }
  return en ? `${n} day${n > 1 ? 's' : ''}` : `${n} jour${n > 1 ? 's' : ''}`;
}

/** Date d'abonnement : « 27 décembre 2026 » / « 27 December 2026 » (`mois: 'short'` → « 27 déc. 2026 »). */
export function dateAbonnement(
  iso?: string | null,
  locale: string = localeDe(langueCourante()),
  mois: 'long' | 'short' = 'long'
): string {
  if (!iso) return '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale, { day: 'numeric', month: mois, year: 'numeric' });
}

/** Avantages d'une formule dans la langue demandée (repli sur l'autre langue). */
export function avantagesPlan(plan: PlanAbonnement, langue: Langue = langueCourante()): string[] {
  const fr = Array.isArray(plan.avantages_fr) ? plan.avantages_fr.filter(Boolean) : [];
  const en = Array.isArray(plan.avantages_en) ? plan.avantages_en.filter(Boolean) : [];
  if (langue === 'en') return en.length ? en : fr;
  return fr.length ? fr : en;
}

/**
 * Nom d'une souscription : le libellé enregistré (français) ou, en anglais,
 * le nom anglais de sa formule quand elle figure dans `plans`.
 */
export function nomSouscription(
  s: Pick<Souscription, 'id_plan' | 'libelle'>,
  plans?: PlanAbonnement[] | null,
  langue: Langue = langueCourante()
): string {
  if (langue === 'en' && s.id_plan != null) {
    const plan = plans?.find((p) => p.id_plan === s.id_plan);
    if (plan?.nom_en) return plan.nom_en;
  }
  return s.libelle;
}

// --- Plans & souscriptions ---------------------------------------------
export const getPlans = (cible?: CibleAbonnement) =>
  getResource<{ error: 0; data: PlanAbonnement[]; parametres: ParametresPublics }>('/plans-abonnement', cible ? { cible } : {});

export const getMonAbonnement = (cible?: CibleAbonnement) =>
  getResource<{ error: 0; data: MonAbonnement }>('/mon-abonnement', cible ? { cible } : {});

/** GET /paiements/moyens (public) : moyens de paiement en ligne et leur devise / taux. */
export const getMoyensPaiement = () =>
  getResource<{ error: 0; data: MoyenPaiementDisponible[] }>('/paiements/moyens');

export const souscrire = (idPlan: number, telephone?: string, moyen: MoyenPaiement = 'djomy') =>
  postResource<ReponseSouscription>('/abonnements/souscrire', {
    id_plan: idPlan,
    telephone: telephone || undefined,
    plateforme: 'mobile',
    moyen_paiement: moyen,
  });

export const getStatutPaiement = (reference: string) =>
  getResource<ReponseStatutPaiement>(`/abonnements/paiements/${encodeURIComponent(reference)}`);

// --- Demandes de devis --------------------------------------------------
export interface DonneesDemande {
  titre: string;
  description: string;
  id_metier?: number | null;
  ville?: string;
  commune?: string;
  quartier?: string;
  adresse?: string;
  date_souhaitee?: string;
  budget?: string;
  telephone?: string;
}

export const creerDemande = (idArtisan: number, donnees: DonneesDemande) =>
  postResource<{ error: 0; message: string; data: DemandeClient; quota: QuotaDemandes }>(`/artisans/${idArtisan}/demandes`, donnees);

export const getMesDemandes = (params: { statut?: StatutDemande; page?: number } = {}) =>
  getResource<{ error: 0; data: DemandeClient[]; meta: PaginationMeta; quota: QuotaDemandes }>('/mes-demandes', params);

export const getMaDemande = (id: number) => getResource<{ error: 0; data: DemandeClient }>(`/mes-demandes/${id}`);
export const getQuotaDemandes = () => getResource<{ error: 0; data: QuotaDemandes }>('/mes-demandes/quota');
export const annulerDemande = (id: number) => postResource(`/mes-demandes/${id}/annuler`, {});

export const getDemandesRecues = (params: { statut?: StatutDemande; page?: number } = {}) =>
  getResource<ListeDemandesRecues>('/artisan/demandes', params);

export const getDemandeRecue = (id: number) =>
  getResource<{ error: 0; data: ListeDemandesRecues['data'][number]; abonnement_actif: boolean }>(`/artisan/demandes/${id}`);

export const changerStatutDemande = (id: number, statut: 'en_cours' | 'terminee' | 'refusee', reponse?: string) =>
  postResource(`/artisan/demandes/${id}/statut`, { statut, reponse: reponse || undefined });

// --- Favoris -------------------------------------------------------------
export const getMesFavoris = (type?: TypeFavori) =>
  getResource<{ error: 0; data: FavorisRegroupes }>('/mes-favoris', type ? { type } : {});
export const getIdsFavoris = () => getResource<{ error: 0; data: IdsFavoris }>('/mes-favoris/ids');
export const ajouterFavori = (type: TypeFavori, id: number) => postResource('/mes-favoris', { type, id });
export const retirerFavori = (type: TypeFavori, id: number) => deleteResource(`/mes-favoris/${type}/${id}`);

// --- Avis & notifications ------------------------------------------------
export const getMesAvis = (page = 1) =>
  getResource<{ error: 0; data: MonAvis[]; meta: PaginationMeta }>('/mes-avis', { page });

export const getNotifications = (page = 1) =>
  getResource<{ error: 0; data: NotificationApp[]; meta: PaginationMeta; non_lues: number }>('/mes-notifications', { page });
export const getNotificationsNonLues = () => getResource<{ error: 0; non_lues: number }>('/mes-notifications/non-lues');
export const marquerNotificationLue = (id: number) => postResource(`/mes-notifications/${id}/lu`, {});
export const marquerToutLu = () => postResource('/mes-notifications/tout-lu', {});
