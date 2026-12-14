import { useLangue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface ImageVisionneuse {
  uri: string;
  legende?: string | null;
}

interface Props {
  visible: boolean;
  images: ImageVisionneuse[];
  indexInitial?: number;
  onFermer: () => void;
}

/**
 * Visionneuse plein écran (défilement page par page).
 * À monter avec une `key` liée à l'image ouverte pour repartir du bon index.
 */
export default function GalerieViewer({ visible, images, indexInitial = 0, onFermer }: Props) {
  const { tr } = useLangue();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const depart = Math.min(Math.max(0, indexInitial), Math.max(0, images.length - 1));
  const [index, setIndex] = useState(depart);
  const listeRef = useRef<FlatList<ImageVisionneuse>>(null);

  const surDefilement = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    if (i !== index && i >= 0 && i < images.length) setIndex(i);
  };

  const allerA = (i: number) => {
    if (i < 0 || i >= images.length) return;
    listeRef.current?.scrollToIndex({ index: i, animated: true });
    setIndex(i);
  };

  const courante = images[index];

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onFermer} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View style={styles.fond}>
        <FlatList
          ref={listeRef}
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item, i) => `${item.uri}-${i}`}
          initialScrollIndex={depart}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onScroll={surDefilement}
          scrollEventThrottle={32}
          renderItem={({ item }) => (
            <View style={{ width, height, justifyContent: 'center' }}>
              <Image
                source={{ uri: item.uri }}
                style={{ width, height: height * 0.78 }}
                contentFit="contain"
                transition={150}
                accessibilityLabel={item.legende ?? 'Photo'}
              />
            </View>
          )}
        />

        <View style={[styles.barreHaut, { top: insets.top + 12 }]}>
          <View style={styles.compteur}>
            <Text style={styles.compteurTexte} testID="galerie-compteur">
              {index + 1} / {images.length}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.bouton}
            onPress={onFermer}
            accessibilityLabel={tr('Fermer la galerie', 'Close gallery')}
            testID="galerie-fermer"
          >
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {images.length > 1 && (Platform.OS === 'web' || width > 600) && (
          <>
            {index > 0 && (
              <TouchableOpacity
                style={[styles.bouton, styles.fleche, { left: 12 }]}
                onPress={() => allerA(index - 1)}
                accessibilityLabel={tr('Photo précédente', 'Previous photo')}
              >
                <Ionicons name="chevron-back" size={26} color="#fff" />
              </TouchableOpacity>
            )}
            {index < images.length - 1 && (
              <TouchableOpacity
                style={[styles.bouton, styles.fleche, { right: 12 }]}
                onPress={() => allerA(index + 1)}
                accessibilityLabel={tr('Photo suivante', 'Next photo')}
                testID="galerie-suivante"
              >
                <Ionicons name="chevron-forward" size={26} color="#fff" />
              </TouchableOpacity>
            )}
          </>
        )}

        {!!courante?.legende && (
          <View style={[styles.legende, { bottom: insets.bottom + 28 }]}>
            <Text style={styles.legendeTexte}>{courante.legende}</Text>
          </View>
        )}

        {images.length > 1 && images.length <= 20 && (
          <View style={[styles.points, { bottom: insets.bottom + 12 }]}>
            {images.map((_, i) => (
              <View key={i} style={[styles.point, i === index && styles.pointActif]} />
            ))}
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: '#000' },
  barreHaut: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  compteur: { backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  compteurTexte: { color: '#fff', fontWeight: '700', fontSize: 13 },
  bouton: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  fleche: { position: 'absolute', top: '50%', marginTop: -22 },
  legende: { position: 'absolute', left: 20, right: 20, backgroundColor: 'rgba(0,0,0,0.55)', padding: 12, borderRadius: 14 },
  legendeTexte: { color: '#fff', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  points: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  point: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  pointActif: { width: 18, backgroundColor: '#EC9107' },
});
