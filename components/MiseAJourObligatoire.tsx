import { useLangue } from '@/i18n';
import MiseAJourPlay from '@/modules/mise-a-jour-play';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

// Évite de relancer l'écran de Google en boucle quand on reprend une mise à
// jour interrompue (chaque retour dans l'app déclenche une vérification).
const DELAI_REPRISE_MS = 10000;

/**
 * Mise à jour obligatoire : dès qu'une version plus récente est publiée sur le
 * Play Store, cet écran recouvre toute l'application à chaque ouverture et à
 * chaque retour dans l'app. Il ne peut pas être fermé (le bouton retour est
 * sans effet) : le seul choix est « Mettre à jour », qui ouvre l'écran de mise
 * à jour de Google Play.
 */
export default function MiseAJourObligatoire() {
  const { tr } = useLangue();
  const [obligatoire, setObligatoire] = useState(false);
  const [ouverture, setOuverture] = useState(false);
  const verificationEnCours = useRef(false);
  const derniereReprise = useRef(0);

  const mettreAJour = useCallback(async () => {
    if (!MiseAJourPlay) return;
    setOuverture(true);
    try {
      const lance = await MiseAJourPlay.lancer();
      if (!lance) await MiseAJourPlay.ouvrirFichePlay();
    } catch {
      await MiseAJourPlay.ouvrirFichePlay().catch(() => false);
    } finally {
      setOuverture(false);
    }
  }, []);

  const verifier = useCallback(async () => {
    if (!MiseAJourPlay || verificationEnCours.current) return;
    verificationEnCours.current = true;
    try {
      const etat = await MiseAJourPlay.verifier();
      setObligatoire(etat.disponible || etat.enCours);
      // Google demande de reprendre une mise à jour immédiate interrompue.
      if (etat.enCours && Date.now() - derniereReprise.current > DELAI_REPRISE_MS) {
        derniereReprise.current = Date.now();
        mettreAJour();
      }
    } catch {
      // Vérification impossible (app installée hors Play Store, pas de réseau…) :
      // on garde l'état connu pour ne jamais bloquer l'application à tort.
    } finally {
      verificationEnCours.current = false;
    }
  }, [mettreAJour]);

  useEffect(() => {
    verifier();
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') verifier();
    });
    return () => abonnement.remove();
  }, [verifier]);

  if (!obligatoire) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {}}
    >
      <View style={s.fond}>
        <View style={s.carte}>
          <View style={s.icone}>
            <Ionicons name="cloud-download-outline" size={40} color="#065483" />
          </View>
          <Text style={s.titre}>{tr('Mise à jour obligatoire', 'Update required')}</Text>
          <Text style={s.texte}>
            {tr(
              "Une nouvelle version de Shopimmobilier est disponible. Installez-la pour continuer à utiliser l'application.",
              'A new version of Shopimmobilier is available. Install it to keep using the app.'
            )}
          </Text>
          <TouchableOpacity
            style={[s.bouton, ouverture && s.boutonInactif]}
            onPress={mettreAJour}
            disabled={ouverture}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={tr('Mettre à jour', 'Update')}
          >
            {ouverture ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="download-outline" size={20} color="#fff" />
                <Text style={s.boutonTexte}>{tr('Mettre à jour', 'Update')}</Text>
              </>
            )}
          </TouchableOpacity>
          <Text style={s.note}>{tr('La mise à jour se fait via Google Play.', 'The update is installed via Google Play.')}</Text>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fond: {
    flex: 1,
    backgroundColor: 'rgba(4,12,26,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  carte: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
  },
  icone: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#e6f0f7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  titre: { fontSize: 21, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  texte: {
    fontSize: 15,
    lineHeight: 22,
    color: '#475569',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 24,
  },
  bouton: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#065483',
    borderRadius: 16,
    paddingVertical: 15,
  },
  boutonInactif: { opacity: 0.7 },
  boutonTexte: { color: '#fff', fontSize: 16, fontWeight: '700' },
  note: { fontSize: 12, color: '#94a3b8', marginTop: 14, textAlign: 'center' },
});
