import { langueCourante, type Langue } from '@/i18n';

// Un bien réservé, loué ou vendu doit l'afficher publiquement à la place de « À louer / À vendre ».
const STATUTS_INDISPONIBLES: Record<string, { fr: string; en: string; color: string }> = {
  reserve: { fr: 'Réservé', en: 'Reserved', color: '#D97706' },
  loue: { fr: 'Loué', en: 'Rented', color: '#0369A1' },
  vendu: { fr: 'Vendu', en: 'Sold', color: '#DC2626' },
  archived: { fr: 'Indisponible', en: 'Unavailable', color: '#64748B' },
};

export interface StatutIndisponible {
  label: string;
  color: string;
}

/**
 * Statut public d'un bien indisponible (undefined s'il est disponible).
 * `label` est dans la langue `langue` ; sans ce paramètre, dans la langue
 * courante de l'application au moment de l'appel.
 */
export const getStatutIndisponible = (
  statut?: string | null,
  langue: Langue = langueCourante()
): StatutIndisponible | undefined => {
  const s = statut && Object.prototype.hasOwnProperty.call(STATUTS_INDISPONIBLES, statut)
    ? STATUTS_INDISPONIBLES[statut]
    : undefined;
  return s ? { label: langue === 'en' ? s.en : s.fr, color: s.color } : undefined;
};
