import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  ImageBackground,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FORM_COLORS } from './theme';

/** Photo par défaut des en-têtes, celle de l'ancienne page « Contactez-nous ». */
export const FORM_HERO_IMAGE: ImageSourcePropType = require('../../assets/images/3mg.jpg');

const DEGRADE = ['rgba(6,84,131,0.58)', 'rgba(10,20,40,0.68)'] as const;
const HAUTEUR_MIN = 196;

export interface FormHeroProps {
  title: string;
  subtitle?: string;
  /** Boutons placés en haut à gauche / à droite (retour, notifications…). */
  left?: ReactNode;
  right?: ReactNode;
  /** Contenu ajouté sous le titre (ex. FormStepper). */
  children?: ReactNode;
  image?: ImageSourcePropType;
  onLayout?: (e: LayoutChangeEvent) => void;
}

/**
 * En-tête « photo » de l'ancienne page Contactez-nous : photo voilée d'un
 * dégradé bleu, coins bas arrondis, grand titre blanc en bas.
 */
export function FormHero({ title, subtitle, left, right, children, image = FORM_HERO_IMAGE, onLayout }: FormHeroProps) {
  const insets = useSafeAreaInsets();

  return (
    <ImageBackground source={image} style={styles.hero} imageStyle={styles.image} onLayout={onLayout}>
      <LinearGradient
        colors={DEGRADE}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.overlay, { paddingTop: insets.top + 58, minHeight: insets.top + HAUTEUR_MIN }]}
      >
        {left || right ? (
          <View style={[styles.actions, { top: insets.top + 10 }]}>
            <View>{left}</View>
            <View>{right}</View>
          </View>
        ) : null}
        <Text
          style={styles.title}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {children ? <View style={styles.extra}>{children}</View> : null}
      </LinearGradient>
    </ImageBackground>
  );
}

/**
 * L'en-tête photo défile avec le contenu (plus de place pour les champs,
 * clavier ouvert). Une fois qu'il est passé sous la barre d'état, `fondBarreEtat`
 * recouvre celle-ci d'un fond bleu pour que ses icônes blanches restent lisibles.
 */
export function useFormHeroScroll() {
  const insets = useSafeAreaInsets();
  const hauteurHero = useRef(0);
  const defilement = useRef(0);
  const [couvert, setCouvert] = useState(false);

  const majCouverture = useCallback(() => {
    setCouvert(hauteurHero.current > 0 && defilement.current >= hauteurHero.current - insets.top - 4);
  }, [insets.top]);

  const onHeroLayout = useCallback(
    (e: LayoutChangeEvent) => {
      hauteurHero.current = e.nativeEvent.layout.height;
      majCouverture();
    },
    [majCouverture]
  );

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      defilement.current = e.nativeEvent.contentOffset.y;
      majCouverture();
    },
    [majCouverture]
  );

  const fondBarreEtat = (
    <View pointerEvents="none" style={[styles.fondBarreEtat, { height: insets.top, opacity: couvert ? 1 : 0 }]} />
  );

  return { onHeroLayout, onScroll, fondBarreEtat };
}

const styles = StyleSheet.create({
  hero: { width: '100%' },
  // Taille explicite : sinon, sur le web, l'image garde sa hauteur d'origine et déborde du bandeau.
  image: { width: '100%', height: '100%', borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  overlay: {
    paddingHorizontal: 22,
    paddingBottom: 26,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    justifyContent: 'flex-end',
  },
  actions: {
    position: 'absolute',
    left: 22,
    right: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 36, fontWeight: '900', color: '#fff', letterSpacing: -0.8, lineHeight: 40 },
  subtitle: { fontSize: 14, color: 'rgba(255,255,255,0.75)', fontWeight: '500', marginTop: 4 },
  extra: { marginTop: 16 },
  fondBarreEtat: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: FORM_COLORS.info },
});
