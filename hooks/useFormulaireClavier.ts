import { createElement, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  ScrollView,
  TextInput,
  View,
  type KeyboardEvent,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Confort de saisie des formulaires.
 *
 * L'application s'affiche bord à bord (edge-to-edge, imposé par Android 15+) :
 * la fenêtre ne rétrécit plus quand le clavier s'ouvre, il recouvre donc le
 * bas de l'écran. Ce hook s'en charge :
 *
 *  1. Le champ sur lequel on tape remonte juste au-dessus du clavier.
 *  2. La touche « Entrée » passe au champ suivant.
 *  3. Sur le dernier champ, la touche devient « OK » et referme le clavier.
 *
 * Utilisation dans un écran :
 *
 *   const clavier = useFormulaireClavier(['nom', 'email', 'telephone']);
 *   <ScrollView {...clavier.propsScrollView}>
 *     <TextInput {...clavier.champ('nom')} />
 *     <TextInput {...clavier.champ('email', { keyboardType: 'email-address' })} />
 *     <TextInput {...clavier.champ('telephone')} />
 *     {clavier.espaceClavier}
 *   </ScrollView>
 *
 * `espaceClavier` (à placer en dernier dans le ScrollView) ajoute, clavier
 * ouvert, l'espace nécessaire pour remonter les champs situés tout en bas.
 *
 * `bloc(cle)`, étalé sur la vue qui contient un formulaire, fait remonter tout
 * ce formulaire en haut de l'écran dès qu'un de ses champs est touché.
 *
 * Dans une <Modal> (fenêtre séparée), passer { modal: true } et appliquer
 * `decalageClavier` en paddingBottom sur le fond plein écran de la modale :
 * son contenu se place alors au-dessus du clavier.
 *
 * `revenirEnHaut()` ramène le défilement en haut et annule toute remontée en
 * cours (changement d'étape d'un formulaire, par exemple).
 *
 * Un champ multiligne se déclare avec { multiligne: true } : « Entrée » y
 * insère un retour à la ligne au lieu de sauter au champ suivant.
 */

type Mesure = { y: number; h: number };
type Cadre = { pageY: number; h: number };
type Options = { modal?: boolean };

const MARGE = 24;
const MARGE_HAUT_BLOC = 12;

// Les mesures natives peuvent ne jamais répondre : on abandonne au bout de ce délai.
const DELAI_MESURE = 500;

// Sur Android, l'ouverture du clavier dans une modale n'est pas toujours
// signalée : passé ce délai, on prend une hauteur estimée.
const DELAI_CLAVIER_MODALE = 450;
const PART_ECRAN_CLAVIER_ESTIMEE = 0.45;

// Dernière hauteur de clavier réellement mesurée, partagée par tous les
// formulaires : c'est la meilleure estimation possible dans une modale.
let derniereHauteurClavier = 0;

const hauteurEcran = () => Dimensions.get('screen').height;

/**
 * Position d'un élément dans le contenu du ScrollView.
 * La nouvelle architecture exige une référence native (et non un numéro de
 * nœud) comme repère, sinon la mesure échoue sans rien dire.
 */
function mesurer(element: any, repere: any): Promise<Mesure | null> {
  return new Promise((resolve) => {
    if (!element?.measureLayout || !repere) return resolve(null);
    setTimeout(() => resolve(null), DELAI_MESURE);
    try {
      element.measureLayout(
        repere,
        (_x: number, y: number, _w: number, h: number) => resolve({ y, h }),
        () => resolve(null)
      );
    } catch {
      resolve(null);
    }
  });
}

/**
 * Position d'un élément par rapport au haut de l'écran (vue racine, ou
 * modale qui l'englobe). measureInWindow ne convient pas : sur Android, il
 * mesure depuis le bas de la barre d'état, comptée deux fois en edge-to-edge.
 */
function cadre(element: any): Promise<Cadre | null> {
  return new Promise((resolve) => {
    if (!element?.measure) return resolve(null);
    setTimeout(() => resolve(null), DELAI_MESURE);
    try {
      element.measure((_x: number, _y: number, _w: number, h: number, _pageX: number, pageY: number) =>
        resolve({ pageY: pageY || 0, h: h || 0 })
      );
    } catch {
      resolve(null);
    }
  });
}

/**
 * Haut du clavier à l'écran, ou null s'il est fermé. Si sa position n'est
 * pas fournie, on la déduit de sa hauteur. Sur Android, React Native retire
 * la barre de navigation de la hauteur annoncée, alors qu'en edge-to-edge
 * l'écran s'étend sous cette barre.
 */
function hautDuClavier(
  fin: { screenY?: number; height?: number } | undefined,
  insetBas: number
): number | null {
  const hauteur = fin?.height ?? 0;
  if (hauteur <= 0) return null;
  const ecran = hauteurEcran();
  const y = fin?.screenY ?? 0;
  if (y > 0 && y < ecran) return y;
  return ecran - (Platform.OS === 'android' ? hauteur + insetBas : hauteur);
}

type EspaceStore = {
  lire: () => number;
  abonner: (rappel: () => void) => () => void;
  /** Renvoie true si la hauteur a changé (la mise en page va donc changer). */
  definir: (valeur: number) => boolean;
  vue: View | null;
  attacher: (vue: View | null) => void;
};

function creerEspaceStore(): EspaceStore {
  let valeur = 0;
  const abonnes = new Set<() => void>();
  const store: EspaceStore = {
    lire: () => valeur,
    abonner: (rappel) => {
      abonnes.add(rappel);
      return () => { abonnes.delete(rappel); };
    },
    definir: (nouvelle) => {
      if (nouvelle === valeur) return false;
      valeur = nouvelle;
      abonnes.forEach((rappel) => rappel());
      return true;
    },
    vue: null,
    attacher: (vue) => { store.vue = vue; },
  };
  return store;
}

// Composant autonome : seul l'espace se redessine quand le clavier s'ouvre,
// pas tout l'écran.
function EspaceClavier({ store }: { store: EspaceStore }) {
  const hauteur = useSyncExternalStore(store.abonner, store.lire, store.lire);
  return createElement(View, { ref: store.attacher, collapsable: false, style: { height: hauteur } });
}

export function useFormulaireClavier<T extends string>(ordre: T[], options: Options = {}) {
  const modal = options.modal === true;
  const insets = useSafeAreaInsets();
  const insetsRef = useRef(insets);
  const scrollRef = useRef<ScrollView | null>(null);
  const champsRef = useRef<Partial<Record<T, TextInput | null>>>({});
  const blocsRef = useRef(new Map<string, View>());
  const champActif = useRef<T | null>(null);
  const positionY = useRef(0);          // défilement courant
  const hautClavier = useRef<number | null>(null);  // haut du clavier à l'écran, null = fermé
  const clavierEstime = useRef(false);  // position estimée faute d'avoir été signalée
  const hauteurVisible = useRef(0);     // hauteur de la zone de défilement
  const hauteurContenu = useRef(0);
  // false tant que hauteurContenu ne reflète pas encore la dernière hauteur
  // demandée pour l'espace sous le formulaire.
  const contenuAJour = useRef(true);
  const defilementEnAttente = useRef<number | null>(null);
  // Incrémenté à chaque focus, blur, fermeture du clavier ou retour en haut :
  // une remontée lancée avant est alors abandonnée.
  const generation = useRef(0);
  const [espace] = useState(creerEspaceStore);
  const [decalageClavier, setDecalageClavier] = useState(0);
  const surDemontage = useRef<(nom: T) => void>(() => {});
  // Une référence stable par champ : React ne la rappelle avec null que si le
  // champ disparaît vraiment, et non à chaque nouveau rendu.
  const [refsChamps] = useState(
    () => new Map(ordre.map((nom) => [nom, (el: TextInput | null) => {
      champsRef.current[nom] = el;
      if (!el) surDemontage.current(nom);
    }] as const))
  );

  useEffect(() => { insetsRef.current = insets; }, [insets]);

  const annulerDefilement = useCallback(() => {
    generation.current += 1;
    defilementEnAttente.current = null;
  }, []);

  /** Défile vers la cible en attente dès que le contenu est assez long. */
  const tenterDefilement = useCallback(() => {
    const y = defilementEnAttente.current;
    if (y === null || !contenuAJour.current) return;
    if (hauteurContenu.current - hauteurVisible.current < y - 1) return;
    defilementEnAttente.current = null;
    scrollRef.current?.scrollTo({ y, animated: true });
  }, []);

  const defiler = useCallback((cible: number, hauteur: number, mesureEspace: Mesure | null) => {
    const y = Math.max(0, Math.round(cible));

    // Pas d'espace sous le formulaire : rien à attendre, on défile au mieux.
    if (!mesureEspace) {
      defilementEnAttente.current = null;
      scrollRef.current?.scrollTo({ y, animated: true });
      return;
    }

    defilementEnAttente.current = y;

    // Pas assez de contenu sous le champ pour le remonter (formulaire en bas
    // de page) : on allonge l'espace sous le formulaire. Le calcul part du
    // haut de cet espace, qui ne dépend pas de sa hauteur actuelle.
    const sousEspace = contenuAJour.current
      ? Math.max(0, hauteurContenu.current - mesureEspace.y - mesureEspace.h)
      : 0;
    const besoin = Math.ceil(y + hauteur - mesureEspace.y - sousEspace);
    if (espace.definir(Math.max(espace.lire(), besoin, 0))) contenuAJour.current = false;
    tenterDefilement();

    // Filet de sécurité si la nouvelle mise en page tarde : on défile au
    // mieux, sans abandonner la cible tant que la hauteur n'est pas confirmée.
    const demande = generation.current;
    setTimeout(() => {
      if (demande !== generation.current || defilementEnAttente.current !== y) return;
      scrollRef.current?.scrollTo({ y, animated: true });
      if (contenuAJour.current) defilementEnAttente.current = null;
    }, 600);
  }, [espace, tenterDefilement]);

  /** Fait remonter le champ (ou tout son formulaire) au-dessus du clavier. */
  const remonter = useCallback(async (nom: T) => {
    const champ = champsRef.current[nom];
    const scroll = scrollRef.current as any;
    if (!champ || !scroll || hautClavier.current === null) return;

    const demande = generation.current;
    const contenu = scroll.getInnerViewRef?.() ?? scroll.getInnerViewNode?.();
    const blocs = [...blocsRef.current.values()];
    const [mesureChamp, cadreScroll, mesureEspace, ...mesuresBlocs] = await Promise.all([
      mesurer(champ, contenu),
      cadre(scroll),
      mesurer(espace.vue, contenu),
      ...blocs.map((b) => mesurer(b, contenu)),
    ]);
    if (!mesureChamp || demande !== generation.current || hautClavier.current === null) return;

    const hauteur = cadreScroll?.h || hauteurVisible.current;
    hauteurVisible.current = hauteur;
    const hautScroll = cadreScroll?.pageY ?? 0;
    // Dans une modale, le fond est déjà décalé au-dessus du clavier.
    const recouvrement = modal ? 0 : Math.max(0, hautScroll + hauteur - hautClavier.current);
    const visible = Math.max(0, hauteur - recouvrement);
    const sousBarreEtat = Math.max(0, insetsRef.current.top - hautScroll);
    const basDuChamp = mesureChamp.y + mesureChamp.h;
    const bloc = mesuresBlocs.find(
      (m) => m && m.y <= mesureChamp.y + 1 && basDuChamp <= m.y + m.h + 1
    );
    let cible: number;

    if (bloc) {
      // Tout le formulaire remonte en haut de l'écran, sous la barre d'état.
      cible = bloc.y - sousBarreEtat - MARGE_HAUT_BLOC;
      // Écran trop petit pour tout afficher : le champ reste au moins visible.
      if (basDuChamp > cible + visible - MARGE) cible = basDuChamp - visible + MARGE;
    } else if (basDuChamp > positionY.current + visible - MARGE) {
      cible = basDuChamp - visible + MARGE;
    } else if (mesureChamp.y < positionY.current + sousBarreEtat + MARGE) {
      cible = mesureChamp.y - sousBarreEtat - MARGE;
    } else {
      return;
    }

    defiler(cible, hauteur, modal ? null : mesureEspace);
  }, [defiler, espace, modal]);

  /** Modale : le fond est décalé tant qu'un de ses champs est actif, clavier ouvert. */
  const majDecalage = useCallback(() => {
    if (!modal) return;
    const haut = hautClavier.current;
    setDecalageClavier(
      haut !== null && champActif.current !== null ? Math.max(0, Math.round(hauteurEcran() - haut)) : 0
    );
  }, [modal]);

  const ouvrirClavier = useCallback((haut: number, estime: boolean) => {
    hautClavier.current = haut;
    clavierEstime.current = estime;
    if (!estime) derniereHauteurClavier = Math.max(0, hauteurEcran() - haut);
    majDecalage();
    // On mesure une fois le clavier ouvert : sa position est alors connue.
    if (champActif.current) remonter(champActif.current);
  }, [majDecalage, remonter]);

  const fermerClavier = useCallback(() => {
    hautClavier.current = null;
    clavierEstime.current = false;
    annulerDefilement();
    if (espace.definir(0)) contenuAJour.current = false;
    majDecalage();
  }, [annulerDefilement, espace, majDecalage]);

  useEffect(() => {
    const ouvert = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e: KeyboardEvent) => {
        const haut = hautDuClavier(e.endCoordinates, insetsRef.current.bottom);
        if (haut !== null) ouvrirClavier(haut, false);
      }
    );
    const ferme = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      fermerClavier
    );
    return () => { ouvert.remove(); ferme.remove(); };
  }, [ouvrirClavier, fermerClavier]);

  // Le champ actif disparaît (modale refermée, étape suivante) sans signaler
  // sa perte de focus : on oublie le champ et le décalage de la modale.
  useEffect(() => {
    surDemontage.current = (nom: T) => {
      if (champActif.current !== nom) return;
      champActif.current = null;
      annulerDefilement();
      if (clavierEstime.current) fermerClavier();
      else majDecalage();
    };
  }, [annulerDefilement, fermerClavier, majDecalage]);

  /** Revient en haut du formulaire (changement d'étape, par exemple). */
  const revenirEnHaut = useCallback(() => {
    annulerDefilement();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [annulerDefilement]);

  const propsScrollView = {
    ref: scrollRef,
    keyboardShouldPersistTaps: 'handled' as const,
    keyboardDismissMode: (Platform.OS === 'ios' ? 'interactive' : 'on-drag') as
      | 'interactive'
      | 'on-drag',
    scrollEventThrottle: 16,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      positionY.current = e.nativeEvent.contentOffset.y;
      hauteurVisible.current = e.nativeEvent.layoutMeasurement.height;
    },
    onLayout: (e: LayoutChangeEvent) => {
      hauteurVisible.current = e.nativeEvent.layout.height;
      // La zone a changé de taille clavier ouvert (fond de modale décalé,
      // par exemple) : on revérifie que le champ reste visible.
      if (champActif.current && hautClavier.current !== null) remonter(champActif.current);
    },
    onContentSizeChange: (_largeur: number, hauteur: number) => {
      hauteurContenu.current = hauteur;
      contenuAJour.current = true;
      tenterDefilement();
    },
  };

  /** Props à étaler sur la vue qui contient un formulaire à remonter en entier. */
  const bloc = (cle: string) => ({
    ref: (el: View | null) => {
      if (el) blocsRef.current.set(cle, el);
      else blocsRef.current.delete(cle);
    },
    collapsable: false,
  });

  /** Props à étaler sur un <TextInput>. */
  const champ = useCallback(
    (
      nom: T,
      options: TextInputProps & { multiligne?: boolean } = {}
    ): TextInputProps & { ref: (el: TextInput | null) => void } => {
      const { multiligne, onFocus, onBlur, ...reste } = options;
      const index = ordre.indexOf(nom);
      const suivant = index >= 0 && index < ordre.length - 1 ? ordre[index + 1] : null;

      return {
        ref: refsChamps.get(nom) ?? ((el: TextInput | null) => { champsRef.current[nom] = el; }),
        onFocus: (e) => {
          annulerDefilement();
          champActif.current = nom;
          if (hautClavier.current === null && Keyboard.isVisible()) {
            const haut = hautDuClavier(Keyboard.metrics(), insetsRef.current.bottom);
            if (haut !== null) {
              hautClavier.current = haut;
              clavierEstime.current = false;
            }
          }
          if (hautClavier.current !== null) {
            // Clavier déjà ouvert (passage d'un champ à l'autre) : on remonte
            // tout de suite. Sinon, c'est son ouverture qui déclenche la remontée.
            majDecalage();
            remonter(nom);
          } else if (modal) {
            const demande = generation.current;
            setTimeout(() => {
              if (demande !== generation.current || champActif.current !== nom || hautClavier.current !== null) return;
              const estimee = derniereHauteurClavier || hauteurEcran() * PART_ECRAN_CLAVIER_ESTIMEE;
              ouvrirClavier(hauteurEcran() - estimee, true);
            }, DELAI_CLAVIER_MODALE);
          }
          onFocus?.(e);
        },
        onBlur: (e) => {
          if (champActif.current === nom) {
            champActif.current = null;
            annulerDefilement();
            // Laisse au champ suivant le temps de prendre le focus, pour que
            // le fond de la modale ne saute pas d'un champ à l'autre.
            if (modal) {
              setTimeout(() => {
                if (champActif.current !== null) return;
                if (clavierEstime.current) fermerClavier();
                else majDecalage();
              }, 150);
            }
          }
          onBlur?.(e);
        },
        ...(multiligne
          ? { multiline: true }
          : {
              returnKeyType: suivant ? 'next' : 'done',
              // 'submit' garde le clavier ouvert pour enchaîner sur le champ
              // suivant ; 'blurAndSubmit' le referme sur le dernier champ.
              // (submitBehavior remplace blurOnSubmit depuis React Native 0.73.)
              submitBehavior: suivant ? 'submit' : 'blurAndSubmit',
              onSubmitEditing: () => {
                // Le champ suivant peut ne pas être affiché (formulaire en
                // plusieurs étapes) : dans ce cas on referme le clavier
                // plutôt que de le laisser ouvert sans rien faire.
                const cible = suivant ? champsRef.current[suivant] : null;
                if (cible) cible.focus();
                else Keyboard.dismiss();
              },
            }),
        ...reste,
      };
    },
    [ordre, modal, refsChamps, remonter, annulerDefilement, majDecalage, ouvrirClavier, fermerClavier]
  );

  return {
    propsScrollView,
    bloc,
    champ,
    scrollRef,
    revenirEnHaut,
    decalageClavier,
    espaceClavier: createElement(EspaceClavier, { store: espace }),
    focus: (nom: T) => champsRef.current[nom]?.focus(),
  };
}
