import { langueCourante, useLangue, type Langue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { C } from './utils';

interface Props {
  note: number;
  taille?: number;
  couleur?: string;
  couleurVide?: string;
  /** Rend les étoiles cliquables (sélecteur de note de 1 à 5). */
  onChange?: (note: number) => void;
  style?: StyleProp<ViewStyle>;
}

const LIBELLES: Record<Langue, string[]> = {
  fr: ['Très mauvais', 'Mauvais', 'Moyen', 'Bien', 'Excellent'],
  en: ['Very poor', 'Poor', 'Average', 'Good', 'Excellent'],
};

/** Libellé d'une note (1 à 5), dans `langue` (langue active par défaut). */
export function libelleNote(note: number, langue: Langue = langueCourante()): string {
  return (LIBELLES[langue] ?? LIBELLES.fr)[Math.min(5, Math.max(1, Math.round(note))) - 1] ?? '';
}

export default function StarRating({
  note,
  taille = 14,
  couleur = C.accent,
  couleurVide = '#cbd5e1',
  onChange,
  style,
}: Props) {
  const { tr, langue } = useLangue();
  const valeur = Math.max(0, Math.min(5, Number(note) || 0));

  return (
    <View
      style={[styles.ligne, { gap: onChange ? taille * 0.25 : 1 }, style]}
      accessibilityRole={onChange ? 'adjustable' : 'image'}
      accessibilityLabel={tr(`Note : ${valeur.toFixed(1)} sur 5`, `Rating: ${valeur.toFixed(1)} out of 5`)}
    >
      {[1, 2, 3, 4, 5].map((i) => {
        const nom = valeur >= i ? 'star' : valeur >= i - 0.5 ? 'star-half' : 'star-outline';
        const etoile = <Ionicons name={nom} size={taille} color={valeur >= i - 0.5 ? couleur : couleurVide} />;
        if (!onChange) return <View key={i}>{etoile}</View>;
        return (
          <TouchableOpacity
            key={i}
            onPress={() => onChange(i)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={tr(
              `${i} étoile${i > 1 ? 's' : ''} — ${libelleNote(i, langue)}`,
              `${i} star${i > 1 ? 's' : ''} — ${libelleNote(i, langue)}`
            )}
            testID={`etoile-${i}`}
          >
            {etoile}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center' },
});
