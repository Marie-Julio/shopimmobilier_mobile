import { useLangue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import React, { type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { FORM_COLORS, FORM_FOOTER_BUTTON_HEIGHT, FORM_RADIUS } from './theme';

type IconName = keyof typeof Ionicons.glyphMap;

export interface FormButtonProps {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'accent';
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  iconRight?: IconName;
  /** 'large' (bas d'écran, par défaut) ou 'small' (dans le contenu). */
  size?: 'large' | 'small';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/** Bouton pilule (bleu du site plein par défaut). */
export function FormButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  iconRight,
  size = 'large',
  style,
  accessibilityLabel,
  testID,
}: FormButtonProps) {
  const inactif = disabled || loading;
  const couleurs = {
    primary: { bg: FORM_COLORS.primary, text: FORM_COLORS.primaryText, border: FORM_COLORS.primary },
    accent: { bg: FORM_COLORS.accent, text: '#FFFFFF', border: FORM_COLORS.accent },
    secondary: { bg: '#FFFFFF', text: FORM_COLORS.text, border: FORM_COLORS.secondaryBorder },
    danger: { bg: FORM_COLORS.dangerBg, text: FORM_COLORS.danger, border: '#FECDCA' },
    ghost: { bg: 'transparent', text: FORM_COLORS.text, border: 'transparent' },
  }[variant];
  const hauteur = size === 'large' ? FORM_FOOTER_BUTTON_HEIGHT : 40;

  return (
    <Pressable
      testID={testID}
      onPress={inactif ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: inactif, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          height: hauteur,
          backgroundColor: couleurs.bg,
          borderColor: couleurs.border,
          paddingHorizontal: size === 'large' ? 20 : 14,
          opacity: inactif ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={couleurs.text} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'large' ? 18 : 16} color={couleurs.text} style={{ marginRight: 8 }} /> : null}
          <Text style={[styles.buttonText, { color: couleurs.text, fontSize: size === 'large' ? 15 : 13 }]} numberOfLines={1}>
            {title}
          </Text>
          {iconRight ? <Ionicons name={iconRight} size={size === 'large' ? 18 : 16} color={couleurs.text} style={{ marginLeft: 8 }} /> : null}
        </>
      )}
    </Pressable>
  );
}

/** Conteneur des actions de bas d'écran (une ou plusieurs lignes). */
export function FormFooter({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <View>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <View style={styles.row}>{children}</View>
    </View>
  );
}

export interface FormNavigationProps {
  onPrev?: () => void;
  onNext: () => void;
  prevLabel?: string;
  nextLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  note?: string;
}

/** « Précédent » / « Suivant » (ou « Enregistrer » à la dernière étape). */
export function FormNavigation({
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  loading,
  disabled,
  note,
}: FormNavigationProps) {
  const { tr } = useLangue();
  return (
    <FormFooter note={note}>
      {onPrev ? (
        <FormButton title={prevLabel ?? tr('Précédent', 'Previous')} variant="secondary" icon="chevron-back" onPress={onPrev} disabled={loading} style={{ flex: 1 }} />
      ) : null}
      <FormButton
        title={nextLabel ?? tr('Suivant', 'Next')}
        onPress={onNext}
        loading={loading}
        disabled={disabled}
        style={{ flex: onPrev ? 1.4 : 1 }}
      />
    </FormFooter>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: FORM_RADIUS.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontWeight: '600', letterSpacing: 0.2 },
  row: { flexDirection: 'row', gap: 10 },
  note: { color: FORM_COLORS.muted, fontSize: 12, textAlign: 'center', marginBottom: 10 },
});
