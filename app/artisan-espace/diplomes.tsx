import { alerterErreur, alerterReponse, confirmer, toastSucces } from '@/components/artisan-espace/erreurs';
import { route } from '@/components/artisan-espace/format';
import { COULEURS } from '@/components/artisan-espace/theme';
import { Badge, Bouton, BoutonEnTete, Carte, Chargement, EcranEspace, EtatVide } from '@/components/artisan-espace/ui';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useLangue } from '@/i18n';
import { listerDiplomes, supprimerDiplome } from '@/services/artisanEspace';
import type { Diplome } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

const estPdf = (nom?: string | null) => !!nom && /\.pdf($|\?)/i.test(nom);

export default function MesDiplomes() {
  const router = useRouter();
  const { tr } = useLangue();
  const { autorise } = useArtisanGuard();
  const [liste, setListe] = useState<Diplome[] | null>(null);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [suppression, setSuppression] = useState<number | null>(null);

  const charger = useCallback(async () => {
    try {
      const res = await listerDiplomes();
      if (res.status < 400 && res.data?.error === 0) setListe(res.data.data ?? []);
      else {
        alerterReponse(res, tr('Chargement impossible', 'Unable to load'));
        setListe((l) => l ?? []);
      }
    } catch (e) {
      alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
      setListe((l) => l ?? []);
    } finally {
      setRafraichissement(false);
    }
  }, [tr]);

  // Rechargé au retour du formulaire d'ajout / de modification.
  useFocusEffect(
    useCallback(() => {
      if (autorise) charger();
    }, [autorise, charger])
  );

  const ouvrirFormulaire = (d?: Diplome) =>
    router.push(route(d ? `/artisan-espace/diplome-form?id=${d.id_diplome}` : '/artisan-espace/diplome-form'));

  const supprimer = async (d: Diplome) => {
    const ok = await confirmer(
      tr('Supprimer le diplôme', 'Delete certificate'),
      tr(`« ${d.intitule} » sera supprimé de votre profil.`, `"${d.intitule}" will be removed from your profile.`),
      tr('Supprimer', 'Delete')
    );
    if (!ok) return;
    setSuppression(d.id_diplome);
    try {
      const res = await supprimerDiplome(d.id_diplome);
      if (res.status < 400 && res.data?.error === 0) {
        setListe((l) => (l ?? []).filter((x) => x.id_diplome !== d.id_diplome));
        toastSucces(tr('Diplôme supprimé', 'Certificate deleted'));
      } else alerterReponse(res, tr('Suppression impossible', 'Unable to delete'));
    } catch (e) {
      alerterErreur(e, tr('Suppression impossible', 'Unable to delete'));
    } finally {
      setSuppression(null);
    }
  };

  const ouvrirFichier = (chemin?: string | null) => {
    const url = urlStockage(chemin);
    if (url) {
      Linking.openURL(url).catch(() =>
        showAlert(tr('Ouverture impossible', 'Unable to open'), tr("Le fichier n'a pas pu être ouvert.", 'The file could not be opened.'))
      );
    }
  };

  return (
    <EcranEspace
      titre={tr('Diplômes & certificats', 'Certificates & diplomas')}
      sousTitre={liste ? tr(`${liste.length} document${liste.length > 1 ? 's' : ''}`, `${liste.length} document${liste.length === 1 ? '' : 's'}`) : undefined}
      droite={
        <BoutonEnTete
          icone="add"
          libelle={tr('Ajouter un diplôme', 'Add a certificate')}
          onPress={() => ouvrirFormulaire()}
          testID="bouton-ajouter-diplome"
        />
      }
    >
      {!autorise || liste === null ? (
        <Chargement />
      ) : (
        <ScrollView
          contentContainerStyle={s.contenu}
          refreshControl={
            <RefreshControl
              refreshing={rafraichissement}
              onRefresh={() => {
                setRafraichissement(true);
                charger();
              }}
              colors={[COULEURS.primaire]}
              tintColor={COULEURS.primaire}
            />
          }
        >
          <Text style={s.intro}>
            {tr(
              'Ajoutez vos diplômes, certificats ou attestations de formation. Une fois vérifiés par notre équipe, ils affichent un badge de confiance sur votre profil.',
              'Add your diplomas, certificates or training certificates. Once verified by our team, they display a trust badge on your profile.'
            )}
          </Text>

          {liste.length === 0 ? (
            <EtatVide
              icone="ribbon-outline"
              titre={tr('Aucun diplôme', 'No certificates')}
              texte={tr(
                'Les clients font davantage confiance aux artisans qui justifient leur formation.',
                'Clients place more trust in tradespeople who can prove their training.'
              )}
              action={
                <Bouton titre={tr('Ajouter un diplôme', 'Add a certificate')} icone="add-circle-outline" variante="accent" onPress={() => ouvrirFormulaire()} />
              }
            />
          ) : (
            liste.map((d) => (
              <Carte key={d.id_diplome}>
                <View style={s.diplome}>
                  <View style={s.diplomeIcone}>
                    <Ionicons name="ribbon" size={24} color={COULEURS.primaire} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.diplomeTitre}>{d.intitule}</Text>
                    {(!!d.etablissement || !!d.annee) && (
                      <Text style={s.diplomeDetail}>{[d.etablissement, d.annee].filter(Boolean).join(' · ')}</Text>
                    )}
                    <View style={{ marginTop: 8 }}>
                      {d.verifie ? (
                        <Badge texte={tr('Vérifié par Shop Immobilier', 'Verified by Shop Immobilier')} icone="shield-checkmark" couleur={COULEURS.succes} />
                      ) : (
                        <Badge texte={tr('En attente de vérification', 'Pending verification')} icone="hourglass-outline" couleur={COULEURS.avertissement} />
                      )}
                    </View>
                  </View>
                </View>
                <View style={s.actions}>
                  {!!d.fichier && (
                    <Bouton
                      titre={tr('Voir', 'View')}
                      icone={estPdf(d.fichier) ? 'document-text-outline' : 'image-outline'}
                      petit
                      variante="secondaire"
                      onPress={() => ouvrirFichier(d.fichier)}
                      style={{ flex: 1 }}
                    />
                  )}
                  <Bouton
                    titre={tr('Modifier', 'Edit')}
                    icone="create-outline"
                    petit
                    variante="secondaire"
                    onPress={() => ouvrirFormulaire(d)}
                    style={{ flex: 1 }}
                    testID={`bouton-modifier-diplome-${d.id_diplome}`}
                  />
                  <Bouton
                    titre={tr('Supprimer', 'Delete')}
                    icone="trash-outline"
                    petit
                    variante="danger"
                    onPress={() => supprimer(d)}
                    chargement={suppression === d.id_diplome}
                    style={{ flex: 1 }}
                  />
                </View>
              </Carte>
            ))
          )}
        </ScrollView>
      )}
    </EcranEspace>
  );
}

const s = StyleSheet.create({
  contenu: { padding: 16, paddingBottom: 48 },
  intro: { color: COULEURS.texteDoux, fontSize: 13.5, lineHeight: 19, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  diplome: { flexDirection: 'row', gap: 12 },
  diplomeIcone: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: COULEURS.primairePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diplomeTitre: { fontSize: 16, fontWeight: '800', color: COULEURS.texte },
  diplomeDetail: { color: COULEURS.texteDoux, marginTop: 3, fontSize: 13.5 },
});
