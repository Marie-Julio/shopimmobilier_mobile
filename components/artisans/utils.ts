import { langueCourante, localeDe, type Langue } from '@/i18n';
import type { ArtisanCard, Disponibilite } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';

/*
 * Bilingue FR / EN : les fonctions qui renvoient du texte acceptent un dernier paramètre
 * facultatif `langue` (par défaut : la langue active, lue au moment de l'appel).
 * Dans un composant, passer `langue` issu de useLangue() : infoDisponibilite(d, langue),
 * formaterNote(n, langue), plurielTr(n, 'artisan', ['tradesperson', 'tradespeople'], langue)…
 */

export type NomIcone = keyof typeof Ionicons.glyphMap;

export const C = {
  primaire: '#065483',
  primaireClair: '#0a7abf',
  accent: '#EC9107',
  fond: '#f0f4f8',
  carte: '#FFFFFF',
  texte: '#0f172a',
  sous: '#475569',
  muted: '#94a3b8',
  bordure: '#e2e8f0',
  bleuClair: '#e0edf8',
  succes: '#16a34a',
  danger: '#EF4444',
  whatsapp: '#25D366',
};

/** Hauteur de la barre d'onglets (position absolue) + marge. */
export const ESPACE_BARRE_ONGLETS = 110;

export const URL_PUBLIQUE_ARTISAN = 'https://shopimmobilier.com/artisans/';

/** Visuels par défaut quand l'artisan n'a pas encore de photo. */
export const IMAGE_ARTISAN_DEFAUT = require('@/assets/images/artisan-defaut.png');
export const IMAGE_GALERIE_DEFAUT = require('@/assets/images/galerie-defaut.png');

export const DISPONIBILITE: Record<
  Disponibilite,
  { libelle: string; libelle_en: string; couleur: string; fond: string; icone: NomIcone }
> = {
  disponible: { libelle: 'Disponible', libelle_en: 'Available', couleur: '#15803d', fond: '#dcfce7', icone: 'checkmark-circle' },
  occupe: { libelle: 'Occupé', libelle_en: 'Busy', couleur: '#b45309', fond: '#fef3c7', icone: 'time' },
  indisponible: { libelle: 'Indisponible', libelle_en: 'Unavailable', couleur: '#b91c1c', fond: '#fee2e2', icone: 'close-circle' },
};

/** Couleurs, icône et libellé (dans `langue`, langue active par défaut) d'une disponibilité. */
export function infoDisponibilite(d?: Disponibilite | null, langue: Langue = langueCourante()) {
  const info = DISPONIBILITE[d ?? 'disponible'] ?? DISPONIBILITE.disponible;
  return { ...info, libelle: langue === 'en' ? info.libelle_en : info.libelle };
}

export function initiales(nom?: string | null): string {
  const mots = (nom ?? '').trim().split(/\s+/).filter(Boolean);
  if (mots.length === 0) return '?';
  const lettres = mots.length === 1 ? mots[0].slice(0, 2) : mots[0][0] + mots[mots.length - 1][0];
  return lettres.toUpperCase();
}

const PALETTE_AVATARS = ['#065483', '#EC9107', '#0f766e', '#7c3aed', '#be123c', '#0369a1', '#b45309', '#15803d'];

export function couleurAvatar(nom?: string | null): string {
  const texte = nom ?? '';
  let somme = 0;
  for (let i = 0; i < texte.length; i++) somme = (somme + texte.charCodeAt(i) * (i + 1)) % 9973;
  return PALETTE_AVATARS[somme % PALETTE_AVATARS.length];
}

export function chiffres(numero?: string | null): string {
  return (numero ?? '').replace(/\D/g, '');
}

const MESSAGE_CONTACT: Record<Langue, string> = {
  fr: 'Bonjour, je vous contacte via ShopImmobilier.',
  en: 'Hello, I am contacting you via ShopImmobilier.',
};

/** Message WhatsApp par défaut pour contacter un artisan, dans `langue` (langue active par défaut). */
export function messageContactArtisan(langue: Langue = langueCourante()): string {
  return MESSAGE_CONTACT[langue] ?? MESSAGE_CONTACT.fr;
}

/**
 * Lien WhatsApp (chiffres uniquement ; indicatif guinéen ajouté aux numéros locaux à 9 chiffres).
 * Le message par défaut en français (MESSAGE_WHATSAPP) est remplacé par sa version dans `langue`.
 */
export function lienWhatsapp(numero: string, message?: string, langue: Langue = langueCourante()): string {
  let n = chiffres(numero).replace(/^00/, '');
  if (n.length === 9) n = `224${n}`;
  const texte = message === MESSAGE_CONTACT.fr ? messageContactArtisan(langue) : message;
  return `https://wa.me/${n}${texte ? `?text=${encodeURIComponent(texte)}` : ''}`;
}

export function lienTelephone(numero: string): string {
  return `tel:${numero.replace(/[^\d+]/g, '')}`;
}

/** Séparateur décimal : virgule en français, point en anglais. */
function decimale(texte: string, langue: Langue): string {
  return langue === 'en' ? texte : texte.replace('.', ',');
}

export function formaterDistance(km?: number | null, langue: Langue = langueCourante()): string | null {
  if (km === null || km === undefined || Number.isNaN(Number(km))) return null;
  const v = Number(km);
  if (v < 1) return `${Math.max(10, Math.round(v * 100) * 10)} m`;
  return `${v < 10 ? decimale(v.toFixed(1), langue) : Math.round(v)} km`;
}

export function formaterNote(note?: number | null, langue: Langue = langueCourante()): string {
  return decimale((Number(note) || 0).toFixed(1), langue);
}

export function localisationCourte(a: Pick<ArtisanCard, 'commune' | 'ville' | 'quartier'>): string {
  return [a.commune || a.quartier, a.ville].filter(Boolean).join(', ');
}

export function formaterDate(iso?: string | null, options?: Intl.DateTimeFormatOptions, langue: Langue = langueCourante()): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(localeDe(langue), options ?? { day: 'numeric', month: 'long', year: 'numeric' });
}

export function dateRelative(iso?: string | null, langue: Langue = langueCourante()): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const jours = Math.floor((Date.now() - t) / 86400000);
  const en = langue === 'en';
  if (jours <= 0) return en ? 'Today' : "Aujourd'hui";
  if (jours === 1) return en ? 'Yesterday' : 'Hier';
  if (jours < 7) return en ? `${jours} days ago` : `Il y a ${jours} jours`;
  if (jours < 30) {
    const semaines = Math.floor(jours / 7);
    return en ? `${semaines} week${semaines > 1 ? 's' : ''} ago` : `Il y a ${semaines} sem.`;
  }
  if (jours < 365) {
    const mois = Math.floor(jours / 30);
    return en ? `${mois} month${mois > 1 ? 's' : ''} ago` : `Il y a ${mois} mois`;
  }
  const ans = Math.floor(jours / 365);
  return en ? `${ans} year${ans > 1 ? 's' : ''} ago` : `Il y a ${ans} an${ans > 1 ? 's' : ''}`;
}

export function libelleExperience(annees?: number | null, langue: Langue = langueCourante()): string | null {
  if (!annees || annees <= 0) return null;
  if (langue === 'en') return `${annees} yr${annees > 1 ? 's' : ''} exp.`;
  return `${annees} an${annees > 1 ? 's' : ''} d'exp.`;
}

/**
 * « 3 artisans » : nombre + forme accordée (les mots fournis sont utilisés tels quels).
 * Règle d'accord : français par défaut (0 et 1 au singulier) ; `langue = 'en'` → singulier pour 1 uniquement.
 */
export function pluriel(n: number, singulier: string, plurielForme?: string, langue: Langue = 'fr'): string {
  const auPluriel = langue === 'en' ? Math.abs(n) !== 1 : n > 1;
  return `${n} ${auPluriel ? plurielForme ?? `${singulier}s` : singulier}`;
}

/** Mot seul (pluriel régulier en « s ») ou couple [singulier, pluriel]. */
export type FormesPluriel = string | readonly [singulier: string, pluriel: string];

/**
 * Pluriel bilingue, dans `langue` (langue active par défaut) :
 *   plurielTr(n, 'artisan', ['tradesperson', 'tradespeople'], langue)  → « 3 artisans » / "3 tradespeople"
 *   plurielTr(n, ['avis', 'avis'], 'review', langue)                  → « 2 avis » / "2 reviews"
 */
export function plurielTr(n: number, fr: FormesPluriel, en: FormesPluriel, langue: Langue = langueCourante()): string {
  const formes = langue === 'en' ? en : fr;
  return typeof formes === 'string' ? pluriel(n, formes, undefined, langue) : pluriel(n, formes[0], formes[1], langue);
}
