import { langueCourante, useLangue, type Langue } from '@/i18n';
import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';

/** URL d'intégration Google Maps ; `langue` : langue de l'interface de la carte (courante par défaut). */
export function urlCarte(latitude: number, longitude: number, zoom = 15, langue: Langue = langueCourante()) {
  return `https://maps.google.com/maps?q=${latitude},${longitude}&hl=${langue}&z=${zoom}&output=embed`;
}

/** Version web : react-native-webview n'existe pas sur le web, on utilise un iframe. */
export default function CarteApercu({ latitude, longitude, hauteur = 200 }: { latitude: number; longitude: number; hauteur?: number }) {
  const { langue, tr } = useLangue();
  return (
    <View style={[s.cadre, { height: hauteur }]}>
      {createElement('iframe', {
        src: urlCarte(latitude, longitude, 15, langue),
        title: tr('Carte', 'Map'),
        loading: 'lazy',
        style: { border: 0, width: '100%', height: '100%' },
      })}
    </View>
  );
}

const s = StyleSheet.create({
  cadre: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#e2e8f0', marginTop: 12 },
});
