/**
 * Paiement d'une formule d'abonnement depuis l'app mobile (Djomy ou FedaPay).
 *
 *   const paiement = usePaiementAbonnement();
 *   await paiement.payer(plan, '620000000');            // Djomy (défaut)
 *   await paiement.payer(plan, undefined, 'fedapay');   // FedaPay (numéro saisi sur sa page)
 *   paiement.etat  // 'idle' | 'ouverture' | 'verification' | 'reussi' | 'echoue' | 'annule'
 *   paiement.facture // montant réellement débité ({ montant: 3226, devise: 'XOF', … }) ou null
 *
 * 1. POST /abonnements/souscrire (plateforme mobile, `moyen_paiement`) →
 *    `lien_paiement` du prestataire (page de simulation en local) ;
 * 2. ouverture du navigateur intégré (`openAuthSessionAsync`) jusqu'au retour
 *    `shopimmobilier://abonnement/retour?reference=…&statut=…` (même retour
 *    pour Djomy et FedaPay) ;
 * 3. confirmation par le serveur : GET /abonnements/paiements/{reference}
 *    toutes les 3 s (2 min maximum ; 30 s si le navigateur a été fermé sans
 *    retour — le paiement validé plus tard est appliqué automatiquement).
 */
import { messageErreur } from '@/components/compte/outils';
import { rafraichirSession } from '@/hooks/useSession';
import { trad, useLangue } from '@/i18n';
import { estOk, getStatutPaiement, souscrire } from '@/services/abonnements';
import type { MoyenPaiement, PlanAbonnement, Souscription } from '@/types/abonnement';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

export type EtatPaiement = 'idle' | 'ouverture' | 'verification' | 'reussi' | 'echoue' | 'annule';

export const URL_RETOUR_PAIEMENT = 'shopimmobilier://abonnement/retour';

const INTERVALLE_MS = 3000;
const DUREE_MAX_MS = 2 * 60 * 1000;
const DUREE_APRES_FERMETURE_MS = 30 * 1000;

/**
 * Références suivies par un écran ouvert : sur Android, le lien profond de
 * retour ouvre aussi `app/abonnement/retour.tsx`, qui se referme alors tout
 * seul pour laisser l'écran d'origine afficher le résultat.
 */
const referencesSuivies = new Set<string>();
export const estPaiementSuivi = (reference?: string | null): boolean => !!reference && referencesSuivies.has(reference);

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Message local bilingue (traduit à l'affichage) ou message déjà rédigé (serveur). */
type MessagePaiement = string | { fr: string; en: string };

export const MESSAGES_PAIEMENT = {
  echoue: {
    fr: "Le paiement a été refusé ou n'a pas abouti. Aucun montant n'a été validé : vous pouvez réessayer.",
    en: 'The payment was declined or did not go through. No amount was charged: you can try again.',
  },
  annule: { fr: 'Le paiement a été annulé.', en: 'The payment was cancelled.' },
  nonFinalise: {
    fr: "Paiement non finalisé. Si vous l'avez confirmé sur votre téléphone, il sera pris en compte automatiquement dans quelques minutes (voir « Mon abonnement »).",
    en: 'Payment not completed. If you confirmed it on your phone, it will be applied automatically within a few minutes (see “My subscription”).',
  },
  delai: {
    fr: "Le paiement n'est pas encore confirmé. S'il a bien été débité, votre abonnement sera activé automatiquement dans quelques minutes (voir « Mon abonnement »).",
    en: 'The payment is not confirmed yet. If it was debited, your subscription will be activated automatically within a few minutes (see “My subscription”).',
  },
} satisfies Record<string, MessagePaiement>;

/** Montant réellement débité par le prestataire (FedaPay : converti en XOF). */
export interface FacturePaiement {
  moyen: MoyenPaiement;
  montant: number | null;
  devise: string | null;
  /** Nombre de GNF pour 1 XOF appliqué, sinon null. */
  taux: number | null;
}

export default function usePaiementAbonnement() {
  const { tr } = useLangue();
  const [etat, setEtat] = useState<EtatPaiement>('idle');
  const [souscription, setSouscription] = useState<Souscription | null>(null);
  const [facture, setFacture] = useState<FacturePaiement | null>(null);
  const [message, setMessage] = useState<MessagePaiement | null>(null);
  const erreur = message === null ? null : typeof message === 'string' ? message : tr(message.fr, message.en);
  const generation = useRef(0);
  const monte = useRef(true);

  useEffect(() => {
    monte.current = true;
    return () => {
      monte.current = false;
      generation.current += 1;
    };
  }, []);

  /** Arrête une vérification en cours et revient à l'état initial. */
  const reinitialiser = useCallback(() => {
    generation.current += 1;
    setEtat('idle');
    setSouscription(null);
    setFacture(null);
    setMessage(null);
  }, []);

  const payer = useCallback(async (plan: PlanAbonnement, telephone?: string, moyen: MoyenPaiement = 'djomy'): Promise<EtatPaiement> => {
    generation.current += 1;
    const gen = generation.current;
    const actif = () => monte.current && gen === generation.current;
    const terminer = (e: EtatPaiement, s: Souscription | null, msg: MessagePaiement | null = null): EtatPaiement => {
      if (actif()) {
        setEtat(e);
        if (s) setSouscription(s);
        setMessage(msg);
      }
      return e;
    };

    setEtat('ouverture');
    setMessage(null);
    setSouscription(null);
    setFacture(null);

    let reference = '';
    let lien: string | null = null;
    try {
      const res = await souscrire(plan.id_plan, telephone?.trim() || undefined, moyen);
      if (!estOk(res)) {
        if (res.status === 401) rafraichirSession();
        return terminer(
          'echoue',
          null,
          messageErreur(res, trad("Le paiement n'a pas pu être lancé. Réessayez.", 'The payment could not be started. Please try again.'))
        );
      }
      reference = res.data.reference;
      lien = res.data.lien_paiement;
      if (actif()) {
        setSouscription(res.data.souscription ?? null);
        setFacture({
          moyen: res.data.moyen_paiement ?? moyen,
          montant: res.data.montant_facture ?? null,
          devise: res.data.devise_facture ?? null,
          taux: res.data.taux_conversion ?? null,
        });
      }
    } catch (e) {
      return terminer(
        'echoue',
        null,
        messageErreur(
          e,
          trad(
            'Le service de paiement est momentanément indisponible. Réessayez dans quelques instants.',
            'The payment service is temporarily unavailable. Please try again in a few moments.'
          )
        )
      );
    }
    if (!actif()) return 'idle';

    referencesSuivies.add(reference);
    try {
      let navigateurFerme = false;
      if (lien) {
        try {
          if (Platform.OS === 'web') {
            await WebBrowser.openBrowserAsync(lien);
          } else {
            const resultat = await WebBrowser.openAuthSessionAsync(lien, URL_RETOUR_PAIEMENT);
            navigateurFerme = resultat.type !== 'success';
          }
        } catch {
          // Navigateur indisponible : on vérifie quand même le statut.
          navigateurFerme = true;
        }
      }
      if (!actif()) return 'idle';
      setEtat('verification');

      const limite = Date.now() + (navigateurFerme ? DUREE_APRES_FERMETURE_MS : DUREE_MAX_MS);
      let derniere: Souscription | null = null;
      while (actif()) {
        try {
          const res = await getStatutPaiement(reference);
          if (estOk(res)) {
            derniere = res.data.souscription ?? derniere;
            const { montant_facture: montant, devise_facture: devise, moyen_paiement: moyenServeur } = res.data;
            if (actif() && montant !== null && montant !== undefined && devise) {
              setFacture((f) => ({ moyen: moyenServeur ?? f?.moyen ?? moyen, montant, devise, taux: f?.taux ?? null }));
            }
            if (res.data.statut === 'reussi') return terminer('reussi', derniere);
            if (res.data.statut === 'echoue') return terminer('echoue', derniere, MESSAGES_PAIEMENT.echoue);
            if (res.data.statut === 'annule') return terminer('annule', derniere, MESSAGES_PAIEMENT.annule);
          } else if (res.status === 401 || res.status === 404) {
            if (res.status === 401) rafraichirSession();
            return terminer('echoue', derniere, messageErreur(res, trad('Paiement introuvable.', 'Payment not found.')));
          }
        } catch {
          // Coupure réseau : nouvel essai au prochain tour.
        }
        if (Date.now() >= limite) break;
        await pause(INTERVALLE_MS);
      }
      if (!actif()) return 'idle';
      return navigateurFerme
        ? terminer('annule', derniere, MESSAGES_PAIEMENT.nonFinalise)
        : terminer('echoue', derniere, MESSAGES_PAIEMENT.delai);
    } finally {
      const ref = reference;
      // Laisse au lien profond éventuel le temps d'arriver avant d'oublier la référence.
      setTimeout(() => referencesSuivies.delete(ref), 8000);
    }
  }, []);

  return { etat, souscription, facture, erreur, payer, reinitialiser };
}
