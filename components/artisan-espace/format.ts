import { langueCourante, trad, type Langue } from '@/i18n';
import type { Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

/**
 * Route sous forme de `Href`. Les routes ajoutées après la dernière génération
 * des types d'expo-router (`.expo/types/router.d.ts`) ne sont pas encore
 * connues du typage : on passe par une chaîne.
 */
export const route = (chemin: string): Href => chemin as Href;

const MOIS: Record<Langue, string[]> = {
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/**
 * « 12 mars 2026 » (« 12 Mar 2026 » en anglais) depuis une date ISO ou AAAA-MM-JJ.
 * `langue` : langue courante par défaut (évaluée à l'appel).
 */
export function formaterDate(valeur?: string | null, langue: Langue = langueCourante()): string {
  if (!valeur) return '';
  const mois = MOIS[langue] ?? MOIS.fr;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valeur);
  if (m) return `${Number(m[3])} ${mois[Number(m[2]) - 1] ?? ''} ${m[1]}`;
  const d = new Date(valeur);
  if (Number.isNaN(d.getTime())) return valeur;
  return `${d.getDate()} ${mois[d.getMonth()]} ${d.getFullYear()}`;
}

/** Saisie guidée AAAA-MM-JJ : ne garde que les chiffres et place les tirets. */
export function masqueDate(saisie: string): string {
  const chiffres = saisie.replace(/\D/g, '').slice(0, 8);
  if (chiffres.length <= 4) return chiffres;
  if (chiffres.length <= 6) return `${chiffres.slice(0, 4)}-${chiffres.slice(4)}`;
  return `${chiffres.slice(0, 4)}-${chiffres.slice(4, 6)}-${chiffres.slice(6)}`;
}

export function dateValide(valeur: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valeur);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

export function aujourdhui(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function formaterNombre(n?: number | null): string {
  const v = Number(n ?? 0);
  if (v >= 1000000) return `${(v / 1000000).toFixed(1).replace('.0', '')} M`;
  if (v >= 10000) return `${Math.round(v / 1000)} k`;
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * Les `libelle` ci-dessous sont des accesseurs : traduits au moment de la lecture
 * (langue courante), jamais figés au chargement du module.
 */
export const LIBELLES_DISPONIBILITE = {
  disponible: {
    get libelle() {
      return trad('Disponible', 'Available');
    },
    couleur: '#16a34a',
    icone: 'checkmark-circle' as const,
  },
  occupe: {
    get libelle() {
      return trad('Occupé', 'Busy');
    },
    couleur: '#d97706',
    icone: 'time' as const,
  },
  indisponible: {
    get libelle() {
      return trad('Indisponible', 'Unavailable');
    },
    couleur: '#dc2626',
    icone: 'close-circle' as const,
  },
};

type Manquant = { readonly libelle: string; icone: keyof typeof Ionicons.glyphMap; route: Href };

/** Éléments manquants du profil (`profil_completion.manquants`) → écran à ouvrir. */
export const ELEMENTS_PROFIL: Record<string, Manquant> = {
  photo_profil: {
    get libelle() {
      return trad('Ajouter une photo de profil', 'Add a profile photo');
    },
    icone: 'camera-outline',
    route: '/artisan-espace/profil',
  },
  bio: {
    get libelle() {
      return trad('Présenter votre activité', 'Describe your business');
    },
    icone: 'document-text-outline',
    route: '/artisan-espace/profil',
  },
  metiers: {
    get libelle() {
      return trad('Choisir vos métiers', 'Choose your trades');
    },
    icone: 'construct-outline',
    route: '/artisan-espace/metiers',
  },
  localisation: {
    get libelle() {
      return trad('Indiquer votre position', 'Set your location');
    },
    icone: 'location-outline',
    route: '/artisan-espace/profil',
  },
  telephone: {
    get libelle() {
      return trad('Ajouter un téléphone de contact', 'Add a contact phone number');
    },
    icone: 'call-outline',
    route: '/artisan-espace/profil',
  },
  realisations: {
    get libelle() {
      return trad('Publier une réalisation', 'Publish a project');
    },
    icone: 'images-outline',
    route: '/artisan-espace/realisation-form',
  },
  galerie: {
    get libelle() {
      return trad('Ajouter des photos à la galerie', 'Add photos to your gallery');
    },
    icone: 'grid-outline',
    route: '/artisan-espace/galerie',
  },
  diplomes: {
    get libelle() {
      return trad('Ajouter un diplôme ou certificat', 'Add a diploma or certificate');
    },
    icone: 'ribbon-outline',
    route: '/artisan-espace/diplomes',
  },
};

export const VILLES_GUINEE = [
  'Conakry',
  'Coyah',
  'Dubréka',
  'Kindia',
  'Boké',
  'Kamsar',
  'Mamou',
  'Labé',
  'Kankan',
  'Siguiri',
  'Faranah',
  "N'Zérékoré",
  'Kissidougou',
  'Guéckédou',
];

export const COMMUNES_CONAKRY = ['Kaloum', 'Dixinn', 'Matam', 'Ratoma', 'Matoto'];
