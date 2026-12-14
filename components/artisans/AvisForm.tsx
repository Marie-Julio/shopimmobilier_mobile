import ConnexionRequise from '@/components/auth/ConnexionRequise';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { rafraichirSession, useSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { messageErreur, publierAvis } from '@/services/artisansPublic';
import type { Avis } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import StarRating, { libelleNote } from './StarRating';
import { C } from './utils';

interface Props {
  visible: boolean;
  idArtisan: number;
  nomArtisan: string;
  onFermer: () => void;
  onPublie: (avis: Avis) => void;
}

type Champ = 'note' | 'nom_auteur' | 'commentaire';

const MIN_COMMENTAIRE = 10;
const MAX_COMMENTAIRE = 2000;

/**
 * Formulaire « Laisser un avis » (à monter avec une `key` qui change à chaque ouverture).
 * Compte obligatoire : sans connexion (ou session expirée → 401), invitation à se connecter.
 */
export default function AvisForm({ visible, idArtisan, nomArtisan, onFermer, onPublie }: Props) {
  const { tr, langue } = useLangue();
  const { estConnecte } = useSession();
  const [note, setNote] = useState(0);
  const [nom, setNom] = useState('');
  const [commentaire, setCommentaire] = useState('');
  const [sessionExpiree, setSessionExpiree] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreurs, setErreurs] = useState<Partial<Record<Champ, string>>>({});
  const [erreurGenerale, setErreurGenerale] = useState<string | null>(null);
  const [succes, setSucces] = useState(false);
  const clavier = useFormulaireClavier<'nom' | 'commentaire'>(['nom', 'commentaire'], { modal: true });
  const connexionRequise = !estConnecte || sessionExpiree;

  const valider = (): boolean => {
    const e: Partial<Record<Champ, string>> = {};
    if (note < 1) e.note = tr('Choisissez une note de 1 à 5 étoiles.', 'Choose a rating from 1 to 5 stars.');
    const longueur = commentaire.trim().length;
    if (longueur < MIN_COMMENTAIRE) {
      e.commentaire = tr(
        `Votre commentaire doit contenir au moins ${MIN_COMMENTAIRE} caractères.`,
        `Your comment must be at least ${MIN_COMMENTAIRE} characters long.`
      );
    } else if (longueur > MAX_COMMENTAIRE) {
      e.commentaire = tr(`${MAX_COMMENTAIRE} caractères maximum.`, `${MAX_COMMENTAIRE} characters maximum.`);
    }
    setErreurs(e);
    return Object.keys(e).length === 0;
  };

  const envoyer = async () => {
    setErreurGenerale(null);
    if (!valider()) return;
    setEnvoi(true);
    const resultat = await publierAvis(idArtisan, {
      note,
      nom_auteur: nom.trim() || undefined,
      commentaire: commentaire.trim(),
    });
    setEnvoi(false);

    if (resultat.ok && resultat.data) {
      setSucces(true);
      onPublie(resultat.data);
      return;
    }

    if (resultat.status === 401) {
      setSessionExpiree(true);
      rafraichirSession();
      return;
    }
    if (resultat.status === 422 && resultat.erreurs) {
      const e: Partial<Record<Champ, string>> = {};
      (Object.keys(resultat.erreurs) as Champ[]).forEach((cle) => {
        e[cle] = resultat.erreurs?.[cle]?.[0];
      });
      setErreurs(e);
      setErreurGenerale(resultat.message || tr('Veuillez corriger les champs signalés.', 'Please correct the highlighted fields.'));
      return;
    }
    if (resultat.status === 403) {
      setErreurGenerale(
        resultat.message || tr('Vous ne pouvez pas laisser un avis sur votre propre profil.', 'You cannot review your own profile.')
      );
      return;
    }
    if (resultat.status === 429) {
      setErreurGenerale(
        resultat.message && !/too many/i.test(resultat.message)
          ? resultat.message
          : tr(
              'Vous avez déjà donné votre avis récemment. Réessayez plus tard.',
              'You have already left a review recently. Please try again later.'
            )
      );
      return;
    }
    setErreurGenerale(messageErreur(resultat, tr("Impossible d'envoyer votre avis. Réessayez.", 'Unable to send your review. Please try again.')));
  };

  const longueur = commentaire.trim().length;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onFermer}>
      <View style={[styles.fond, { paddingBottom: clavier.decalageClavier }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onFermer} accessibilityLabel={tr('Fermer', 'Close')} />
        <View style={styles.feuille}>
          <View style={styles.poignee} />
          <View style={styles.entete}>
            <View style={{ flex: 1 }}>
              <Text style={styles.titre}>{tr('Laisser un avis', 'Leave a review')}</Text>
              <Text style={styles.sousTitre} numberOfLines={1}>
                {nomArtisan}
              </Text>
            </View>
            <TouchableOpacity style={styles.fermer} onPress={onFermer} accessibilityLabel={tr('Fermer', 'Close')} testID="avis-fermer">
              <Ionicons name="close" size={20} color={C.texte} />
            </TouchableOpacity>
          </View>

          {connexionRequise && !succes ? (
            <View style={styles.connexion}>
              <ConnexionRequise
                message={
                  sessionExpiree
                    ? tr(
                        'Votre session a expiré. Reconnectez-vous pour publier votre avis.',
                        'Your session has expired. Sign in again to post your review.'
                      )
                    : tr(
                        'Un compte est nécessaire pour laisser un avis : connectez-vous ou créez-le gratuitement en quelques secondes.',
                        'You need an account to leave a review: sign in or create one for free in a few seconds.'
                      )
                }
                onOuvrir={onFermer}
              />
            </View>
          ) : succes ? (
            <View style={styles.succes}>
              <View style={styles.succesIcone}>
                <Ionicons name="checkmark" size={40} color="#fff" />
              </View>
              <Text style={styles.succesTitre}>{tr('Merci pour votre avis !', 'Thank you for your review!')}</Text>
              <Text style={styles.succesTexte}>
                {tr(
                  'Votre avis est publié et aide les autres clients à choisir le bon artisan.',
                  'Your review has been published and helps other customers choose the right tradesperson.'
                )}
              </Text>
              <TouchableOpacity style={styles.bouton} onPress={onFermer} testID="avis-terminer">
                <Text style={styles.boutonTexte}>{tr('Fermer', 'Close')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView {...clavier.propsScrollView} style={styles.defilement} showsVerticalScrollIndicator={false}>
              <View style={styles.noteBloc}>
                <Text style={styles.label}>{tr('Votre note *', 'Your rating *')}</Text>
                <StarRating note={note} taille={38} onChange={setNote} />
                <Text style={[styles.noteLibelle, !note && { color: C.muted }]}>
                  {note ? libelleNote(note, langue) : tr('Touchez une étoile', 'Tap a star')}
                </Text>
                {!!erreurs.note && <Text style={styles.erreur}>{erreurs.note}</Text>}
              </View>

              <Text style={styles.label}>{tr('Nom affiché (facultatif)', 'Display name (optional)')}</Text>
              <TextInput
                {...clavier.champ('nom')}
                style={[styles.champ, !!erreurs.nom_auteur && styles.champErreur]}
                placeholder={tr('Par défaut : le nom de votre compte', 'Default: your account name')}
                placeholderTextColor={C.muted}
                value={nom}
                onChangeText={setNom}
                maxLength={100}
                testID="avis-nom"
              />
              {!!erreurs.nom_auteur && <Text style={styles.erreur}>{erreurs.nom_auteur}</Text>}

              <Text style={styles.label}>{tr('Votre commentaire *', 'Your comment *')}</Text>
              <TextInput
                {...clavier.champ('commentaire', { multiligne: true })}
                style={[styles.champ, styles.zoneTexte, !!erreurs.commentaire && styles.champErreur]}
                placeholder={tr('Qualité du travail, ponctualité, prix, propreté…', 'Quality of work, punctuality, price, tidiness…')}
                placeholderTextColor={C.muted}
                value={commentaire}
                onChangeText={setCommentaire}
                maxLength={MAX_COMMENTAIRE}
                multiline
                numberOfLines={5}
                testID="avis-commentaire"
              />
              <View style={styles.ligneCompteur}>
                {erreurs.commentaire ? <Text style={[styles.erreur, { flex: 1 }]}>{erreurs.commentaire}</Text> : <View style={{ flex: 1 }} />}
                <Text style={[styles.compteur, longueur > 0 && longueur < MIN_COMMENTAIRE && { color: C.danger }]}>
                  {longueur}/{MAX_COMMENTAIRE}
                </Text>
              </View>

              {!!erreurGenerale && (
                <View style={styles.alerte} testID="avis-erreur">
                  <Ionicons name="alert-circle" size={18} color={C.danger} />
                  <Text style={styles.alerteTexte}>{erreurGenerale}</Text>
                </View>
              )}

              <TouchableOpacity style={[styles.bouton, envoi && { opacity: 0.7 }]} onPress={envoyer} disabled={envoi} testID="avis-envoyer">
                {envoi ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="send" size={17} color="#fff" />
                    <Text style={styles.boutonTexte}>{tr('Publier mon avis', 'Post my review')}</Text>
                  </>
                )}
              </TouchableOpacity>
              <View style={{ height: 20 }} />
              {clavier.espaceClavier}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  feuille: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%', paddingBottom: 12 },
  poignee: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.bordure, alignSelf: 'center', marginTop: 10 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  titre: { fontSize: 22, fontWeight: '800', color: C.texte, letterSpacing: -0.4 },
  sousTitre: { fontSize: 13, color: C.primaire, fontWeight: '700', marginTop: 2 },
  fermer: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  defilement: { paddingHorizontal: 20 },
  connexion: { paddingHorizontal: 20, paddingBottom: 16 },
  noteBloc: { alignItems: 'center', backgroundColor: '#fff8ec', borderRadius: 18, paddingVertical: 14, marginVertical: 10, gap: 6 },
  noteLibelle: { fontSize: 14, fontWeight: '800', color: C.accent },
  label: { fontSize: 13, fontWeight: '700', color: C.sous, marginTop: 12, marginBottom: 6 },
  champ: {
    backgroundColor: '#f8fafc', borderRadius: 14, borderWidth: 1.5, borderColor: C.bordure, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 15, color: C.texte, fontWeight: '500',
  },
  champErreur: { borderColor: C.danger, backgroundColor: '#fff5f5' },
  zoneTexte: { minHeight: 120, textAlignVertical: 'top' },
  ligneCompteur: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4, gap: 8 },
  compteur: { fontSize: 11, color: C.muted, fontWeight: '600' },
  erreur: { color: C.danger, fontSize: 12, fontWeight: '600', marginTop: 4 },
  alerte: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: '#fef2f2', borderRadius: 14, padding: 12, marginTop: 14 },
  alerteTexte: { flex: 1, color: '#991b1b', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  bouton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.primaire,
    borderRadius: 16, height: 52, marginTop: 16, paddingHorizontal: 24,
  },
  boutonTexte: { color: '#fff', fontSize: 16, fontWeight: '800' },
  succes: { alignItems: 'center', paddingHorizontal: 28, paddingVertical: 24 },
  succesIcone: { width: 76, height: 76, borderRadius: 38, backgroundColor: C.succes, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  succesTitre: { fontSize: 20, fontWeight: '800', color: C.texte, marginBottom: 8 },
  succesTexte: { fontSize: 14, color: C.sous, textAlign: 'center', lineHeight: 20 },
});
