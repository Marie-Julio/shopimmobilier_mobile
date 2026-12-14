import { FORM_COLORS } from '@/components/form';
import { useLangue } from '@/i18n';
import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COULEURS_COMPTE } from './outils';

type Props = {
  valeur: string;
  onChange: (code: string) => void;
  /** Appelé dès que tous les chiffres sont saisis (saisie ou collage). */
  onComplet?: (code: string) => void;
  longueur?: number;
  desactive?: boolean;
  erreur?: boolean;
};

/**
 * Saisie d'un code à 6 chiffres. Un seul champ transparent reçoit la saisie :
 * le collage et le remplissage automatique (SMS / e-mail) fonctionnent.
 */
export default function CodeOtp({ valeur, onChange, onComplet, longueur = 6, desactive, erreur }: Props) {
  const { tr } = useLangue();
  const ref = useRef<TextInput>(null);
  const [focus, setFocus] = useState(false);

  const changer = (texte: string) => {
    const code = texte.replace(/\D/g, '').slice(0, longueur);
    onChange(code);
    if (code.length === longueur) onComplet?.(code);
  };

  return (
    <Pressable onPress={() => ref.current?.focus()} style={s.conteneur} accessibilityLabel={tr('Code de vérification', 'Verification code')}>
      <View style={[s.cases, { pointerEvents: 'none' }]}>
        {Array.from({ length: longueur }).map((_, i) => {
          const chiffre = valeur[i] ?? '';
          const courante = focus && (i === valeur.length || (valeur.length === longueur && i === longueur - 1));
          return (
            <View key={i} style={[s.case, !!chiffre && s.caseRemplie, courante && s.caseCourante, erreur && s.caseErreur]}>
              <Text style={s.chiffre}>{chiffre}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        value={valeur}
        onChangeText={changer}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
        maxLength={longueur}
        autoFocus
        editable={!desactive}
        caretHidden
        style={s.saisie}
        testID="compte-code-otp"
        accessibilityLabel={tr(`Code à ${longueur} chiffres`, `${longueur}-digit code`)}
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  conteneur: { position: 'relative', marginVertical: 8 },
  cases: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  case: {
    flex: 1,
    maxWidth: 52,
    height: 58,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: FORM_COLORS.border,
    backgroundColor: FORM_COLORS.inputDisabled,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caseRemplie: { borderColor: COULEURS_COMPTE.primaire, backgroundColor: '#fff' },
  caseCourante: { borderColor: COULEURS_COMPTE.accent, backgroundColor: '#fff' },
  caseErreur: { borderColor: FORM_COLORS.danger },
  chiffre: { fontSize: 24, fontWeight: '700', color: FORM_COLORS.text },
  saisie: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.011,
    color: 'transparent',
    fontSize: 1,
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
});
