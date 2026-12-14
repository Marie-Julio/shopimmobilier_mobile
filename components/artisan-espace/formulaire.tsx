import { FORM_COLORS, FORM_RADIUS, FormInput, type FormInputProps } from '@/components/form';
import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextInput, type ViewStyle } from 'react-native';

type NomIcone = keyof typeof Ionicons.glyphMap;

/**
 * Compléments du kit `@/components/form` propres à l'espace artisan.
 */

/** Champ mot de passe du kit avec l'œil « afficher / masquer ». */
export const ChampMotDePasse = forwardRef<TextInput, Omit<FormInputProps, 'secureTextEntry' | 'rightIcon' | 'onRightIconPress'>>(
  function ChampMotDePasse(props, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <FormInput
        ref={ref}
        leftIcon="lock-closed-outline"
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
        secureTextEntry={!visible}
        rightIcon={visible ? 'eye-outline' : 'eye-off-outline'}
        onRightIconPress={() => setVisible((v) => !v)}
      />
    );
  }
);

/** Ligne « libellé … valeur » (fiche compte, détail d'une demande). */
export function LigneInfo({
  icone,
  libelle,
  valeur,
  onPress,
  dernier,
}: {
  icone: NomIcone;
  libelle: string;
  valeur?: string | null;
  onPress?: () => void;
  dernier?: boolean;
}) {
  const contenu = (
    <>
      <Ionicons name={icone} size={18} color={FORM_COLORS.muted} />
      <Text style={s.ligneLibelle}>{libelle}</Text>
      <Text style={[s.ligneValeur, onPress && { color: FORM_COLORS.info }]} numberOfLines={2}>
        {valeur || '—'}
      </Text>
      {onPress ? <Ionicons name="chevron-forward" size={16} color={FORM_COLORS.muted} /> : null}
    </>
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [s.ligne, dernier && s.ligneDerniere, pressed && { opacity: 0.6 }]}
      >
        {contenu}
      </Pressable>
    );
  }
  return <View style={[s.ligne, dernier && s.ligneDerniere]}>{contenu}</View>;
}

/** Ligne de menu (icône + titre + description + chevron). */
export function LigneMenu({
  icone,
  titre,
  description,
  onPress,
  couleur = FORM_COLORS.text,
  badge,
  testID,
}: {
  icone: NomIcone;
  titre: string;
  description?: string;
  onPress: () => void;
  couleur?: string;
  badge?: string | number | null;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [s.menu, pressed && { backgroundColor: FORM_COLORS.chip }]}
    >
      <View style={s.menuIcone}>
        <Ionicons name={icone} size={19} color={couleur} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.menuTitre, { color: couleur }]}>{titre}</Text>
        {description ? <Text style={s.menuDescription}>{description}</Text> : null}
      </View>
      {badge ? (
        <View style={s.menuBadge}>
          <Text style={s.menuBadgeTexte}>{badge}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={FORM_COLORS.muted} />
    </Pressable>
  );
}

/** Bloc encadré clair, utilisé dans les écrans du kit (fond blanc ou gris). */
export function Encadre({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.encadre, style]}>{children}</View>;
}

const s = StyleSheet.create({
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: FORM_COLORS.divider,
  },
  ligneDerniere: { borderBottomWidth: 0 },
  ligneLibelle: { color: FORM_COLORS.muted, fontSize: 13.5, width: 112 },
  ligneValeur: { flex: 1, color: FORM_COLORS.text, fontWeight: '600', fontSize: 14, textAlign: 'right' },
  menu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    paddingHorizontal: 6,
    borderRadius: FORM_RADIUS.input,
  },
  menuIcone: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: FORM_COLORS.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitre: { fontSize: 14.5, fontWeight: '600' },
  menuDescription: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 2 },
  menuBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: FORM_COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBadgeTexte: { color: '#fff', fontSize: 11.5, fontWeight: '700' },
  encadre: {
    backgroundColor: '#FFFFFF',
    borderRadius: FORM_RADIUS.card,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    padding: 14,
    marginBottom: 14,
  },
});
