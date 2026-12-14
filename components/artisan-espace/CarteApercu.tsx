import { langueCourante, useLangue, type Langue } from '@/i18n';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

/** URL d'intégration Google Maps ; `langue` : langue de l'interface de la carte (courante par défaut). */
export function urlCarte(latitude: number, longitude: number, zoom = 15, langue: Langue = langueCourante()) {
  return `https://maps.google.com/maps?q=${latitude},${longitude}&hl=${langue}&z=${zoom}&output=embed`;
}

/** Aperçu Google Maps (iframe d'intégration, sans clé d'API). */
export default function CarteApercu({ latitude, longitude, hauteur = 200 }: { latitude: number; longitude: number; hauteur?: number }) {
  const { langue } = useLangue();
  return (
    <View style={[s.cadre, { height: hauteur }]}>
      <WebView
        source={{ uri: urlCarte(latitude, longitude, 15, langue) }}
        style={{ flex: 1 }}
        scrollEnabled={false}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
        nestedScrollEnabled={false}
      />
    </View>
  );
}

const s = StyleSheet.create({
  cadre: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#e2e8f0', marginTop: 12 },
});
