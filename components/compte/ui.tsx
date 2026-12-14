/**
 * Briques d'interface de l'espace client (cartes, pastilles, états vides,
 * lignes de menu, avatar). Couleurs : kit formulaires + charte ShopImmobilier.
 */
import { FORM_COLORS, FORM_RADIUS } from '@/components/form';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { COULEURS_COMPTE } from './outils';

type NomIcone = keyof typeof Ionicons.glyphMap;

export function Carte({ children, style, onPress, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} testID={testID} accessibilityRole="button" style={({ pressed }) => [s.carte, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return (
    <View style={[s.carte, style]} testID={testID}>
      {children}
    </View>
  );
}

export function Pastille({ libelle, couleur, fond, icone }: { libelle: string; couleur: string; fond: string; icone?: NomIcone }) {
  return (
    <View style={[s.pastille, { backgroundColor: fond }]}>
      {icone ? <Ionicons name={icone} size={12} color={couleur} /> : null}
      <Text style={[s.pastilleTexte, { color: couleur }]} numberOfLines={1}>
        {libelle}
      </Text>
    </View>
  );
}

export function EtatVide({ icone, titre, texte, action }: { icone: NomIcone; titre: string; texte?: string; action?: ReactNode }) {
  return (
    <View style={s.vide}>
      <View style={s.videIcone}>
        <Ionicons name={icone} size={34} color={COULEURS_COMPTE.primaire} />
      </View>
      <Text style={s.videTitre}>{titre}</Text>
      {texte ? <Text style={s.videTexte}>{texte}</Text> : null}
      {action ? <View style={{ marginTop: 16, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function LigneMenu({
  icone,
  titre,
  sousTitre,
  badge,
  couleur = COULEURS_COMPTE.primaire,
  onPress,
  testID,
  derniere,
}: {
  icone: NomIcone;
  titre: string;
  sousTitre?: string;
  badge?: number | string | null;
  couleur?: string;
  onPress: () => void;
  testID?: string;
  derniere?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [s.ligne, !derniere && s.ligneBordure, pressed && { backgroundColor: '#F8FAFC' }]}
    >
      <View style={[s.ligneIcone, { backgroundColor: `${couleur}14` }]}>
        <Ionicons name={icone} size={19} color={couleur} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.ligneTitre}>{titre}</Text>
        {sousTitre ? (
          <Text style={s.ligneSousTitre} numberOfLines={2}>
            {sousTitre}
          </Text>
        ) : null}
      </View>
      {badge !== undefined && badge !== null && badge !== 0 && badge !== '' ? (
        <View style={s.ligneBadge}>
          <Text style={s.ligneBadgeTexte}>{typeof badge === 'number' && badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={FORM_COLORS.muted} />
    </Pressable>
  );
}

const initiales = (nom: string) => {
  const mots = nom.trim().split(/\s+/).filter(Boolean);
  if (!mots.length) return '?';
  return (mots.length === 1 ? mots[0].slice(0, 2) : mots[0][0] + mots[mots.length - 1][0]).toUpperCase();
};

export function AvatarCompte({ nom, photo, taille = 64 }: { nom: string; photo?: string | null; taille?: number }) {
  const uri = urlStockage(photo);
  return (
    <View style={[s.avatar, { width: taille, height: taille, borderRadius: taille / 2 }]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: taille, height: taille, borderRadius: taille / 2 }} contentFit="cover" transition={150} />
      ) : (
        <Text style={[s.avatarTexte, { fontSize: taille * 0.36 }]}>{initiales(nom)}</Text>
      )}
    </View>
  );
}

/** Puces de filtre horizontales, prévues pour l'en-tête sombre (`headerExtra` de FormScreen). */
export function PucesFiltre<T extends string>({
  options,
  valeur,
  onChange,
}: {
  options: { valeur: T; libelle: string; compteur?: number }[];
  valeur: T;
  onChange: (v: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <Pressable
            key={o.valeur}
            onPress={() => onChange(o.valeur)}
            accessibilityRole="button"
            accessibilityState={{ selected: actif }}
            style={[s.puce, actif && s.puceActive]}
            testID={`filtre-${o.valeur}`}
          >
            <Text style={[s.puceTexte, actif && s.puceTexteActive]}>
              {o.libelle}
              {o.compteur !== undefined ? ` (${o.compteur})` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Titre de bloc dans les listes (« Historique », « Plans disponibles »…). */
export function TitreBloc({ titre, droite }: { titre: string; droite?: ReactNode }) {
  return (
    <View style={s.titreBloc}>
      <Text style={s.titreBlocTexte}>{titre}</Text>
      {droite}
    </View>
  );
}

const s = StyleSheet.create({
  carte: {
    backgroundColor: '#FFFFFF',
    borderRadius: FORM_RADIUS.card,
    padding: 16,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: FORM_COLORS.divider,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  pastille: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: FORM_RADIUS.pill,
  },
  pastilleTexte: { fontSize: 11.5, fontWeight: '700' },
  vide: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  videIcone: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COULEURS_COMPTE.primairePale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  videTitre: { fontSize: 17, fontWeight: '700', color: FORM_COLORS.text, textAlign: 'center' },
  videTexte: { fontSize: 13.5, color: FORM_COLORS.muted, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 4 },
  ligneBordure: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: FORM_COLORS.divider },
  ligneIcone: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  ligneTitre: { fontSize: 15, fontWeight: '600', color: FORM_COLORS.text },
  ligneSousTitre: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 2 },
  ligneBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: COULEURS_COMPTE.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ligneBadgeTexte: { color: '#fff', fontSize: 11, fontWeight: '800' },
  avatar: { backgroundColor: COULEURS_COMPTE.primaire, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarTexte: { color: '#fff', fontWeight: '800' },
  puce: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: FORM_RADIUS.pill,
    borderWidth: 1,
    borderColor: FORM_COLORS.headerBorder,
  },
  puceActive: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  puceTexte: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  puceTexteActive: { color: COULEURS_COMPTE.primaire },
  titreBloc: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 10 },
  titreBlocTexte: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text },
});
