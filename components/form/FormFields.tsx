import { useLangue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { FORM_COLORS, FORM_INPUT_HEIGHT, FORM_RADIUS, FORM_SPACING } from './theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** Groupe de champs ; `divider` trace le séparateur fin de la maquette. */
export function FormSection({
  title,
  description,
  right,
  divider = true,
  children,
  style,
}: {
  title?: string;
  description?: string;
  right?: ReactNode;
  divider?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, divider && styles.sectionDivider, style]}>
      {title || right ? (
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
            {description ? <Text style={styles.sectionDescription}>{description}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Petit bouton gris arrondi (ex. « Select Template ▾ » de la maquette). */
export function FormPillButton({ label, icon, onPress }: { label: string; icon?: IconName; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}>
      {icon ? <Ionicons name={icon} size={14} color={FORM_COLORS.text} style={{ marginRight: 4 }} /> : null}
      <Text style={styles.pillText}>{label}</Text>
    </Pressable>
  );
}

/** Lien d'action (ex. « + Add New Item »). */
export function FormLink({ label, icon = 'add', onPress, color = FORM_COLORS.text }: { label: string; icon?: IconName; onPress?: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[styles.linkText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export interface FormFieldProps {
  label?: string;
  required?: boolean;
  error?: string | string[] | null;
  hint?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Libellé + champ + message d'erreur / aide. */
export function FormField({ label, required, error, hint, children, style }: FormFieldProps) {
  const message = Array.isArray(error) ? error[0] : error;
  return (
    <View style={[styles.field, style]}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={{ color: FORM_COLORS.danger }}> *</Text> : null}
        </Text>
      ) : null}
      {children}
      {message ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">{message}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export interface FormInputProps extends TextInputProps {
  error?: boolean | string | string[] | null;
  leftIcon?: IconName;
  rightIcon?: IconName;
  onRightIconPress?: () => void;
  /** Libellé d'accessibilité de l'icône de droite (par défaut : afficher / masquer pour l'œil). */
  rightIconAccessibilityLabel?: string;
  /** Segment à droite séparé par un trait (ex. devise « GNF »). */
  suffix?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

/** Champ texte de la maquette (bord fin, coins arrondis, fond gris si désactivé). */
export const FormInput = forwardRef<TextInput, FormInputProps>(function FormInput(
  { error, leftIcon, rightIcon, onRightIconPress, rightIconAccessibilityLabel, suffix, containerStyle, editable = true, multiline, style, onFocus, onBlur, ...props },
  ref
) {
  const { tr } = useLangue();
  const [focus, setFocus] = useState(false);
  const enErreur = Boolean(error && (!Array.isArray(error) || error.length));
  const libelleIconeDroite =
    rightIconAccessibilityLabel ??
    (rightIcon && rightIcon.startsWith('eye') ? tr('Afficher ou masquer le mot de passe', 'Show or hide password') : undefined);

  return (
    <View
      style={[
        styles.inputBox,
        multiline && styles.inputBoxMultiline,
        !editable && { backgroundColor: FORM_COLORS.inputDisabled },
        focus && { borderColor: FORM_COLORS.borderFocus },
        enErreur && { borderColor: FORM_COLORS.danger },
        containerStyle,
      ]}
    >
      {leftIcon ? <Ionicons name={leftIcon} size={18} color={FORM_COLORS.muted} style={{ marginLeft: 12 }} /> : null}
      <TextInput
        ref={ref}
        editable={editable}
        multiline={multiline}
        placeholderTextColor={FORM_COLORS.placeholder}
        textAlignVertical={multiline ? 'top' : 'center'}
        onFocus={(e) => {
          setFocus(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          onBlur?.(e);
        }}
        style={[styles.input, multiline && styles.inputMultiline, !editable && { color: FORM_COLORS.muted }, style]}
        {...props}
      />
      {rightIcon ? (
        <Pressable onPress={onRightIconPress} hitSlop={8} style={{ paddingHorizontal: 12 }} accessibilityRole="button" accessibilityLabel={libelleIconeDroite}>
          <Ionicons name={rightIcon} size={18} color={FORM_COLORS.muted} />
        </Pressable>
      ) : null}
      {suffix ? (
        <View style={styles.suffix}>
          <Text style={styles.suffixText}>{suffix}</Text>
        </View>
      ) : null}
    </View>
  );
});

/** Deux champs côte à côte (ex. « Invoice Date » / « Due »). */
export function FormRow({ children, gap = 12 }: { children: ReactNode; gap?: number }) {
  return <View style={[styles.row, { gap }]}>{children}</View>;
}

/** Ligne interrupteur avec description. */
export function FormSwitch({
  label,
  description,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.switchRow}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={styles.switchLabel}>{label}</Text>
        {description ? <Text style={styles.hint}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: '#D5D8DD', true: FORM_COLORS.primary }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

export interface OptionChoix<T extends string | number> {
  label: string;
  value: T;
  icon?: IconName;
}

/** Choix exclusif compact (ex. disponibilité, période). */
export function FormSegmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: OptionChoix<T>[];
  value: T | null | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const actif = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: actif }}
            style={[styles.segment, actif && styles.segmentActive]}
          >
            {o.icon ? <Ionicons name={o.icon} size={14} color={actif ? '#fff' : FORM_COLORS.text} style={{ marginRight: 4 }} /> : null}
            <Text style={[styles.segmentText, actif && { color: '#fff' }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Sélection multiple en puces (ex. métiers). `badge` marque une puce (ex. « Principal »). */
export function FormChips<T extends string | number>({
  options,
  values,
  onToggle,
  badgeFor,
  badgeLabel,
}: {
  options: OptionChoix<T>[];
  values: T[];
  onToggle: (v: T) => void;
  badgeFor?: T | null;
  badgeLabel?: string;
}) {
  const { tr } = useLangue();
  const libelleBadge = badgeLabel ?? tr('Principal', 'Main');
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const actif = values.includes(o.value);
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onToggle(o.value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: actif }}
            style={[styles.chip, actif && styles.chipActive]}
          >
            {o.icon ? <Ionicons name={o.icon} size={14} color={actif ? '#fff' : FORM_COLORS.text} style={{ marginRight: 5 }} /> : null}
            <Text style={[styles.chipText, actif && { color: '#fff' }]}>{o.label}</Text>
            {badgeFor !== undefined && badgeFor === o.value ? (
              <View style={styles.chipBadge}>
                <Text style={styles.chipBadgeText}>{libelleBadge}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Indicateur d'étapes, à placer dans `headerExtra` de FormScreen. */
export function FormStepper({ steps, current }: { steps: string[]; current: number }) {
  const { tr } = useLangue();
  return (
    <View>
      <View style={styles.stepperBars}>
        {steps.map((_, i) => (
          <View key={i} style={[styles.stepperBar, i <= current && { backgroundColor: FORM_COLORS.accent }]} />
        ))}
      </View>
      <Text style={styles.stepperText}>
        {tr('Étape', 'Step')} {current + 1}/{steps.length} · {steps[current]}
      </Text>
    </View>
  );
}

/** Encadré d'information / d'alerte dans le contenu. */
export function FormAlert({
  type = 'info',
  title,
  message,
  action,
}: {
  type?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  const c = {
    info: { bg: FORM_COLORS.infoBg, fg: FORM_COLORS.info, icon: 'information-circle' as IconName },
    success: { bg: FORM_COLORS.successBg, fg: FORM_COLORS.success, icon: 'checkmark-circle' as IconName },
    warning: { bg: FORM_COLORS.warningBg, fg: FORM_COLORS.warning, icon: 'alert-circle' as IconName },
    danger: { bg: FORM_COLORS.dangerBg, fg: FORM_COLORS.danger, icon: 'close-circle' as IconName },
  }[type];
  return (
    <View style={[styles.alert, { backgroundColor: c.bg }]} accessibilityRole="alert">
      <Ionicons name={c.icon} size={20} color={c.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        {title ? <Text style={[styles.alertTitle, { color: c.fg }]}>{title}</Text> : null}
        <Text style={styles.alertText}>{message}</Text>
        {action ? <View style={{ marginTop: 10 }}>{action}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingVertical: 4, marginBottom: 6 },
  sectionDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: FORM_COLORS.divider, paddingBottom: 10, marginBottom: 18 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: FORM_COLORS.text },
  sectionDescription: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 3, lineHeight: 17 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORM_COLORS.chip,
    borderRadius: FORM_RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillText: { fontSize: 12, fontWeight: '500', color: FORM_COLORS.text },
  link: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 6 },
  linkText: { fontSize: 13.5, fontWeight: '500' },
  field: { marginBottom: FORM_SPACING.field },
  label: { fontSize: 12.5, color: FORM_COLORS.label, marginBottom: 7, fontWeight: '500' },
  error: { fontSize: 12, color: FORM_COLORS.danger, marginTop: 5 },
  hint: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 5, lineHeight: 16 },
  inputBox: {
    minHeight: FORM_INPUT_HEIGHT,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    borderRadius: FORM_RADIUS.input,
    backgroundColor: FORM_COLORS.inputBg,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  inputBoxMultiline: { alignItems: 'flex-start', minHeight: 110 },
  input: { flex: 1, paddingHorizontal: 12, fontSize: 14.5, color: FORM_COLORS.text, minHeight: FORM_INPUT_HEIGHT - 2 },
  inputMultiline: { paddingTop: 12, paddingBottom: 12, minHeight: 108 },
  suffix: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderLeftWidth: 1,
    borderLeftColor: FORM_COLORS.border,
    backgroundColor: FORM_COLORS.inputBg,
  },
  suffixText: { fontSize: 13.5, fontWeight: '600', color: FORM_COLORS.text },
  row: { flexDirection: 'row' },
  switchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, marginBottom: 6 },
  switchLabel: { fontSize: 14.5, color: FORM_COLORS.text, fontWeight: '500' },
  segmented: { flexDirection: 'row', backgroundColor: FORM_COLORS.chip, borderRadius: FORM_RADIUS.input, padding: 4, gap: 4 },
  segment: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 8 },
  segmentActive: { backgroundColor: FORM_COLORS.primary },
  segmentText: { fontSize: 13, fontWeight: '600', color: FORM_COLORS.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: FORM_RADIUS.pill,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: FORM_COLORS.primary, borderColor: FORM_COLORS.primary },
  chipText: { fontSize: 13, color: FORM_COLORS.text, fontWeight: '500' },
  chipBadge: { marginLeft: 6, backgroundColor: FORM_COLORS.accent, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  chipBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  stepperBars: { flexDirection: 'row', gap: 6 },
  stepperBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)' },
  stepperText: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 8 },
  alert: { flexDirection: 'row', borderRadius: FORM_RADIUS.card, padding: 14, marginBottom: 16 },
  alertTitle: { fontSize: 14, fontWeight: '700', marginBottom: 3 },
  alertText: { fontSize: 13, color: FORM_COLORS.text, lineHeight: 18 },
});
