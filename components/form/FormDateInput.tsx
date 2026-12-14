import { useLangue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormButton } from './FormFooter';
import { FORM_COLORS, FORM_INPUT_HEIGHT, FORM_RADIUS } from './theme';

const MOIS = {
  fr: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const JOURS = { fr: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] };

const versIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const depuisIso = (s?: string | null): Date | null => {
  if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
  const [a, m, j] = s.slice(0, 10).split('-').map(Number);
  const d = new Date(a, m - 1, j);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Affichage JJ/MM/AAAA d'une date ISO (AAAA-MM-JJ). */
export const formatDateCourte = (iso?: string | null): string => {
  const d = depuisIso(iso);
  return d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '';
};

export interface FormDateInputProps {
  /** Date au format AAAA-MM-JJ (ou null). */
  value: string | null | undefined;
  onChange: (iso: string | null) => void;
  placeholder?: string;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  error?: boolean | string | string[] | null;
  allowClear?: boolean;
}

/** Champ date (« 04/06/2023 ▾ » de la maquette) avec calendrier, sans dépendance native. */
export function FormDateInput({
  value,
  onChange,
  placeholder,
  minDate,
  maxDate,
  disabled,
  error,
  allowClear = true,
}: FormDateInputProps) {
  const insets = useSafeAreaInsets();
  const { tr, langue } = useLangue();
  const texteVide = placeholder ?? tr('Choisir une date', 'Choose a date');
  const [ouvert, setOuvert] = useState(false);
  const choisie = depuisIso(value);
  const [vue, setVue] = useState<Date>(() => choisie || depuisIso(minDate) || new Date());
  const min = depuisIso(minDate);
  const max = depuisIso(maxDate);
  const enErreur = Boolean(error && (!Array.isArray(error) || error.length));

  const cases = useMemo(() => {
    const premier = new Date(vue.getFullYear(), vue.getMonth(), 1);
    const decalage = (premier.getDay() + 6) % 7; // lundi en premier
    const nbJours = new Date(vue.getFullYear(), vue.getMonth() + 1, 0).getDate();
    const liste: (Date | null)[] = Array.from({ length: decalage }, () => null);
    for (let j = 1; j <= nbJours; j++) liste.push(new Date(vue.getFullYear(), vue.getMonth(), j));
    while (liste.length % 7) liste.push(null);
    return liste;
  }, [vue]);

  const horsLimites = (d: Date) => (min && d < min) || (max && d > max);
  const memeJour = (a: Date | null, b: Date | null) => Boolean(a && b && versIso(a) === versIso(b));

  return (
    <>
      <Pressable
        onPress={() => {
          if (disabled) return;
          setVue(choisie || depuisIso(minDate) || new Date());
          setOuvert(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={value ? formatDateCourte(value) : texteVide}
        style={[styles.trigger, disabled && { backgroundColor: FORM_COLORS.inputDisabled }, enErreur && { borderColor: FORM_COLORS.danger }]}
      >
        <Text style={[styles.triggerText, !value && { color: FORM_COLORS.placeholder }]}>
          {value ? formatDateCourte(value) : texteVide}
        </Text>
        <Ionicons name="chevron-down" size={16} color={FORM_COLORS.muted} />
      </Pressable>

      <Modal visible={ouvert} transparent animationType="fade" onRequestClose={() => setOuvert(false)} statusBarTranslucent>
        <Pressable style={styles.backdrop} onPress={() => setOuvert(false)} accessibilityLabel={tr('Fermer', 'Close')} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.monthRow}>
            <Pressable
              onPress={() => setVue(new Date(vue.getFullYear(), vue.getMonth() - 1, 1))}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={tr('Mois précédent', 'Previous month')}
              style={styles.navButton}
            >
              <Ionicons name="chevron-back" size={18} color={FORM_COLORS.text} />
            </Pressable>
            <Text style={styles.monthTitle}>
              {MOIS[langue][vue.getMonth()]} {vue.getFullYear()}
            </Text>
            <Pressable
              onPress={() => setVue(new Date(vue.getFullYear(), vue.getMonth() + 1, 1))}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={tr('Mois suivant', 'Next month')}
              style={styles.navButton}
            >
              <Ionicons name="chevron-forward" size={18} color={FORM_COLORS.text} />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {JOURS[langue].map((j, i) => (
              <Text key={`h${i}`} style={styles.dayHeader}>{j}</Text>
            ))}
            {cases.map((d, i) => {
              if (!d) return <View key={`v${i}`} style={styles.cell} />;
              const inactif = Boolean(horsLimites(d));
              const actif = memeJour(d, choisie);
              const aujourdhui = memeJour(d, new Date());
              return (
                <Pressable
                  key={versIso(d)}
                  disabled={inactif}
                  onPress={() => {
                    onChange(versIso(d));
                    setOuvert(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={formatDateCourte(versIso(d))}
                  style={styles.cell}
                >
                  <View style={[styles.day, actif && styles.dayActive, !actif && aujourdhui && styles.dayToday]}>
                    <Text style={[styles.dayText, actif && { color: '#fff' }, inactif && { color: '#C9CDD3' }]}>{d.getDate()}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.actions}>
            {allowClear && value ? (
              <FormButton
                title={tr('Effacer', 'Clear')}
                variant="secondary"
                size="small"
                onPress={() => {
                  onChange(null);
                  setOuvert(false);
                }}
                style={{ flex: 1 }}
              />
            ) : null}
            <FormButton title={tr('Fermer', 'Close')} size="small" onPress={() => setOuvert(false)} style={{ flex: 1 }} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: FORM_INPUT_HEIGHT,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    borderRadius: FORM_RADIUS.input,
    backgroundColor: FORM_COLORS.inputBg,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  triggerText: { flex: 1, fontSize: 14.5, color: FORM_COLORS.text },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 18, paddingTop: 16 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  monthTitle: { fontSize: 16, fontWeight: '700', color: FORM_COLORS.text },
  navButton: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: FORM_COLORS.border, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayHeader: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 12, color: FORM_COLORS.muted, paddingVertical: 6, fontWeight: '600' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayActive: { backgroundColor: FORM_COLORS.primary },
  dayToday: { borderWidth: 1, borderColor: FORM_COLORS.primary },
  dayText: { fontSize: 14, color: FORM_COLORS.text },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
