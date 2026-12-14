import { useLangue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type KeyboardEvent,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type RefreshControlProps,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormHero, useFormHeroScroll } from './FormHero';
import { FORM_COLORS, FORM_SPACING } from './theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** Distance entre le bas de l'écran et le haut du clavier (0 s'il est fermé). */
export function useDecalageClavier(): number {
  const [decalage, setDecalage] = useState(0);

  useEffect(() => {
    const evtOuverture = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const evtFermeture = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const ouvert = Keyboard.addListener(evtOuverture, (e: KeyboardEvent) => {
      const hauteurEcran = Dimensions.get(Platform.OS === 'android' ? 'screen' : 'window').height;
      const { screenY, height } = e.endCoordinates;
      setDecalage(screenY > 0 ? Math.max(0, hauteurEcran - screenY) : height);
    });
    const ferme = Keyboard.addListener(evtFermeture, () => setDecalage(0));

    return () => {
      ouvert.remove();
      ferme.remove();
    };
  }, []);

  return decalage;
}

export interface FormHeaderButtonProps {
  icon: IconName;
  onPress?: () => void;
  accessibilityLabel: string;
  badge?: number;
  style?: StyleProp<ViewStyle>;
}

export function FormHeaderButton({ icon, onPress, accessibilityLabel, badge, style }: FormHeaderButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={10}
      style={({ pressed }) => [styles.headerButton, style, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name={icon} size={17} color={FORM_COLORS.headerText} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export interface FormScreenProps {
  title: string;
  subtitle?: string;
  /** 'close' (✕, par défaut), 'back' (‹) ou 'none'. */
  leftIcon?: 'close' | 'back' | 'none';
  onLeftPress?: () => void;
  /** Destination si l'historique de navigation est vide. */
  fallbackHref?: Href;
  rightIcon?: IconName;
  onRightPress?: () => void;
  rightAccessibilityLabel?: string;
  rightBadge?: number;
  /** Contenu ajouté sous le titre, dans la zone sombre (ex. FormStepper, filtres). */
  headerExtra?: ReactNode;
  /**
   * 'bar' (par défaut) : barre sombre fixe, titre centré.
   * 'hero' : grand en-tête photo + dégradé bleu (style de la page Contactez-nous),
   * qui défile avec le contenu.
   */
  headerVariant?: 'bar' | 'hero';
  /** Photo de l'en-tête 'hero' (par défaut : celle de la page Contactez-nous). */
  heroImage?: ImageSourcePropType;
  /** Actions fixées en bas de l'écran (FormFooter / FormButton / FormNavigation). */
  footer?: ReactNode;
  children: ReactNode;
  /** false : pas de ScrollView (listes FlatList gérées par l'écran). */
  scroll?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
  /** Props supplémentaires du ScrollView (ex. `clavier.propsScrollView` de useFormulaireClavier). */
  scrollViewProps?: ScrollViewProps & { ref?: any };
  contentStyle?: StyleProp<ViewStyle>;
  /** Fond du contenu : blanc (formulaire), gris clair (liste de cartes) ou bleu clair (espaces Artisan / DjamaBizz). */
  variant?: 'form' | 'list' | 'espace';
  loading?: boolean;
}

/**
 * Écran de formulaire : en-tête sombre (✕ / titre / action), contenu
 * défilant, actions fixées en bas qui remontent au-dessus du clavier.
 */
export function FormScreen({
  title,
  subtitle,
  leftIcon = 'close',
  onLeftPress,
  fallbackHref = '/' as Href,
  rightIcon,
  onRightPress,
  rightAccessibilityLabel,
  rightBadge,
  headerExtra,
  headerVariant = 'bar',
  heroImage,
  footer,
  children,
  scroll = true,
  refreshControl,
  scrollViewProps,
  contentStyle,
  variant = 'form',
  loading = false,
}: FormScreenProps) {
  const insets = useSafeAreaInsets();
  const { tr } = useLangue();
  const decalageClavier = useDecalageClavier();
  const [hauteurFooter, setHauteurFooter] = useState(0);
  // Barre d'état claire uniquement pendant que l'écran est affiché (onglets gardés montés).
  const actif = useIsFocused();
  const hero = headerVariant === 'hero';
  const heroScroll = useFormHeroScroll();

  const retour = () => {
    if (onLeftPress) return onLeftPress();
    if (router.canGoBack()) router.back();
    else router.replace(fallbackHref);
  };

  const fond = variant === 'list' ? FORM_COLORS.screen : variant === 'espace' ? FORM_COLORS.espace : FORM_COLORS.background;
  const espaceBas = (footer ? hauteurFooter : insets.bottom) + 24;

  const contenu = loading ? (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={FORM_COLORS.primary} />
    </View>
  ) : (
    children
  );

  const boutonGauche =
    leftIcon !== 'none' ? (
      <FormHeaderButton
        icon={leftIcon === 'back' ? 'chevron-back' : 'close'}
        onPress={retour}
        accessibilityLabel={leftIcon === 'back' ? tr('Retour', 'Back') : tr('Fermer', 'Close')}
        style={hero && styles.heroButton}
      />
    ) : null;

  const boutonDroit = rightIcon ? (
    <FormHeaderButton
      icon={rightIcon}
      onPress={onRightPress}
      accessibilityLabel={rightAccessibilityLabel || title}
      badge={rightBadge}
      style={hero && styles.heroButton}
    />
  ) : null;

  const enTeteHero = hero ? (
    <FormHero
      title={title}
      subtitle={subtitle}
      left={boutonGauche}
      right={boutonDroit}
      image={heroImage}
      onLayout={scroll ? heroScroll.onHeroLayout : undefined}
    >
      {headerExtra}
    </FormHero>
  ) : null;

  const surDefilement = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    heroScroll.onScroll(e);
    scrollViewProps?.onScroll?.(e);
  };

  return (
    <View style={[styles.root, { backgroundColor: fond }]}>
      {actif && <StatusBar style="light" />}
      {hero ? (
        scroll ? null : enTeteHero
      ) : (
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <View style={styles.headerRow}>
            <View style={styles.headerSide}>{boutonGauche}</View>
            <View style={styles.headerTitles}>
              <Text style={styles.title} numberOfLines={1}>{title}</Text>
              {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
            </View>
            <View style={[styles.headerSide, styles.headerSideRight]}>{boutonDroit}</View>
          </View>
          {headerExtra ? <View style={styles.headerExtra}>{headerExtra}</View> : null}
        </View>
      )}

      {scroll && hero ? (
        // L'en-tête photo défile avec le contenu : plus de place pour les champs, clavier ouvert.
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          scrollEventThrottle={16}
          {...scrollViewProps}
          onScroll={surDefilement}
          style={[{ flex: 1 }, scrollViewProps?.style]}
          contentContainerStyle={[
            { paddingBottom: espaceBas + decalageClavier },
            scrollViewProps?.contentContainerStyle,
          ]}
        >
          {enTeteHero}
          <View style={[styles.content, contentStyle]}>{contenu}</View>
        </ScrollView>
      ) : scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          {...scrollViewProps}
          style={[{ flex: 1 }, scrollViewProps?.style]}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: espaceBas + decalageClavier },
            contentStyle,
            scrollViewProps?.contentContainerStyle,
          ]}
        >
          {contenu}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingBottom: footer ? hauteurFooter : 0 }, contentStyle]}>{contenu}</View>
      )}

      {scroll && hero ? heroScroll.fondBarreEtat : null}

      {footer ? (
        <View
          onLayout={(e: LayoutChangeEvent) => setHauteurFooter(e.nativeEvent.layout.height)}
          style={[
            styles.footer,
            variant === 'espace' && { backgroundColor: fond },
            {
              bottom: decalageClavier,
              paddingBottom: decalageClavier > 0 ? 12 : Math.max(insets.bottom, 12) + 4,
            },
          ]}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    backgroundColor: FORM_COLORS.header,
    paddingHorizontal: FORM_SPACING.screen,
    paddingBottom: 16,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  headerSide: { width: 44, alignItems: 'flex-start' },
  headerSideRight: { alignItems: 'flex-end' },
  headerTitles: { flex: 1, alignItems: 'center' },
  title: { color: FORM_COLORS.headerText, fontSize: 17, fontWeight: '600', letterSpacing: 0.2 },
  subtitle: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 2 },
  headerExtra: { marginTop: 14 },
  headerButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: FORM_COLORS.headerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.35)',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: FORM_COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  content: { paddingHorizontal: FORM_SPACING.screen, paddingTop: 18 },
  loading: { paddingVertical: 80, alignItems: 'center' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: FORM_COLORS.background,
    paddingHorizontal: FORM_SPACING.screen,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: FORM_COLORS.divider,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 12,
  },
});
