import { langueCourante, useLangue, type Langue } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import React, { createElement, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { C } from './utils';

interface Props {
  latitude?: number | null;
  longitude?: number | null;
  /** Adresse texte utilisée si les coordonnées sont absentes. */
  adresse?: string | null;
  hauteur?: number;
}

function aDesCoordonnees(lat?: number | null, lng?: number | null): boolean {
  return lat !== null && lat !== undefined && lng !== null && lng !== undefined && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng));
}

/** URL de la carte intégrée ; libellés Google Maps dans `langue` (langue active par défaut). */
export function urlCarte(lat?: number | null, lng?: number | null, adresse?: string | null, langue: Langue = langueCourante()): string | null {
  const hl = langue === 'en' ? 'en' : 'fr';
  if (aDesCoordonnees(lat, lng)) return `https://maps.google.com/maps?q=${lat},${lng}&hl=${hl}&z=15&output=embed`;
  if (adresse?.trim()) return `https://maps.google.com/maps?q=${encodeURIComponent(adresse.trim())}&hl=${hl}&z=14&output=embed`;
  return null;
}

export function urlItineraire(lat?: number | null, lng?: number | null, adresse?: string | null): string | null {
  if (aDesCoordonnees(lat, lng)) return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  if (adresse?.trim()) return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adresse.trim())}`;
  return null;
}

/** Carte Google Maps intégrée (sans clé d'API) + bouton « Itinéraire ». */
export default function CarteArtisan({ latitude, longitude, adresse, hauteur = 220 }: Props) {
  const { tr, langue } = useLangue();
  const [chargee, setChargee] = useState(false);
  const source = urlCarte(latitude, longitude, adresse, langue);
  const itineraire = urlItineraire(latitude, longitude, adresse);

  if (!source) {
    return (
      <View style={[styles.vide, { height: 120 }]}>
        <Ionicons name="map-outline" size={30} color={C.muted} />
        <Text style={styles.videTexte}>{tr('Localisation non renseignée', 'Location not provided')}</Text>
      </View>
    );
  }

  return (
    <View>
      <View style={[styles.cadre, { height: hauteur }]} testID="carte-artisan">
        {Platform.OS === 'web' ? (
          createElement('iframe', {
            src: source,
            title: tr("Carte de localisation de l'artisan", "Tradesperson's location map"),
            loading: 'lazy',
            referrerPolicy: 'no-referrer-when-downgrade',
            allowFullScreen: true,
            onLoad: () => setChargee(true),
            style: { border: 0, width: '100%', height: '100%' },
          })
        ) : (
          <WebView
            source={{ uri: source }}
            style={styles.webview}
            originWhitelist={['*']}
            javaScriptEnabled
            domStorageEnabled
            nestedScrollEnabled
            setSupportMultipleWindows={false}
            onLoadEnd={() => setChargee(true)}
            onShouldStartLoadWithRequest={(req) => {
              if (req.url === source || req.url.includes('output=embed') || req.url.startsWith('about:')) return true;
              if ((req as { isTopFrame?: boolean }).isTopFrame === false) return true;
              // Clic sur « Agrandir le plan » : on ouvre l'application Google Maps / le navigateur.
              Linking.openURL(req.url).catch(() => {});
              return false;
            }}
          />
        )}
        {!chargee && (
          <View style={[styles.chargement, { pointerEvents: 'none' }]}>
            <ActivityIndicator color={C.primaire} />
          </View>
        )}
      </View>
      {!!itineraire && (
        <TouchableOpacity
          style={styles.bouton}
          onPress={() => Linking.openURL(itineraire).catch(() => {})}
          activeOpacity={0.85}
          testID="bouton-itineraire"
        >
          <Ionicons name="navigate" size={17} color="#fff" />
          <Text style={styles.boutonTexte}>{tr('Itinéraire', 'Directions')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cadre: { borderRadius: 20, overflow: 'hidden', backgroundColor: '#e5e7eb', borderWidth: 1, borderColor: C.bordure },
  webview: { flex: 1, backgroundColor: '#e5e7eb' },
  chargement: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  vide: { borderRadius: 20, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: C.bordure, alignItems: 'center', justifyContent: 'center', gap: 8 },
  videTexte: { fontSize: 13, color: C.muted, fontWeight: '600' },
  bouton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, height: 48,
    borderRadius: 16, backgroundColor: C.accent,
  },
  boutonTexte: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
