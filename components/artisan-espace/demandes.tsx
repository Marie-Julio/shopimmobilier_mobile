import { FORM_COLORS } from '@/components/form';
import { langueCourante, trad, useLangue, type Langue } from '@/i18n';
import type { DemandeRecue, StatutDemande } from '@/types/abonnement';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { formaterDate } from './format';

type NomIcone = keyof typeof Ionicons.glyphMap;

/** Libellés FR / EN des statuts d'une demande de devis. */
const LIBELLES_STATUTS: Record<StatutDemande, { fr: string; en: string }> = {
  nouvelle: { fr: 'Nouvelle', en: 'New' },
  vue: { fr: 'Vue', en: 'Seen' },
  en_cours: { fr: 'En cours', en: 'In progress' },
  terminee: { fr: 'Terminée', en: 'Completed' },
  refusee: { fr: 'Refusée', en: 'Declined' },
  annulee: { fr: 'Annulée par le client', en: 'Cancelled by the customer' },
};

/** Libellé d'un statut de demande dans la langue voulue (langue courante par défaut). */
export function libelleStatutDemande(statut: StatutDemande, langue: Langue = langueCourante()): string {
  const l = LIBELLES_STATUTS[statut] ?? LIBELLES_STATUTS.vue;
  return langue === 'en' ? l.en : l.fr;
}

/**
 * Libellés et couleurs des statuts d'une demande de devis (côté artisan).
 * `libelle` est un accesseur traduit au moment de la lecture (langue courante).
 */
export const STATUTS_DEMANDE: Record<StatutDemande, { readonly libelle: string; couleur: string; fond: string; icone: NomIcone }> = {
  nouvelle: {
    get libelle() {
      return libelleStatutDemande('nouvelle');
    },
    couleur: '#B54708',
    fond: '#FFFAEB',
    icone: 'sparkles',
  },
  vue: {
    get libelle() {
      return libelleStatutDemande('vue');
    },
    couleur: '#065483',
    fond: '#EEF6FB',
    icone: 'eye',
  },
  en_cours: {
    get libelle() {
      return libelleStatutDemande('en_cours');
    },
    couleur: '#6941C6',
    fond: '#F4F3FF',
    icone: 'construct',
  },
  terminee: {
    get libelle() {
      return libelleStatutDemande('terminee');
    },
    couleur: FORM_COLORS.success,
    fond: FORM_COLORS.successBg,
    icone: 'checkmark-done',
  },
  refusee: {
    get libelle() {
      return libelleStatutDemande('refusee');
    },
    couleur: FORM_COLORS.danger,
    fond: FORM_COLORS.dangerBg,
    icone: 'close-circle',
  },
  annulee: {
    get libelle() {
      return libelleStatutDemande('annulee');
    },
    couleur: '#667085',
    fond: '#F2F4F7',
    icone: 'ban',
  },
};

/** Filtres de la liste des demandes (`libelle` traduit au moment de la lecture). */
export const FILTRES_DEMANDES: { valeur: StatutDemande | null; readonly libelle: string }[] = [
  {
    valeur: null,
    get libelle() {
      return trad('Toutes', 'All');
    },
  },
  {
    valeur: 'nouvelle',
    get libelle() {
      return trad('Nouvelles', 'New');
    },
  },
  {
    valeur: 'vue',
    get libelle() {
      return trad('Vues', 'Seen');
    },
  },
  {
    valeur: 'en_cours',
    get libelle() {
      return trad('En cours', 'In progress');
    },
  },
  {
    valeur: 'terminee',
    get libelle() {
      return trad('Terminées', 'Completed');
    },
  },
  {
    valeur: 'refusee',
    get libelle() {
      return trad('Refusées', 'Declined');
    },
  },
  {
    valeur: 'annulee',
    get libelle() {
      return trad('Annulées', 'Cancelled');
    },
  },
];

export function BadgeStatutDemande({ statut }: { statut: StatutDemande }) {
  const { langue } = useLangue();
  const st = STATUTS_DEMANDE[statut] ?? STATUTS_DEMANDE.vue;
  return (
    <View style={[s.badge, { backgroundColor: st.fond }]}>
      <Ionicons name={st.icone} size={12} color={st.couleur} />
      <Text style={[s.badgeTexte, { color: st.couleur }]} numberOfLines={1}>
        {libelleStatutDemande(STATUTS_DEMANDE[statut] ? statut : 'vue', langue)}
      </Text>
    </View>
  );
}

/** « Kipé, Ratoma, Conakry ». */
export const lieuDemande = (d: Pick<DemandeRecue, 'ville' | 'commune' | 'quartier'>) =>
  [d.quartier, d.commune, d.ville].filter(Boolean).join(', ');

/** Nom complet si visible, sinon prénom + initiale (« Aminata F. »). */
export function nomClient(d: Pick<DemandeRecue, 'client'>, langue: Langue = langueCourante()): string {
  const { prenom, nom, initiale_nom } = d.client ?? ({} as DemandeRecue['client']);
  return [prenom, nom || initiale_nom].filter(Boolean).join(' ') || (langue === 'en' ? 'Customer' : 'Client');
}

/** Demande sur laquelle l'artisan peut encore agir. */
export const demandeOuverte = (statut: StatutDemande) => statut === 'nouvelle' || statut === 'vue' || statut === 'en_cours';

/**
 * « à l'instant », « il y a 12 min », « il y a 3 h », « hier », sinon la date
 * (« just now », « 12 min ago », « 3 h ago », « yesterday » en anglais).
 * `langue` : langue courante par défaut (évaluée à l'appel).
 */
export function ilYA(iso?: string | null, langue: Langue = langueCourante()): string {
  if (!iso) return '';
  const en = langue === 'en';
  const instant = new Date(iso).getTime();
  if (Number.isNaN(instant)) return formaterDate(iso, langue);
  const minutes = Math.floor((Date.now() - instant) / 60000);
  if (minutes < 1) return en ? 'just now' : "à l'instant";
  if (minutes < 60) return en ? `${minutes} min ago` : `il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return en ? `${heures} h ago` : `il y a ${heures} h`;
  if (heures < 48) return en ? 'yesterday' : 'hier';
  return formaterDate(iso, langue);
}

const s = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeTexte: { fontSize: 11.5, fontWeight: '700' },
});
