import { useLangue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FORM_COLORS, FORM_INPUT_HEIGHT, FORM_RADIUS } from './theme';

type IconName = keyof typeof Ionicons.glyphMap;

export interface SelectOption<T extends string | number> {
  label: string;
  value: T;
  description?: string;
  icon?: IconName;
}

export interface FormSelectProps<T extends string | number> {
  value: T | null | undefined;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  /** Titre de la feuille de choix (par défaut le placeholder). */
  title?: string;
  disabled?: boolean;
  error?: boolean | string | string[] | null;
  /** Affiche une recherche au-delà de ce nombre d'options. */
  searchThreshold?: number;
  /** Ajoute une option « Aucun » qui renvoie null. */
  allowClear?: boolean;
  onClear?: () => void;
  testID?: string;
}

/** Liste déroulante de la maquette (« Select ▾ ») : ouvre une feuille en bas d'écran. */
export function FormSelect<T extends string | number>({
  value,
  options,
  onChange,
  placeholder: placeholderFourni,
  title,
  disabled,
  error,
  searchThreshold = 8,
  allowClear,
  onClear,
  testID,
}: FormSelectProps<T>) {
  const insets = useSafeAreaInsets();
  const { tr } = useLangue();
  const placeholder = placeholderFourni ?? tr('Sélectionner', 'Select');
  const [ouvert, setOuvert] = useState(false);
  const [recherche, setRecherche] = useState('');
  const choisie = options.find((o) => o.value === value);
  const enErreur = Boolean(error && (!Array.isArray(error) || error.length));

  const filtrees = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.description?.toLowerCase().includes(q));
  }, [options, recherche]);

  const fermer = () => {
    setOuvert(false);
    setRecherche('');
  };

  return (
    <>
      <Pressable
        testID={testID}
        onPress={() => !disabled && setOuvert(true)}
        accessibilityRole="button"
        accessibilityLabel={choisie ? choisie.label : placeholder}
        style={[
          styles.trigger,
          disabled && { backgroundColor: FORM_COLORS.inputDisabled },
          enErreur && { borderColor: FORM_COLORS.danger },
        ]}
      >
        {choisie?.icon ? <Ionicons name={choisie.icon} size={17} color={FORM_COLORS.text} style={{ marginRight: 8 }} /> : null}
        <Text style={[styles.triggerText, !choisie && { color: FORM_COLORS.placeholder }]} numberOfLines={1}>
          {choisie ? choisie.label : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={FORM_COLORS.muted} />
      </Pressable>

      <Modal visible={ouvert} transparent animationType="slide" onRequestClose={fermer} statusBarTranslucent>
        <Pressable style={styles.backdrop} onPress={fermer} accessibilityLabel={tr('Fermer', 'Close')} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title || placeholder}</Text>
            <Pressable onPress={fermer} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('Fermer', 'Close')}>
              <Ionicons name="close" size={22} color={FORM_COLORS.text} />
            </Pressable>
          </View>
          {options.length > searchThreshold ? (
            <View style={styles.search}>
              <Ionicons name="search" size={16} color={FORM_COLORS.muted} />
              <TextInput
                value={recherche}
                onChangeText={setRecherche}
                placeholder={tr('Rechercher', 'Search')}
                placeholderTextColor={FORM_COLORS.placeholder}
                style={styles.searchInput}
                autoCorrect={false}
              />
            </View>
          ) : null}
          <FlatList
            data={filtrees}
            keyExtractor={(o) => String(o.value)}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 420 }}
            ListHeaderComponent={
              allowClear && value !== null && value !== undefined ? (
                <Pressable
                  style={styles.option}
                  onPress={() => {
                    onClear?.();
                    fermer();
                  }}
                >
                  <Text style={[styles.optionText, { color: FORM_COLORS.muted }]}>{tr('Aucun', 'None')}</Text>
                </Pressable>
              ) : null
            }
            ListEmptyComponent={<Text style={styles.empty}>{tr('Aucun résultat', 'No results')}</Text>}
            renderItem={({ item }) => {
              const actif = item.value === value;
              return (
                <Pressable
                  style={({ pressed }) => [styles.option, pressed && { backgroundColor: FORM_COLORS.chip }]}
                  onPress={() => {
                    onChange(item.value);
                    fermer();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: actif }}
                >
                  {item.icon ? <Ionicons name={item.icon} size={18} color={FORM_COLORS.text} style={{ marginRight: 10 }} /> : null}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.optionText, actif && { fontWeight: '700' }]}>{item.label}</Text>
                    {item.description ? <Text style={styles.optionDescription}>{item.description}</Text> : null}
                  </View>
                  {actif ? <Ionicons name="checkmark" size={20} color={FORM_COLORS.text} /> : null}
                </Pressable>
              );
            }}
          />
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
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D5D8DD', marginBottom: 10 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: FORM_COLORS.text },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: FORM_COLORS.chip,
    borderRadius: FORM_RADIUS.input,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchInput: { flex: 1, height: 42, marginLeft: 8, fontSize: 14, color: FORM_COLORS.text },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: FORM_COLORS.divider,
  },
  optionText: { fontSize: 15, color: FORM_COLORS.text },
  optionDescription: { fontSize: 12, color: FORM_COLORS.muted, marginTop: 2 },
  empty: { textAlign: 'center', color: FORM_COLORS.muted, paddingVertical: 24 },
});
