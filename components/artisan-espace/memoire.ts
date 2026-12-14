import type { Avis } from '@/types/artisan';

/**
 * Passage d'un avis entre la liste « Avis & commentaires » et l'écran de
 * réponse / signalement (pas de route API pour lire un avis seul). L'écran
 * de réponse relit la liste si l'avis n'est pas en mémoire (lien direct).
 */
let avisSelectionne: Avis | null = null;
let avisModifie: Avis | null = null;

export function memoriserAvis(avis: Avis) {
  avisSelectionne = avis;
}

export function avisMemorise(id: number): Avis | null {
  return avisSelectionne?.id_avis === id ? avisSelectionne : null;
}

/** Appelé par l'écran de réponse après une modification réussie. */
export function signalerAvisModifie(avis: Avis) {
  avisModifie = avis;
  if (avisSelectionne?.id_avis === avis.id_avis) avisSelectionne = avis;
}

/** Lu (une seule fois) par la liste quand elle reprend le focus. */
export function prendreAvisModifie(): Avis | null {
  const avis = avisModifie;
  avisModifie = null;
  return avis;
}
