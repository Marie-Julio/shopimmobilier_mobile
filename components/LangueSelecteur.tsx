import { LANGUES, useLangue } from '@/i18n';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

const BLEU = '#065483';

/**
 * Sélecteur « FR | EN ».
 * - variante « clair » : sur fond sombre / photo / bleu (texte blanc).
 * - variante « sombre » : sur fond clair (texte bleu).
 */
export default function LangueSelecteur({
  variante = 'clair',
  style,
}: {
  variante?: 'clair' | 'sombre';
  style?: StyleProp<ViewStyle>;
}) {
  const { langue, setLangue, tr } = useLangue();
  const clair = variante === 'clair';

  return (
    <View
      style={[styles.conteneur, clair ? styles.conteneurClair : styles.conteneurSombre, style]}
      accessibilityRole="radiogroup"
      accessibilityLabel={tr('Langue', 'Language')}
    >
      {LANGUES.map((l) => {
        const actif = l.code === langue;
        return (
          <Pressable
            key={l.code}
            onPress={() => setLangue(l.code)}
            hitSlop={6}
            accessibilityRole="radio"
            accessibilityState={{ checked: actif }}
            accessibilityLabel={l.libelle}
            testID={`langue-${l.code}`}
            style={[styles.option, actif && (clair ? styles.optionActiveClair : styles.optionActiveSombre)]}
          >
            <Text
              style={[
                styles.texte,
                { color: clair ? (actif ? BLEU : 'rgba(255,255,255,0.85)') : actif ? '#fff' : BLEU },
              ]}
            >
              {l.court}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { flexDirection: 'row', alignItems: 'center', borderRadius: 999, padding: 3, gap: 2 },
  conteneurClair: { backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  conteneurSombre: { backgroundColor: '#e6f0fa', borderWidth: 1, borderColor: '#cfe1f1' },
  option: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, minWidth: 34, alignItems: 'center' },
  optionActiveClair: { backgroundColor: '#fff' },
  optionActiveSombre: { backgroundColor: BLEU },
  texte: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
});
