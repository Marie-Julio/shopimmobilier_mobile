import { useLangue } from '@/i18n';
import type { Metier } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { C, NomIcone } from './utils';

const ICONES_PAR_SLUG: Record<string, NomIcone> = {
  plombier: 'water-outline',
  'electricien-batiment': 'flash-outline',
  macon: 'cube-outline',
  menuisier: 'hammer-outline',
  'peintre-batiment': 'color-palette-outline',
  carreleur: 'grid-outline',
  'soudeur-ferronnier': 'flame-outline',
  'frigoriste-climatisation': 'snow-outline',
  charpentier: 'triangle-outline',
  couvreur: 'home-outline',
  'platrier-plaquiste': 'layers-outline',
  'vitrier-aluminium': 'browsers-outline',
  serrurier: 'key-outline',
  'technicien-solaire': 'sunny-outline',
  etancheite: 'umbrella-outline',
  'staffeur-decorateur': 'sparkles-outline',
  'jardinier-paysagiste': 'leaf-outline',
  'foreur-puits': 'arrow-down-circle-outline',
  cuisinier: 'restaurant-outline',
  traiteur: 'fast-food-outline',
  boulanger: 'basket-outline',
  patissier: 'ice-cream-outline',
  boucher: 'storefront-outline',
  chauffeur: 'car-outline',
  'mecanicien-auto': 'build-outline',
  'reparateur-electronique': 'phone-portrait-outline',
  ebeniste: 'cube-outline',
  tapissier: 'bed-outline',
  couturier: 'cut-outline',
  tailleur: 'shirt-outline',
  cordonnier: 'footsteps-outline',
  maroquinier: 'bag-handle-outline',
  teinturier: 'color-fill-outline',
  brodeur: 'flower-outline',
  photographe: 'camera-outline',
  serigraphe: 'print-outline',
  videaste: 'videocam-outline',
  imprimeur: 'print-outline',
  coiffeur: 'cut-outline',
  estheticien: 'sparkles-outline',
  blanchisseur: 'shirt-outline',
  barbier: 'man-outline',
  sculpteur: 'body-outline',
  bijoutier: 'diamond-outline',
  ceramiste: 'cafe-outline',
  vannier: 'basket-outline',
};

/** Icône (pleine) d'une famille de métiers. */
const ICONES_FAMILLES: Record<string, NomIcone> = {
  'agroalimentaire-restauration': 'restaurant',
  'batiment-construction': 'business',
  'mecanique-electricite-transport': 'build',
  'bois-ameublement': 'hammer',
  'textile-cuir': 'cut',
  'audiovisuel-communication': 'camera',
  'hygiene-soins-corporels': 'sparkles',
  'artisanat-art-decoration': 'color-palette',
};

export function iconeFamille(famille: { slug: string; icone: string | null }): NomIcone {
  return ICONES_FAMILLES[famille.slug] ?? iconeMetierPleine({ slug: '', icone: famille.icone });
}

/** Correspondance des icônes Bootstrap (`metiers.icone`) pour les métiers ajoutés par l'admin. */
const ICONES_BOOTSTRAP: [RegExp, NomIcone][] = [
  [/droplet|water|moisture/, 'water-outline'],
  [/lightning|plug|lightbulb/, 'flash-outline'],
  [/bricks|bounding/, 'cube-outline'],
  [/hammer/, 'hammer-outline'],
  [/brush|palette|paint/, 'color-palette-outline'],
  [/grid|border/, 'grid-outline'],
  [/fire|flame/, 'flame-outline'],
  [/snow|thermometer|fan/, 'snow-outline'],
  [/house|building|roof/, 'home-outline'],
  [/layers|stack/, 'layers-outline'],
  [/window|door/, 'browsers-outline'],
  [/key|lock|shield/, 'key-outline'],
  [/sun|solar/, 'sunny-outline'],
  [/umbrella|cloud/, 'umbrella-outline'],
  [/stars|magic|gem/, 'sparkles-outline'],
  [/tree|flower|leaf|grass/, 'leaf-outline'],
  [/tools|wrench|gear/, 'build-outline'],
  [/car|truck/, 'car-outline'],
  [/scissors/, 'cut-outline'],
  [/cup|egg|basket|cake|shop/, 'restaurant-outline'],
  [/camera|printer|video/, 'camera-outline'],
  [/phone/, 'phone-portrait-outline'],
  [/bag/, 'bag-handle-outline'],
  [/rulers/, 'shirt-outline'],
  [/person/, 'person-outline'],
];

export function iconeMetier(metier?: Pick<Metier, 'slug' | 'icone'> | string | null): NomIcone {
  if (!metier) return 'construct-outline';
  const slug = typeof metier === 'string' ? metier : metier.slug;
  if (slug && ICONES_PAR_SLUG[slug]) return ICONES_PAR_SLUG[slug];
  const bi = typeof metier === 'string' ? '' : (metier.icone ?? '').toLowerCase();
  if (bi) {
    const trouve = ICONES_BOOTSTRAP.find(([motif]) => motif.test(bi));
    if (trouve) return trouve[1];
  }
  return 'construct-outline';
}

/** Version pleine (non « -outline ») d'une icône de métier. */
export function iconeMetierPleine(metier?: Pick<Metier, 'slug' | 'icone'> | string | null): NomIcone {
  const contour = iconeMetier(metier);
  const plein = contour.replace(/-outline$/, '') as NomIcone;
  return plein in Ionicons.glyphMap ? plein : contour;
}

interface Props {
  metiers: Metier[];
  /** Slug sélectionné (`null` = « Tous »). */
  selection?: string | null;
  onSelect: (slug: string | null) => void;
  afficherTous?: boolean;
  afficherCompteurs?: boolean;
  /** Variante sur fond sombre (en-tête dégradé). */
  surFondSombre?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export default function MetierChips({
  metiers,
  selection = null,
  onSelect,
  afficherTous = true,
  afficherCompteurs = true,
  surFondSombre = false,
  style,
  contentContainerStyle,
}: Props) {
  const { tr, champ } = useLangue();
  const puce = (cle: string, libelle: string, icone: NomIcone, actif: boolean, compteur: number | undefined, onPress: () => void) => (
    <TouchableOpacity
      key={cle}
      style={[styles.puce, surFondSombre && styles.puceSombre, actif && styles.puceActive]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected: actif }}
      testID={`metier-${cle}`}
    >
      <Ionicons name={icone} size={15} color={actif ? '#fff' : C.primaire} />
      <Text style={[styles.texte, actif && styles.texteActif]} numberOfLines={1}>
        {libelle}
      </Text>
      {afficherCompteurs && compteur !== undefined && (
        <View style={[styles.compteur, actif && styles.compteurActif]}>
          <Text style={[styles.compteurTexte, actif && styles.compteurTexteActif]}>{compteur}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={[styles.contenu, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {afficherTous && puce('tous', tr('Tous', 'All'), 'apps-outline', !selection, undefined, () => onSelect(null))}
      {metiers.map((m) =>
        puce(
          m.slug,
          champ(m, 'nom'),
          iconeMetier(m),
          selection === m.slug || selection === String(m.id_metier),
          m.nombre_artisans,
          () => onSelect(selection === m.slug && afficherTous ? null : m.slug)
        )
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenu: { paddingHorizontal: 18, gap: 8, paddingVertical: 4, alignItems: 'center' },
  puce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 30,
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: C.bordure,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  puceSombre: { borderColor: 'transparent' },
  puceActive: {
    backgroundColor: C.primaire,
    borderColor: C.primaire,
    shadowColor: C.primaire,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  texte: { fontSize: 13, color: C.primaire, fontWeight: '700', maxWidth: 170 },
  texteActif: { color: '#fff' },
  compteur: { backgroundColor: C.bleuClair, borderRadius: 10, minWidth: 20, paddingHorizontal: 5, paddingVertical: 1, alignItems: 'center' },
  compteurActif: { backgroundColor: 'rgba(255,255,255,0.22)' },
  compteurTexte: { fontSize: 11, fontWeight: '800', color: C.primaire },
  compteurTexteActif: { color: '#fff' },
});
