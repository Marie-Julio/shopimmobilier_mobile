import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Internationalisation FR / EN de l'application.
 *
 * Dans un composant :
 *   const { tr, langue, locale, champ } = useLangue();
 *   <Text>{tr('Se connecter', 'Sign in')}</Text>
 *   <Text>{tr(`${n} avis`, `${n} reviews`)}</Text>
 *   <Text>{champ(metier, 'nom')}</Text>               // metier.nom_en || metier.nom_fr
 *   date.toLocaleDateString(locale, { day: 'numeric', month: 'long' })
 *
 * Hors composant (alertes, utilitaires, messages d'erreur), évalué au moment de l'appel :
 *   trad('Connexion impossible', 'Unable to sign in')
 *
 * La langue choisie (sélecteur « FR | EN ») est mémorisée sous la clé « lang », comme sur le site web,
 * et envoyée à l'API dans l'en-tête Accept-Language.
 */
export type Langue = 'fr' | 'en';

export const CLE_LANGUE = 'lang';
export const LANGUES: { code: Langue; libelle: string; court: string }[] = [
  { code: 'fr', libelle: 'Français', court: 'FR' },
  { code: 'en', libelle: 'English', court: 'EN' },
];

let langueActive: Langue = 'fr';

/** Langue courante, lisible hors composant (ex. intercepteur axios). */
export const langueCourante = (): Langue => langueActive;

/** Traduction hors composant : à utiliser dans les fonctions utilitaires, jamais pour un texte rendu à l'écran. */
export const trad = (fr: string, en: string): string => (langueActive === 'en' ? en : fr);

/** Locale de formatage des dates et nombres. */
export const localeDe = (langue: Langue): string => (langue === 'en' ? 'en-GB' : 'fr-FR');

/**
 * Valeur localisée d'un champ bilingue renvoyé par l'API :
 * champLocalise(metier, 'nom', 'en') → metier.nom_en || metier.nom_fr.
 */
export function champLocalise(objet: unknown, champ: string, langue: Langue = langueActive): string {
  if (!objet || typeof objet !== 'object') return '';
  const o = objet as Record<string, unknown>;
  const autre: Langue = langue === 'en' ? 'fr' : 'en';
  const valeur = o[`${champ}_${langue}`] || o[`${champ}_${autre}`] || o[champ];
  return typeof valeur === 'string' ? valeur : valeur != null ? String(valeur) : '';
}

type ValeurLangue = {
  langue: Langue;
  setLangue: (l: Langue) => void;
  basculer: () => void;
  tr: (fr: string, en: string) => string;
  locale: string;
  champ: (objet: unknown, champ: string) => string;
};

const creerValeur = (langue: Langue, setLangue: (l: Langue) => void): ValeurLangue => ({
  langue,
  setLangue,
  basculer: () => setLangue(langue === 'fr' ? 'en' : 'fr'),
  tr: (fr, en) => (langue === 'en' ? en : fr),
  locale: localeDe(langue),
  champ: (objet, champ) => champLocalise(objet, champ, langue),
});

const LangueContext = createContext<ValeurLangue | null>(null);

export function LangueProvider({ children }: { children: ReactNode }) {
  const [langue, setLangueEtat] = useState<Langue>(langueActive);

  useEffect(() => {
    let actif = true;
    AsyncStorage.getItem(CLE_LANGUE)
      .then((stockee) => {
        if (!actif || (stockee !== 'fr' && stockee !== 'en')) return;
        langueActive = stockee;
        setLangueEtat(stockee);
      })
      .catch(() => {});
    return () => {
      actif = false;
    };
  }, []);

  const setLangue = useCallback((l: Langue) => {
    if (l !== 'fr' && l !== 'en') return;
    langueActive = l;
    setLangueEtat(l);
    AsyncStorage.setItem(CLE_LANGUE, l).catch(() => {});
  }, []);

  const valeur = useMemo(() => creerValeur(langue, setLangue), [langue, setLangue]);
  return <LangueContext.Provider value={valeur}>{children}</LangueContext.Provider>;
}

const valeurParDefaut = creerValeur('fr', (l) => {
  langueActive = l;
});

export function useLangue(): ValeurLangue {
  return useContext(LangueContext) ?? valeurParDefaut;
}
