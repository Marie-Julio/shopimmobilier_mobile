import { FORM_COLORS, FORM_RADIUS } from '@/components/form';
import { useLangue } from '@/i18n';
import type { Metier } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { iconeMetier } from './icones';
import { COULEURS } from './theme';

export const MAX_METIERS = 5;

type Props = {
  metiers: Metier[];
  /** Identifiants choisis, dans l'ordre : le premier est le métier principal. */
  selection: number[];
  onChange: (ids: number[]) => void;
  onLimite?: () => void;
  erreur?: string | null;
};

/**
 * Choix de 1 à 5 métiers sous forme de grosses tuiles. Le premier métier
 * choisi est le métier principal ; il peut être changé ensuite.
 */
export default function MetiersSelecteur({ metiers, selection, onChange, onLimite, erreur }: Props) {
  const { tr, champ } = useLangue();
  const basculer = (id: number) => {
    if (selection.includes(id)) {
      onChange(selection.filter((x) => x !== id));
      return;
    }
    if (selection.length >= MAX_METIERS) {
      onLimite?.();
      return;
    }
    onChange([...selection, id]);
  };

  const definirPrincipal = (id: number) => onChange([id, ...selection.filter((x) => x !== id)]);

  const choisis = selection
    .map((id) => metiers.find((m) => m.id_metier === id))
    .filter((m): m is Metier => !!m);

  return (
    <View>
      <View style={s.compteur}>
        <Ionicons name="construct-outline" size={16} color={FORM_COLORS.text} />
        <Text style={s.compteurTexte}>
          {tr(
            `${selection.length} / ${MAX_METIERS} métier${selection.length > 1 ? 's' : ''} choisi${selection.length > 1 ? 's' : ''}`,
            `${selection.length} / ${MAX_METIERS} trade${selection.length > 1 ? 's' : ''} selected`
          )}
        </Text>
      </View>

      <View style={s.grille}>
        {metiers.map((m) => {
          const rang = selection.indexOf(m.id_metier);
          const actif = rang >= 0;
          const principal = rang === 0;
          return (
            <Pressable
              key={m.id_metier}
              onPress={() => basculer(m.id_metier)}
              style={({ pressed }) => [s.tuile, actif && s.tuileActive, pressed && { opacity: 0.8 }]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: actif }}
              accessibilityLabel={champ(m, 'nom')}
              testID={`metier-${m.slug}`}
            >
              <View style={[s.tuileIcone, actif && { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                <Ionicons name={iconeMetier(m)} size={20} color={actif ? '#fff' : FORM_COLORS.text} />
              </View>
              <Text style={[s.tuileTexte, actif && { color: '#fff' }]} numberOfLines={2}>
                {champ(m, 'nom')}
              </Text>
              {actif && (
                <View style={[s.pastille, principal && { backgroundColor: COULEURS.accent }]}>
                  {principal ? (
                    <Ionicons name="star" size={11} color="#fff" />
                  ) : (
                    <Text style={s.pastilleTexte}>{rang + 1}</Text>
                  )}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {!!erreur && (
        <View style={s.erreur}>
          <Ionicons name="alert-circle" size={14} color={COULEURS.danger} />
          <Text style={s.erreurTexte}>{erreur}</Text>
        </View>
      )}

      {choisis.length > 0 && (
        <View style={s.principalBloc}>
          <Text style={s.principalTitre}>{tr('Métier principal', 'Main trade')}</Text>
          <Text style={s.principalAide}>
            {tr(
              "Il s'affiche en premier sur votre profil. Touchez un métier pour le choisir.",
              'It is shown first on your profile. Tap a trade to select it.'
            )}
          </Text>
          {choisis.map((m, i) => (
            <Pressable
              key={m.id_metier}
              onPress={() => definirPrincipal(m.id_metier)}
              style={[s.radio, i === 0 && s.radioActif]}
              accessibilityRole="radio"
              accessibilityState={{ checked: i === 0 }}
              testID={`principal-${m.slug}`}
            >
              <Ionicons
                name={i === 0 ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={i === 0 ? COULEURS.accent : COULEURS.texteTresDoux}
              />
              <Ionicons name={iconeMetier(m)} size={18} color={FORM_COLORS.text} />
              <Text style={s.radioTexte}>{champ(m, 'nom')}</Text>
              {i === 0 && (
                <View style={s.radioBadge}>
                  <Ionicons name="star" size={11} color="#fff" />
                  <Text style={s.radioBadgeTexte}>{tr('Principal', 'Main')}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  compteur: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  compteurTexte: { fontWeight: '600', color: FORM_COLORS.text, fontSize: 13.5 },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tuile: {
    width: '48%',
    flexGrow: 1,
    minHeight: 64,
    borderRadius: FORM_RADIUS.card,
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tuileActive: { backgroundColor: FORM_COLORS.primary, borderColor: FORM_COLORS.primary },
  tuileIcone: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: FORM_COLORS.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tuileTexte: { flex: 1, fontSize: 13.5, fontWeight: '600', color: FORM_COLORS.text },
  pastille: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: FORM_COLORS.info,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  pastilleTexte: { color: '#fff', fontSize: 11, fontWeight: '800' },
  erreur: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  erreurTexte: { color: COULEURS.danger, fontSize: 12.5, flex: 1 },
  principalBloc: { marginTop: 18, backgroundColor: FORM_COLORS.screen, borderRadius: FORM_RADIUS.card, padding: 14 },
  principalTitre: { fontWeight: '800', fontSize: 15, color: COULEURS.texte },
  principalAide: { color: COULEURS.texteDoux, fontSize: 12.5, marginTop: 3, marginBottom: 8 },
  radio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 12,
    borderRadius: FORM_RADIUS.input,
    marginTop: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: FORM_COLORS.border,
  },
  radioActif: { borderColor: COULEURS.accent, backgroundColor: COULEURS.accentPale },
  radioTexte: { flex: 1, fontWeight: '700', color: COULEURS.texte, fontSize: 14 },
  radioBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COULEURS.accent,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  radioBadgeTexte: { color: '#fff', fontSize: 11, fontWeight: '800' },
});
