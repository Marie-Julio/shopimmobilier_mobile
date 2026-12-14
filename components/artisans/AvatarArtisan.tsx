import { useLangue } from '@/i18n';
import { urlStockage } from '@/utils/stockage';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { IMAGE_ARTISAN_DEFAUT } from './utils';

interface Props {
  nom: string;
  photo?: string | null;
  taille?: number;
  bordure?: number;
  style?: StyleProp<ViewStyle>;
}

/** Photo de profil de l'artisan, ou le visuel artisan par défaut. */
export default function AvatarArtisan({ nom, photo, taille = 64, bordure = 0, style }: Props) {
  const { tr } = useLangue();
  const [erreur, setErreur] = useState(false);
  const uri = urlStockage(photo);
  const rayon = taille / 2;

  useEffect(() => setErreur(false), [photo]);

  return (
    <View style={[styles.base, { width: taille, height: taille, borderRadius: rayon, borderWidth: bordure }, style]}>
      <Image
        source={uri && !erreur ? { uri } : IMAGE_ARTISAN_DEFAUT}
        style={{ width: '100%', height: '100%', borderRadius: rayon }}
        contentFit="cover"
        transition={200}
        onError={() => setErreur(true)}
        accessibilityLabel={tr(`Photo de ${nom}`, `${nom}'s photo`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderColor: '#fff', backgroundColor: '#fff' },
});
