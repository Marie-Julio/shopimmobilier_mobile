import type { Langue } from '@/i18n';

/**
 * Options des filtres de recherche des biens, libellés FR / EN.
 *
 * Dans un composant :
 *   const { langue } = useLangue();
 *   const options = getFilterOptions(langue);   // { types: [{ value, label }], … }
 *
 * `value` est la valeur envoyée à l'API : elle ne se traduit jamais.
 */
export interface LibelleBilingue {
  fr: string;
  en: string;
}

export interface OptionFiltreBilingue {
  value: string;
  label: LibelleBilingue;
}

export interface OptionFiltre {
  value: string;
  label: string;
}

const option = (value: string, fr: string, en: string): OptionFiltreBilingue => ({
  value,
  label: { fr, en },
});

export const FILTER_OPTIONS_I18N = {
  types: [
    option('', 'Tous les types', 'All types'),
    option('appartement', 'Appartement', 'Apartment'),
    option('maison', 'Maison', 'House'),
    option('terrain', 'Terrain', 'Land'),
    option('commerce', 'Commerce', 'Retail space'),
    option('bureau', 'Bureau', 'Office'),
    option('entrepot', 'Entrepôt', 'Warehouse'),
  ],
  operations: [
    option('', 'Toutes les opérations', 'All transactions'),
    option('vente', 'Vente', 'Sale'),
    option('location', 'Location', 'Rent'),
    option('location_saisonniere', 'Location Saisonnière', 'Holiday rental'),
  ],
  villes: [
    option('', 'Toutes les villes', 'All cities'),
    option('Conakry', 'Conakry', 'Conakry'),
    option('Kindia', 'Kindia', 'Kindia'),
    option('Kankan', 'Kankan', 'Kankan'),
    option('Labé', 'Labé', 'Labé'),
    option('Mamou', 'Mamou', 'Mamou'),
    option('Nzérékoré', 'Nzérékoré', 'Nzérékoré'),
    option('Boké', 'Boké', 'Boké'),
  ],
  etats: [
    option('', 'Tous les états', 'All conditions'),
    option('neuf', 'Neuf', 'New'),
    option('excellent', 'Excellent', 'Excellent'),
    option('bon', 'Bon', 'Good'),
    option('renovation', 'À rénover', 'Needs renovation'),
  ],
  electriciteOptions: [
    option('', 'Tous', 'All'),
    option('Disponible', 'Électricité disponible', 'Electricity available'),
    option('Instable', 'Électricité instable', 'Unreliable electricity'),
    option('Non disponible', 'Électricité non disponible', 'No electricity'),
  ],
  quartierBruitOptions: [
    option('', 'Tous', 'All'),
    option('Calme', 'Quartier calme', 'Quiet neighbourhood'),
    option('Modérément bruyant', 'Modérément bruyant', 'Moderately noisy'),
    option('Bruyant', 'Quartier bruyant', 'Noisy neighbourhood'),
  ],
  niveauSecuriteOptions: [
    option('', 'Tous', 'All'),
    option('Élevé', 'Sécurité élevée', 'High security'),
    option('Moyen', 'Sécurité moyenne', 'Average security'),
    option('Faible', 'Sécurité faible', 'Low security'),
  ],
  orderOptions: [
    option('date_publication_desc', 'Plus récents', 'Newest'),
    option('date_publication_asc', 'Plus anciens', 'Oldest'),
    option('prix_asc', 'Prix croissant', 'Price: low to high'),
    option('prix_desc', 'Prix décroissant', 'Price: high to low'),
    option('surface_desc', 'Surface décroissante', 'Area: largest first'),
    option('surface_asc', 'Surface croissante', 'Area: smallest first'),
    option('qualite_score_desc', 'Meilleure qualité', 'Best quality'),
  ],
};

export type CleOptionsFiltre = keyof typeof FILTER_OPTIONS_I18N;
export type OptionsFiltre = Record<CleOptionsFiltre, OptionFiltre[]>;

const resoudre = (langue: Langue): OptionsFiltre => {
  const resultat = {} as OptionsFiltre;
  (Object.keys(FILTER_OPTIONS_I18N) as CleOptionsFiltre[]).forEach((cle) => {
    resultat[cle] = FILTER_OPTIONS_I18N[cle].map((o) => ({ value: o.value, label: o.label[langue] }));
  });
  return resultat;
};

// Calculées une fois par langue : références stables d'un rendu à l'autre.
const OPTIONS_PAR_LANGUE: Record<Langue, OptionsFiltre> = {
  fr: resoudre('fr'),
  en: resoudre('en'),
};

/** Options des filtres avec les libellés dans la langue demandée (`langue` de useLangue()). */
export const getFilterOptions = (langue: Langue): OptionsFiltre => OPTIONS_PAR_LANGUE[langue] ?? OPTIONS_PAR_LANGUE.fr;

/** Libellé localisé d'une valeur : libelleOption('types', 'maison', 'en') → 'House' (valeur brute si inconnue). */
export const libelleOption = (cle: CleOptionsFiltre, valeur: string, langue: Langue): string =>
  getFilterOptions(langue)[cle].find((o) => o.value === valeur)?.label ?? valeur;

// Valeurs (en français) renvoyées par l'API pour l'électricité, le bruit et la sécurité.
const VALEURS_EN: Record<string, string> = {
  Disponible: 'Available',
  Instable: 'Unreliable',
  'Non disponible': 'Not available',
  Calme: 'Quiet',
  'Modérément bruyant': 'Moderately noisy',
  Bruyant: 'Noisy',
  'Élevé': 'High',
  Moyen: 'Average',
  Faible: 'Low',
};

/** Valeur brute de l'API affichée dans la langue demandée (inchangée en français ou si inconnue). */
export const libelleValeur = (valeur: string, langue: Langue): string =>
  langue === 'en' ? VALEURS_EN[valeur] ?? valeur : valeur;

/**
 * Ancien export, libellés français uniquement : conservé pour compatibilité.
 * Pour un affichage bilingue, utiliser getFilterOptions(langue).
 */
export const FILTER_OPTIONS: OptionsFiltre = OPTIONS_PAR_LANGUE.fr;