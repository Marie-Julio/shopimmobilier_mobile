import { FORM_COLORS } from '@/components/form';
import { useLangue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { COULEURS, OMBRE } from './theme';

type NomIcone = keyof typeof Ionicons.glyphMap;

// ───────────────────────────────────────────────────────────────────────────
// Écran + en-tête (les écrans de l'espace sont hors de la barre d'onglets)
// ───────────────────────────────────────────────────────────────────────────

type EnTeteProps = {
  titre: string;
  sousTitre?: string;
  /** Écran de repli si l'historique est vide (lien direct, rechargement web). */
  retourVers?: Href;
  sansRetour?: boolean;
  droite?: ReactNode;
};

/** En-tête bleu des listes, identique à celui des formulaires (`FormScreen`). */
export function EnTete({ titre, sousTitre, retourVers = '/artisan-espace/dashboard', sansRetour, droite }: EnTeteProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tr } = useLangue();
  const retour = () => {
    if (router.canGoBack()) router.back();
    else router.replace(retourVers);
  };
  return (
    <View style={[s.entete, { paddingTop: insets.top + 10 }]}>
      <StatusBar style="light" />
      <View style={s.enteteCote}>
        {!sansRetour ? (
          <Pressable
            onPress={retour}
            style={({ pressed }) => [s.enteteBouton, pressed && { opacity: 0.6 }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={tr('Retour', 'Back')}
            testID="bouton-retour"
          >
            <Ionicons name="chevron-back" size={17} color={FORM_COLORS.headerText} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={s.enteteTitre} numberOfLines={1}>
          {titre}
        </Text>
        {!!sousTitre && (
          <Text style={s.enteteSousTitre} numberOfLines={1}>
            {sousTitre}
          </Text>
        )}
      </View>
      <View style={[s.enteteCote, { alignItems: 'flex-end' }]}>{droite}</View>
    </View>
  );
}

/** Bouton rond de l'en-tête bleu (ajout, rafraîchissement…). */
export function BoutonEnTete({
  icone,
  onPress,
  libelle,
  chargement,
  testID,
}: {
  icone: NomIcone;
  onPress: () => void;
  libelle: string;
  chargement?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={chargement}
      style={({ pressed }) => [s.enteteAction, pressed && { opacity: 0.75 }]}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      testID={testID}
    >
      {chargement ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name={icone} size={20} color="#fff" />}
    </Pressable>
  );
}

export function EcranEspace({
  children,
  style,
  ...entete
}: Partial<EnTeteProps> & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  if (!entete.titre) {
    return (
      <SafeAreaView style={[s.ecran, style]} edges={['top', 'left', 'right']}>
        {children}
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={[s.ecran, style]} edges={['left', 'right']}>
      <EnTete {...(entete as EnTeteProps)} />
      {children}
    </SafeAreaView>
  );
}

export function Chargement({ texte }: { texte?: string }) {
  return (
    <View style={s.centre}>
      <ActivityIndicator size="large" color={COULEURS.primaire} />
      {!!texte && <Text style={s.chargementTexte}>{texte}</Text>}
    </View>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Blocs
// ───────────────────────────────────────────────────────────────────────────

export function Carte({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.carte, style]}>{children}</View>;
}

export function TitreSection({ titre, icone, droite }: { titre: string; icone?: NomIcone; droite?: ReactNode }) {
  return (
    <View style={s.titreSection}>
      {icone && (
        <View style={s.titreSectionIcone}>
          <Ionicons name={icone} size={16} color={COULEURS.primaire} />
        </View>
      )}
      <Text style={s.titreSectionTexte}>{titre}</Text>
      <View style={{ flex: 1 }} />
      {droite}
    </View>
  );
}

export function EtatVide({
  icone,
  image,
  titre,
  texte,
  action,
}: {
  icone: NomIcone;
  image?: ImageSourcePropType;
  titre: string;
  texte?: string;
  action?: ReactNode;
}) {
  return (
    <View style={s.vide}>
      {image ? (
        <Image source={image} style={{ width: 150, height: 150, borderRadius: 18, marginBottom: 14 }} resizeMode="cover" />
      ) : (
        <View style={s.videIcone}>
          <Ionicons name={icone} size={38} color={COULEURS.primaire} />
        </View>
      )}
      <Text style={s.videTitre}>{titre}</Text>
      {!!texte && <Text style={s.videTexte}>{texte}</Text>}
      {action ? <View style={{ marginTop: 16, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function Badge({
  texte,
  icone,
  couleur = COULEURS.primaire,
  fond,
}: {
  texte: string;
  icone?: NomIcone;
  couleur?: string;
  fond?: string;
}) {
  return (
    <View style={[s.badge, { backgroundColor: fond ?? `${couleur}1A` }]}>
      {icone && <Ionicons name={icone} size={12} color={couleur} />}
      <Text style={[s.badgeTexte, { color: couleur }]}>{texte}</Text>
    </View>
  );
}

export function Etoiles({ note, taille = 14 }: { note: number; taille?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons
          key={i}
          name={note >= i ? 'star' : note >= i - 0.5 ? 'star-half' : 'star-outline'}
          size={taille}
          color={COULEURS.accent}
        />
      ))}
    </View>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Boutons
// ───────────────────────────────────────────────────────────────────────────

type Variante = 'primaire' | 'accent' | 'secondaire' | 'danger' | 'fantome';

export function Bouton({
  titre,
  icone,
  onPress,
  chargement,
  desactive,
  variante = 'primaire',
  petit,
  style,
  testID,
}: {
  titre: string;
  icone?: NomIcone;
  onPress?: () => void;
  chargement?: boolean;
  desactive?: boolean;
  variante?: Variante;
  petit?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const inactif = !!desactive || !!chargement;
  const couleurs: Record<Variante, { fond: string; texte: string; bordure: string }> = {
    primaire: { fond: COULEURS.primaire, texte: '#fff', bordure: COULEURS.primaire },
    accent: { fond: COULEURS.accent, texte: '#fff', bordure: COULEURS.accent },
    secondaire: { fond: '#f8fbfe', texte: COULEURS.primaire, bordure: COULEURS.primaireClair },
    danger: { fond: COULEURS.dangerPale, texte: COULEURS.danger, bordure: '#fecaca' },
    fantome: { fond: 'transparent', texte: COULEURS.primaire, bordure: 'transparent' },
  };
  const c = couleurs[variante];
  return (
    <Pressable
      onPress={onPress}
      disabled={inactif}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactif, busy: !!chargement }}
      testID={testID}
      style={({ pressed }) => [
        s.bouton,
        petit && s.boutonPetit,
        { backgroundColor: c.fond, borderColor: c.bordure },
        (variante === 'primaire' || variante === 'accent') && s.boutonOmbre,
        inactif && { opacity: 0.55 },
        pressed && !inactif && { opacity: 0.8, transform: [{ scale: 0.99 }] },
        style,
      ]}
    >
      {chargement ? (
        <ActivityIndicator color={c.texte} />
      ) : (
        <>
          {icone && <Ionicons name={icone} size={petit ? 16 : 20} color={c.texte} />}
          <Text style={[s.boutonTexte, petit && s.boutonTextePetit, { color: c.texte }]}>{titre}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Bouton flottant d'ajout (FAB). */
export function BoutonFlottant({ onPress, icone = 'add', libelle, testID }: { onPress: () => void; icone?: NomIcone; libelle?: string; testID?: string }) {
  const { tr } = useLangue();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.fab, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={libelle ?? tr('Ajouter', 'Add')}
      testID={testID}
    >
      <Ionicons name={icone} size={26} color="#fff" />
      {!!libelle && <Text style={s.fabTexte}>{libelle}</Text>}
    </Pressable>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Champs de saisie
// ───────────────────────────────────────────────────────────────────────────

export type ChampProps = {
  label: string;
  valeur: string;
  onChange: (v: string) => void;
  icone?: NomIcone;
  placeholder?: string;
  erreur?: string | null;
  aide?: string;
  obligatoire?: boolean;
  motDePasse?: boolean;
  multiligne?: boolean;
  lignes?: number;
  maxLength?: number;
  clavier?: TextInputProps['keyboardType'];
  majuscules?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
  editable?: boolean;
  /** Props de confort clavier fournies par useFormulaireClavier (ref, onSubmitEditing...). */
  propsClavier?: Partial<TextInputProps> & { ref?: any };
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function Champ({
  label,
  valeur,
  onChange,
  icone,
  placeholder,
  erreur,
  aide,
  obligatoire,
  motDePasse,
  multiligne,
  lignes = 4,
  maxLength,
  clavier,
  majuscules,
  autoComplete,
  editable = true,
  propsClavier,
  testID,
  style,
}: ChampProps) {
  const [visible, setVisible] = useState(false);
  const { tr } = useLangue();
  return (
    <View style={[{ marginTop: 14 }, style]}>
      <Text style={s.label}>
        {label}
        {obligatoire ? <Text style={{ color: COULEURS.danger }}> *</Text> : null}
      </Text>
      <View
        style={[
          s.champ,
          multiligne && { alignItems: 'flex-start', paddingVertical: 4 },
          !!erreur && { borderColor: COULEURS.danger, backgroundColor: '#fffafa' },
          !editable && { opacity: 0.6 },
        ]}
      >
        {icone && (
          <View style={[s.champIcone, multiligne && { marginTop: 10 }]}>
            <Ionicons name={icone} size={17} color={COULEURS.primaireClair} />
          </View>
        )}
        <TextInput
          {...propsClavier}
          {...(multiligne ? { multiline: true, numberOfLines: lignes, textAlignVertical: 'top' as const } : null)}
          style={[s.input, multiligne && { minHeight: 22 * lignes, paddingTop: 12 }]}
          value={valeur}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor="#a3adc2"
          secureTextEntry={motDePasse && !visible}
          keyboardType={clavier}
          autoCapitalize={majuscules ?? (motDePasse ? 'none' : 'sentences')}
          autoCorrect={!motDePasse && clavier !== 'email-address'}
          autoComplete={autoComplete}
          maxLength={maxLength}
          editable={editable}
          testID={testID}
          accessibilityLabel={label}
        />
        {motDePasse && (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            hitSlop={10}
            accessibilityLabel={
              visible ? tr('Masquer le mot de passe', 'Hide password') : tr('Afficher le mot de passe', 'Show password')
            }
          >
            <Ionicons name={visible ? 'eye-outline' : 'eye-off-outline'} size={20} color="#9aa5b8" />
          </Pressable>
        )}
      </View>
      {!!erreur && (
        <View style={s.erreurLigne}>
          <Ionicons name="alert-circle" size={14} color={COULEURS.danger} />
          <Text style={s.erreurTexte}>{erreur}</Text>
        </View>
      )}
      {!erreur && !!aide && <Text style={s.aide}>{aide}</Text>}
    </View>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Sélecteurs
// ───────────────────────────────────────────────────────────────────────────

export function Segmente<T extends string>({
  options,
  valeur,
  onChange,
  testIDPrefixe,
}: {
  options: { valeur: T; libelle: string; icone?: NomIcone; couleur?: string }[];
  valeur: T;
  onChange: (v: T) => void;
  testIDPrefixe?: string;
}) {
  return (
    <View style={s.segmente}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        const couleur = o.couleur ?? COULEURS.primaire;
        return (
          <Pressable
            key={o.valeur}
            onPress={() => onChange(o.valeur)}
            style={[s.segment, actif && { backgroundColor: '#fff', ...OMBRE, shadowOpacity: 0.1 }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: actif }}
            testID={testIDPrefixe ? `${testIDPrefixe}-${o.valeur}` : undefined}
          >
            {o.icone && <Ionicons name={o.icone} size={16} color={actif ? couleur : COULEURS.texteDoux} />}
            <Text style={[s.segmentTexte, actif && { color: couleur }]} numberOfLines={1}>
              {o.libelle}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Puce({
  libelle,
  actif,
  onPress,
  icone,
}: {
  libelle: string;
  actif?: boolean;
  onPress?: () => void;
  icone?: NomIcone;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.puce, actif && { backgroundColor: COULEURS.primaire, borderColor: COULEURS.primaire }]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!actif }}
    >
      {icone && <Ionicons name={icone} size={14} color={actif ? '#fff' : COULEURS.primaire} />}
      <Text style={[s.puceTexte, actif && { color: '#fff' }]}>{libelle}</Text>
    </Pressable>
  );
}

/** Bandeau d'information coloré. */
export function Bandeau({
  icone,
  titre,
  texte,
  couleur = COULEURS.primaire,
  fond = COULEURS.primairePale,
  style,
}: {
  icone: NomIcone;
  titre: string;
  texte?: string;
  couleur?: string;
  fond?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.bandeau, { backgroundColor: fond, borderColor: `${couleur}33` }, style]}>
      <Ionicons name={icone} size={22} color={couleur} />
      <View style={{ flex: 1 }}>
        <Text style={[s.bandeauTitre, { color: couleur }]}>{titre}</Text>
        {!!texte && <Text style={s.bandeauTexte}>{texte}</Text>}
      </View>
    </View>
  );
}

export const stylesCommuns = StyleSheet.create({
  contenu: { padding: 16, paddingBottom: 40 },
  ligne: { flexDirection: 'row', gap: 10 },
  colonne: { flex: 1 },
  texteDoux: { color: COULEURS.texteDoux, fontSize: 13.5, lineHeight: 19 },
});

const s = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: COULEURS.fond },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: COULEURS.fond },
  chargementTexte: { marginTop: 12, color: COULEURS.texteDoux },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 16,
    backgroundColor: FORM_COLORS.header,
  },
  enteteCote: { width: 44, alignItems: 'flex-start' },
  enteteBouton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: FORM_COLORS.headerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enteteAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COULEURS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enteteTitre: { fontSize: 17, fontWeight: '600', color: FORM_COLORS.headerText, letterSpacing: 0.2 },
  enteteSousTitre: { fontSize: 12, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  carte: { backgroundColor: COULEURS.carte, borderRadius: 20, padding: 16, marginBottom: 14, ...OMBRE },
  titreSection: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  titreSectionIcone: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COULEURS.primairePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titreSectionTexte: { fontSize: 16, fontWeight: '800', color: COULEURS.texte },
  vide: { alignItems: 'center', padding: 28, marginTop: 20 },
  videIcone: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COULEURS.primairePale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  videTitre: { fontSize: 17, fontWeight: '800', color: COULEURS.texte, textAlign: 'center' },
  videTexte: { fontSize: 14, color: COULEURS.texteDoux, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeTexte: { fontSize: 11.5, fontWeight: '800' },
  bouton: {
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  boutonPetit: { minHeight: 40, borderRadius: 12, paddingHorizontal: 12 },
  boutonOmbre: {
    shadowColor: COULEURS.primaire,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  boutonTexte: { fontWeight: '800', fontSize: 15.5 },
  boutonTextePetit: { fontSize: 13.5, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 26,
    minWidth: 60,
    height: 60,
    borderRadius: 30,
    paddingHorizontal: 18,
    backgroundColor: COULEURS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  fabTexte: { color: '#fff', fontWeight: '800', fontSize: 15 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 7,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  champ: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COULEURS.champ,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COULEURS.bordure,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  champIcone: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COULEURS.primairePale,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 15.5,
    color: COULEURS.texte,
    // Web : pas de contour de focus du navigateur (la bordure du champ suffit).
    ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
  },
  erreurLigne: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  erreurTexte: { color: COULEURS.danger, fontSize: 12.5, flex: 1 },
  aide: { color: COULEURS.texteTresDoux, fontSize: 12, marginTop: 6 },
  segmente: { flexDirection: 'row', backgroundColor: '#e8eef5', borderRadius: 14, padding: 4, gap: 4 },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  segmentTexte: { fontSize: 13.5, fontWeight: '700', color: COULEURS.texteDoux },
  puce: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#cfdbe8',
    backgroundColor: '#fff',
  },
  puceTexte: { fontSize: 13, fontWeight: '700', color: COULEURS.primaire },
  bandeau: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 14 },
  bandeauTitre: { fontWeight: '800', fontSize: 14.5 },
  bandeauTexte: { color: COULEURS.texte, fontSize: 13, marginTop: 3, lineHeight: 18 },
});
