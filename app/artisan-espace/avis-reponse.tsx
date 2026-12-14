import { alerterErreur, alerterReponse, erreursDeChamps, toastErreur, toastSucces } from '@/components/artisan-espace/erreurs';
import { formaterDate } from '@/components/artisan-espace/format';
import { Encadre } from '@/components/artisan-espace/formulaire';
import { avisMemorise, signalerAvisModifie } from '@/components/artisan-espace/memoire';
import { Etoiles } from '@/components/artisan-espace/ui';
import { FORM_COLORS, FormAlert, FormButton, FormField, FormInput, FormScreen } from '@/components/form';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { useLangue } from '@/i18n';
import { listerAvis, repondreAvis, signalerAvis } from '@/services/artisanEspace';
import type { Avis } from '@/types/artisan';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

const MAX_PAGES_RECHERCHE = 20;

/** Réponse publique à un avis (ou signalement à l'équipe), avec action fixée en bas. */
export default function ReponseAvis() {
  const router = useRouter();
  const { tr, langue } = useLangue();
  const { autorise } = useArtisanGuard();
  const params = useLocalSearchParams<{ id?: string; mode?: string }>();
  const idAvis = Number(params.id);
  const mode: 'repondre' | 'signaler' = params.mode === 'signaler' ? 'signaler' : 'repondre';
  const [avis, setAvis] = useState<Avis | null>(() => avisMemorise(idAvis));
  const [texte, setTexte] = useState(() => (mode === 'repondre' ? avisMemorise(idAvis)?.reponse ?? '' : ''));
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const clavier = useFormulaireClavier(['texte']);

  const quitter = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/artisan-espace/avis');
  };

  // Lien direct (avis absent de la mémoire) : on le retrouve dans la liste paginée.
  useEffect(() => {
    if (!autorise || avis) return;
    (async () => {
      try {
        for (let page = 1; page <= MAX_PAGES_RECHERCHE; page++) {
          const res = await listerAvis(page);
          if (!(res.status < 400 && res.data?.error === 0)) break;
          const trouve = (res.data.data ?? []).find((a) => a.id_avis === idAvis);
          if (trouve) {
            setAvis(trouve);
            if (mode === 'repondre') setTexte(trouve.reponse ?? '');
            return;
          }
          if ((res.data.meta?.last_page ?? page) <= page) break;
        }
        showAlert(tr('Introuvable', 'Not found'), tr("Cet avis n'existe plus.", 'This review no longer exists.'));
        quitter();
      } catch (e) {
        alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
        quitter();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autorise]);

  const envoyerReponse = async () => {
    if (!avis) return;
    const reponse = texte.trim();
    if (reponse.length < 2) {
      setErreur(tr('Votre réponse est trop courte.', 'Your reply is too short.'));
      return;
    }
    setEnvoi(true);
    try {
      const res = await repondreAvis(avis.id_avis, reponse);
      if (res.status < 400 && res.data?.error === 0) {
        signalerAvisModifie(res.data.data ?? { ...avis, reponse, reponse_at: new Date().toISOString() });
        toastSucces(tr('Réponse publiée', 'Reply published'), tr('Elle est visible sur votre profil public.', 'It is visible on your public profile.'));
        quitter();
      } else {
        const champs = erreursDeChamps(res.data?.errors);
        if (champs.reponse) {
          setErreur(champs.reponse);
          toastErreur(tr('Réponse refusée', 'Reply rejected'), champs.reponse);
        } else alerterReponse(res, tr('Envoi impossible', 'Unable to send'));
      }
    } catch (e) {
      alerterErreur(e, tr('Envoi impossible', 'Unable to send'));
    } finally {
      setEnvoi(false);
    }
  };

  const envoyerSignalement = async () => {
    if (!avis) return;
    setEnvoi(true);
    try {
      const res = await signalerAvis(avis.id_avis, texte);
      if (res.status < 400 && res.data?.error === 0) {
        signalerAvisModifie(res.data.data ?? { ...avis, statut: 'signale' });
        toastSucces(tr('Avis signalé', 'Review reported'), tr('Notre équipe va l’examiner.', 'Our team will look into it.'));
        quitter();
      } else {
        const champs = erreursDeChamps(res.data?.errors);
        if (champs.motif) setErreur(champs.motif);
        else alerterReponse(res, tr('Signalement impossible', 'Unable to report'));
      }
    } catch (e) {
      alerterErreur(e, tr('Signalement impossible', 'Unable to report'));
    } finally {
      setEnvoi(false);
    }
  };

  const repondre = mode === 'repondre';
  const max = repondre ? 1000 : 500;

  return (
    <FormScreen
      title={
        repondre
          ? avis?.reponse
            ? tr('Modifier ma réponse', 'Edit my reply')
            : tr('Répondre à l’avis', 'Reply to review')
          : tr('Signaler l’avis', 'Report review')
      }
      subtitle={avis?.nom_auteur}
      fallbackHref="/artisan-espace/avis"
      loading={!autorise || !avis}
      scrollViewProps={clavier.propsScrollView}
      variant="espace"
      footer={
        repondre ? (
          <FormButton title={tr('Publier la réponse', 'Publish reply')} icon="send" onPress={envoyerReponse} loading={envoi} testID="bouton-publier-reponse" />
        ) : (
          <FormButton
            title={tr('Signaler cet avis', 'Report this review')}
            icon="flag"
            variant="danger"
            onPress={envoyerSignalement}
            loading={envoi}
            testID="bouton-signaler-avis"
          />
        )
      }
    >
      {avis && (
        <>
          <Encadre>
            <View style={s.haut}>
              <View style={s.avatar}>
                <Text style={s.avatarTexte}>{(avis.nom_auteur || '?').trim().charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.auteur}>{avis.nom_auteur}</Text>
                <View style={s.noteLigne}>
                  <Etoiles note={avis.note} />
                  <Text style={s.date}>{formaterDate(avis.created_at, langue)}</Text>
                </View>
              </View>
            </View>
            <Text style={s.commentaire}>{avis.commentaire}</Text>
            {!repondre && !!avis.reponse && (
              <View style={s.reponse}>
                <Ionicons name="return-down-forward" size={14} color={FORM_COLORS.muted} />
                <Text style={s.reponseTexte}>{avis.reponse}</Text>
              </View>
            )}
          </Encadre>

          {repondre ? (
            <FormField
              label={avis.reponse ? tr('Modifier votre réponse', 'Edit your reply') : tr('Votre réponse publique', 'Your public reply')}
              error={erreur}
              hint={`${texte.length} / ${max}`}
            >
              <FormInput
                {...clavier.champ('texte', { multiligne: true })}
                value={texte}
                onChangeText={(v) => {
                  setTexte(v);
                  if (erreur) setErreur('');
                }}
                placeholder={tr('Remerciez le client ou apportez une précision…', 'Thank the client or add some clarification…')}
                maxLength={max}
                error={!!erreur}
                testID={`champ-reponse-${avis.id_avis}`}
              />
            </FormField>
          ) : (
            <>
              <FormAlert
                type="info"
                message={tr(
                  "L'avis reste visible jusqu'à la décision de notre équipe de modération.",
                  'The review remains visible until our moderation team has made a decision.'
                )}
              />
              <FormField label={tr('Pourquoi signaler cet avis ?', 'Why are you reporting this review?')} error={erreur} hint={tr('Facultatif.', 'Optional.')}>
                <FormInput
                  {...clavier.champ('texte', { multiligne: true })}
                  value={texte}
                  onChangeText={(v) => {
                    setTexte(v);
                    if (erreur) setErreur('');
                  }}
                  placeholder={tr(
                    "ex : faux avis, propos injurieux, je n'ai jamais travaillé pour cette personne…",
                    'e.g. fake review, offensive language, I never worked for this person…'
                  )}
                  maxLength={max}
                  error={!!erreur}
                  testID={`champ-motif-${avis.id_avis}`}
                />
              </FormField>
            </>
          )}
        </>
      )}
      {clavier.espaceClavier}
    </FormScreen>
  );
}

const s = StyleSheet.create({
  haut: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: FORM_COLORS.espace,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexte: { color: FORM_COLORS.primary, fontWeight: '700', fontSize: 16 },
  auteur: { fontWeight: '700', color: FORM_COLORS.text, fontSize: 15 },
  noteLigne: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  date: { color: FORM_COLORS.muted, fontSize: 12 },
  commentaire: { color: FORM_COLORS.text, fontSize: 14, lineHeight: 20, marginTop: 10 },
  reponse: { flexDirection: 'row', gap: 6, marginTop: 10 },
  reponseTexte: { flex: 1, color: FORM_COLORS.muted, fontSize: 13, lineHeight: 18 },
});
