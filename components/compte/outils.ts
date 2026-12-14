/**
 * Outils de l'espace client (« Mon compte ») : formats, libellés, erreurs,
 * liens des notifications et retour automatique après connexion.
 */
import { langueCourante, localeDe, trad, type Langue } from '@/i18n';
import type { StatutDemande, StatutSouscription } from '@/types/abonnement';
import type { Href } from 'expo-router';

export const COULEURS_COMPTE = {
  primaire: '#065483',
  primaireClair: '#0a7abf',
  primairePale: '#E0EDF8',
  accent: '#EC9107',
  accentPale: '#FFF4E0',
  favori: '#EF4444',
  whatsapp: '#25D366',
  succes: '#039855',
  succesPale: '#ECFDF3',
  danger: '#D92D20',
  dangerPale: '#FEF3F2',
  attente: '#B54708',
  attentePale: '#FFFAEB',
  gris: '#64748B',
  grisPale: '#F1F5F9',
} as const;

// ── Dates ──────────────────────────────────────────────────────────────────

const enDate = (iso?: string | null): Date | null => {
  if (!iso) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Locale de la langue choisie (« fr-FR » / « en-GB »), lue au moment de l'appel. */
const localeCourante = (): string => localeDe(langueCourante());
const estAnglais = (locale: string) => locale.toLowerCase().startsWith('en');

/** « 27 déc. 2026 » / « 27 Dec 2026 » */
export function dateCourte(iso?: string | null, locale: string = localeCourante()): string {
  const d = enDate(iso);
  return d ? d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

/** « 27 décembre 2026 » / « 27 December 2026 » */
export function dateLongue(iso?: string | null, locale: string = localeCourante()): string {
  const d = enDate(iso);
  return d ? d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

/** « 27 déc. 2026 à 10:05 » / « 27 Dec 2026 at 10:05 » */
export function dateHeure(iso?: string | null, locale: string = localeCourante()): string {
  const d = enDate(iso);
  if (!d) return '';
  const heure = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  return `${dateCourte(iso, locale)} ${estAnglais(locale) ? 'at' : 'à'} ${heure}`;
}

/** « À l'instant », « Il y a 5 min », « Hier » (« Just now », « 5 min ago », « Yesterday »), sinon date courte. */
export function depuis(iso?: string | null, locale: string = localeCourante()): string {
  const d = enDate(iso);
  if (!d) return '';
  const en = estAnglais(locale);
  const secondes = Math.floor((Date.now() - d.getTime()) / 1000);
  if (secondes < 60) return en ? 'Just now' : "À l'instant";
  const minutes = Math.floor(secondes / 60);
  if (minutes < 60) return en ? `${minutes} min ago` : `Il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return en ? `${heures} hour${heures > 1 ? 's' : ''} ago` : `Il y a ${heures} h`;
  const jours = Math.floor(heures / 24);
  if (jours === 1) return en ? 'Yesterday' : 'Hier';
  if (jours < 7) return en ? `${jours} days ago` : `Il y a ${jours} jours`;
  return dateCourte(iso, locale);
}

/** Date du jour au format AAAA-MM-JJ (fuseau local). */
export function aujourdhuiIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const pluriel = (n: number, singulier: string, plurielForme?: string) =>
  `${n} ${n > 1 ? plurielForme ?? `${singulier}s` : singulier}`;

// ── Libellés ───────────────────────────────────────────────────────────────
// Libellés bilingues : chaque `libelle` est un accesseur évalué au moment de
// l'affichage (langue choisie), jamais au chargement du module.

type Style = { readonly libelle: string; couleur: string; fond: string };

const style = (fr: string, en: string, couleur: string, fond: string): Style => ({
  get libelle() {
    return trad(fr, en);
  },
  couleur,
  fond,
});

export const STATUTS_DEMANDE: Record<StatutDemande, Style> = {
  nouvelle: style('Envoyée', 'Sent', COULEURS_COMPTE.primaire, COULEURS_COMPTE.primairePale),
  vue: style('Vue par l’artisan', 'Seen by the tradesperson', '#6941C6', '#F4F3FF'),
  en_cours: style('Acceptée', 'Accepted', COULEURS_COMPTE.attente, COULEURS_COMPTE.attentePale),
  terminee: style('Terminée', 'Completed', COULEURS_COMPTE.succes, COULEURS_COMPTE.succesPale),
  refusee: style('Refusée', 'Declined', COULEURS_COMPTE.danger, COULEURS_COMPTE.dangerPale),
  annulee: style('Annulée', 'Cancelled', COULEURS_COMPTE.gris, COULEURS_COMPTE.grisPale),
};

export const STATUTS_DEMANDE_OUVERTS: StatutDemande[] = ['nouvelle', 'vue', 'en_cours'];

export const STATUTS_SOUSCRIPTION: Record<StatutSouscription, Style> = {
  actif: style('Active', 'Active', COULEURS_COMPTE.succes, COULEURS_COMPTE.succesPale),
  en_attente: style('Paiement en attente', 'Payment pending', COULEURS_COMPTE.attente, COULEURS_COMPTE.attentePale),
  expire: style('Expirée', 'Expired', COULEURS_COMPTE.gris, COULEURS_COMPTE.grisPale),
  annule: style('Annulée', 'Cancelled', COULEURS_COMPTE.gris, COULEURS_COMPTE.grisPale),
  echoue: style('Paiement échoué', 'Payment failed', COULEURS_COMPTE.danger, COULEURS_COMPTE.dangerPale),
};

export const LIBELLES_ROLE: Record<string, string> = {
  client: 'Client',
  get artisan() {
    return trad('Artisan', 'Tradesperson');
  },
  get agent() {
    return trad('Agent immobilier', 'Real estate agent');
  },
  djamabizz: 'DjamaBizz',
  get administrateur() {
    return trad('Administrateur', 'Administrator');
  },
};

export const SUFFIXES_PERIODE: Record<string, string> = {
  get hebdomadaire() {
    return trad('/ semaine', '/ week');
  },
  get mensuel() {
    return trad('/ mois', '/ month');
  },
  get annuel() {
    return trad('/ an', '/ year');
  },
};

export const LIBELLES_PERIODE_LONGS: Record<string, string> = {
  get hebdomadaire() {
    return trad('Hebdomadaire', 'Weekly');
  },
  get mensuel() {
    return trad('Mensuel', 'Monthly');
  },
  get annuel() {
    return trad('Annuel', 'Yearly');
  },
};

/** « 7 jours », « 1 mois », « 1 an » (« 7 days », « 1 month », « 1 year »). */
export function dureeJours(n: number, langue: Langue = langueCourante()): string {
  const en = langue === 'en';
  if (n >= 365 && n % 365 === 0) return en ? pluriel(n / 365, 'year') : pluriel(n / 365, 'an');
  if (n >= 30 && n < 365 && n % 30 === 0) return en ? pluriel(n / 30, 'month') : `${n / 30} mois`;
  return en ? pluriel(n, 'day') : pluriel(n, 'jour');
}

/** Cible d'abonnement correspondant au rôle (même règle que le serveur). */
export function cibleDuRole(role?: string | null): 'artisan' | 'agent' | 'client' | null {
  const r = (role || '').toLowerCase();
  if (r === 'administrateur') return null;
  if (r === 'artisan') return 'artisan';
  if (r === 'agent') return 'agent';
  return 'client';
}

// ── Erreurs ────────────────────────────────────────────────────────────────

/**
 * Premier message lisible d'une réponse (non levée) ou d'une exception axios.
 * Messages par défaut dans la langue choisie (évalués au moment de l'appel).
 */
export function messageErreur(
  source: any,
  parDefaut = trad('Une erreur est survenue. Réessayez.', 'Something went wrong. Please try again.')
): string {
  const res = source?.response ?? (typeof source?.status === 'number' ? source : null);
  if (!res) {
    return String(source?.message ?? '').includes('Network')
      ? trad(
          'Connexion au serveur impossible. Vérifiez votre connexion internet.',
          'Unable to reach the server. Please check your internet connection.'
        )
      : parDefaut;
  }
  const data = res.data ?? {};
  const erreurs = data.errors && typeof data.errors === 'object' ? Object.values(data.errors) : [];
  const premier = erreurs.length ? (Array.isArray(erreurs[0]) ? erreurs[0][0] : erreurs[0]) : null;
  if (premier) return String(premier);
  if (res.status === 429) {
    return trad(
      'Trop de tentatives. Patientez une minute puis réessayez.',
      'Too many attempts. Please wait a minute and try again.'
    );
  }
  if (res.status === 401) return trad('Votre session a expiré. Reconnectez-vous.', 'Your session has expired. Please sign in again.');
  if (res.status >= 500) {
    return trad(
      'Le serveur rencontre un problème. Réessayez dans quelques instants.',
      'The server is having a problem. Please try again in a few moments.'
    );
  }
  return typeof data.message === 'string' && data.message && data.message !== 'Unauthenticated.' ? data.message : parDefaut;
}

/** Erreurs Laravel `{champ: [msg]}` → `{champ: msg}`. */
export function erreursChamps(errors: any): Record<string, string> {
  const r: Record<string, string> = {};
  if (!errors || typeof errors !== 'object') return r;
  Object.entries(errors).forEach(([cle, v]) => {
    const champ = cle.split('.')[0];
    const msg = Array.isArray(v) ? v[0] : v;
    if (msg && !r[champ]) r[champ] = String(msg);
  });
  return r;
}

export const emailValide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

// ── Navigation ─────────────────────────────────────────────────────────────

/**
 * Lien avec paramètres vers un écran récent (les types de routes générés par
 * Expo ne connaissent pas encore les nouveaux écrans).
 */
export const lienEcran = (pathname: string, params?: Record<string, string>): Href =>
  ({ pathname, params: params ?? {} }) as unknown as Href;

// ── Liens des notifications ────────────────────────────────────────────────

/**
 * Les notifications portent des liens du site web (`/client/abonnement`,
 * `/property/13`…) : conversion vers l'écran mobile équivalent.
 */
export function routeNotification(lien?: string | null, donnees?: Record<string, unknown> | null): Href | null {
  if (!lien) return null;
  const chemin = lien.replace(/^https?:\/\/[^/]+/i, '').split('?')[0].replace(/\/+$/, '');
  const idDemande = Number(donnees?.id_demande);
  let m: RegExpMatchArray | null;
  if ((m = chemin.match(/^\/(?:client\/)?(?:mes-)?demandes\/(\d+)$/))) return `/compte/demande/${m[1]}` as Href;
  if (/^\/(client\/demandes|mes-demandes)$/.test(chemin)) {
    return (idDemande > 0 ? `/compte/demande/${idDemande}` : '/compte/demandes') as Href;
  }
  if (/^\/((client|artisan|agent)\/)?abonnement/.test(chemin)) return '/compte/abonnement' as Href;
  if (/^\/client\/favoris/.test(chemin)) return '/compte/favoris' as Href;
  if (/^\/client\/avis/.test(chemin)) return '/compte/avis' as Href;
  if (/^\/client/.test(chemin)) return '/compte' as Href;
  if (/^\/artisan(\/|$)/.test(chemin)) return '/artisan-espace' as Href;
  if (/^\/djamabizz/.test(chemin)) return '/djamabizz' as Href;
  if ((m = chemin.match(/^\/(?:property|proprietes?|biens?)\/(\d+)$/))) return `/property/${m[1]}` as Href;
  if ((m = chemin.match(/^\/artisans\/([^/]+)$/))) return `/artisans/${m[1]}` as Href;
  if ((m = chemin.match(/^\/agents?(?:-public)?\/(\d+)$/))) return `/agent/${m[1]}` as Href;
  return null;
}

// ── Retour à l'écran d'origine après connexion ─────────────────────────────

let retourEnAttente = false;

/** À appeler avant d'ouvrir `/compte` depuis un écran qui exige une connexion. */
export function demanderRetourApresConnexion() {
  retourEnAttente = true;
}

/** Lit et efface la demande de retour. */
export function consommerRetourApresConnexion(): boolean {
  const r = retourEnAttente;
  retourEnAttente = false;
  return r;
}

export function oublierRetourApresConnexion() {
  retourEnAttente = false;
}

// ── Fiches artisan à rafraîchir après une demande de devis ─────────────────

const artisansContactes = new Set<number>();

/** Une demande vient d'être envoyée : la fiche de l'artisan affichera ses coordonnées. */
export function marquerArtisanContacte(idArtisan: number) {
  artisansContactes.add(Number(idArtisan));
}

export function consommerArtisanContacte(idArtisan: number): boolean {
  return artisansContactes.delete(Number(idArtisan));
}
