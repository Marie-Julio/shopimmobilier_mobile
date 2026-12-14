/**
 * Moyens de paiement en ligne actifs (GET /paiements/moyens) et choix de l'utilisateur.
 *
 *   const { moyens, moyen, detail, choisir } = useMoyensPaiement();
 *   moyen   // 'djomy' (par défaut) | 'fedapay'
 *
 * Seuls les moyens `actif` sont proposés ; en cas d'erreur (réseau, API
 * ancienne…), repli sur Djomy seul. Réponse gardée 5 min en mémoire.
 */
import { estOk, getMoyensPaiement } from '@/services/abonnements';
import type { MoyenPaiement, MoyenPaiementDisponible } from '@/types/abonnement';
import { useEffect, useState } from 'react';

/** Noms commerciaux des prestataires (identiques en FR et EN). */
export const NOMS_MOYENS: Record<MoyenPaiement, string> = { djomy: 'Djomy', fedapay: 'FedaPay' };

/**
 * Phrase du montant facturé par le prestataire (déjà formaté), ex. « Montant facturé : 3 226 FCFA (hors frais FedaPay). » :
 * les frais FedaPay sont ajoutés au client sur la page de paiement.
 */
export function phraseMontantFacture(
  tr: (fr: string, en: string) => string,
  montant: string | null,
  moyen?: MoyenPaiement | null
): string {
  if (!montant) return '';
  if (moyen === 'fedapay') {
    const nom = NOMS_MOYENS.fedapay;
    return tr(`Montant facturé : ${montant} (hors frais ${nom}).`, `Amount billed: ${montant} (excluding ${nom} fees).`);
  }
  return tr(`Montant débité : ${montant}.`, `Amount charged: ${montant}.`);
}

const ORDRE: MoyenPaiement[] = ['djomy', 'fedapay'];
const MOYENS_PAR_DEFAUT: MoyenPaiementDisponible[] = [{ code: 'djomy', actif: true, devise: 'GNF' }];
const DUREE_CACHE_MS = 5 * 60 * 1000;

let cache: { moyens: MoyenPaiementDisponible[]; date: number } | null = null;
let enVol: Promise<MoyenPaiementDisponible[]> | null = null;

const cacheValide = () => !!cache && Date.now() - cache.date < DUREE_CACHE_MS;

function normaliser(data: unknown): MoyenPaiementDisponible[] {
  if (!Array.isArray(data)) return [];
  const vus = new Set<string>();
  return data
    .filter((m): m is MoyenPaiementDisponible => {
      const code = (m as MoyenPaiementDisponible | null)?.code;
      if (!code || !ORDRE.includes(code) || !(m as MoyenPaiementDisponible).actif || vus.has(code)) return false;
      vus.add(code);
      return true;
    })
    .sort((a, b) => ORDRE.indexOf(a.code) - ORDRE.indexOf(b.code));
}

export function chargerMoyensPaiement(): Promise<MoyenPaiementDisponible[]> {
  if (cache && cacheValide()) return Promise.resolve(cache.moyens);
  if (!enVol) {
    enVol = (async () => {
      try {
        const res = await getMoyensPaiement();
        const moyens = estOk(res) ? normaliser(res.data.data) : [];
        if (moyens.length) {
          cache = { moyens, date: Date.now() };
          return moyens;
        }
      } catch {
        // Repli sur Djomy seul.
      }
      return MOYENS_PAR_DEFAUT;
    })().finally(() => {
      enVol = null;
    });
  }
  return enVol;
}

export default function useMoyensPaiement() {
  const [moyens, setMoyens] = useState<MoyenPaiementDisponible[]>(() => (cache && cacheValide() ? cache.moyens : MOYENS_PAR_DEFAUT));
  const [chargement, setChargement] = useState(() => !cacheValide());
  const [choix, setChoix] = useState<MoyenPaiement>('djomy');

  useEffect(() => {
    let actif = true;
    chargerMoyensPaiement().then((liste) => {
      if (!actif) return;
      setMoyens(liste);
      setChargement(false);
    });
    return () => {
      actif = false;
    };
  }, []);

  const detail = moyens.find((m) => m.code === choix) ?? moyens[0];
  return { moyens, moyen: detail.code, detail, choisir: setChoix, chargement };
}
