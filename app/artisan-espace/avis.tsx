import { alerterErreur, alerterReponse, confirmer, toastSucces } from '@/components/artisan-espace/erreurs';
import { formaterDate, route } from '@/components/artisan-espace/format';
import { memoriserAvis, prendreAvisModifie } from '@/components/artisan-espace/memoire';
import { COULEURS } from '@/components/artisan-espace/theme';
import { Badge, Bouton, Carte, Chargement, EcranEspace, EtatVide, Etoiles, Segmente } from '@/components/artisan-espace/ui';
import useArtisanGuard from '@/hooks/useArtisanGuard';
import { useLangue } from '@/i18n';
import { listerAvis, listerCommentaires, masquerCommentaire, type CommentaireArtisan } from '@/services/artisanEspace';
import type { Avis } from '@/types/artisan';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

type Onglet = 'avis' | 'commentaires';
type Liste<T> = { elements: T[]; page: number; derniere: number; total: number };

const STATUTS_AVIS = {
  publie: { fr: 'Publié', en: 'Published', couleur: COULEURS.succes, icone: 'checkmark-circle' as const },
  signale: { fr: 'Signalé', en: 'Reported', couleur: COULEURS.avertissement, icone: 'flag' as const },
  masque: { fr: 'Masqué', en: 'Hidden', couleur: COULEURS.texteDoux, icone: 'eye-off' as const },
};

function CarteAvis({ avis, onRepondre, onSignaler }: { avis: Avis; onRepondre: () => void; onSignaler: () => void }) {
  const { tr, langue } = useLangue();
  const statut = avis.statut ? STATUTS_AVIS[avis.statut] : null;
  return (
    <Carte>
      <View style={s.avisHaut}>
        <View style={s.avatar}>
          <Text style={s.avatarTexte}>{(avis.nom_auteur || '?').trim().charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.auteur}>{avis.nom_auteur}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
            <Etoiles note={avis.note} />
            <Text style={s.date}>{formaterDate(avis.created_at, langue)}</Text>
          </View>
        </View>
        {statut && avis.statut !== 'publie' && <Badge texte={tr(statut.fr, statut.en)} icone={statut.icone} couleur={statut.couleur} />}
      </View>
      <Text style={s.commentaire}>{avis.commentaire}</Text>

      {!!avis.reponse && (
        <View style={s.reponse}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="return-down-forward" size={15} color={COULEURS.primaire} />
            <Text style={s.reponseTitre}>{tr('Votre réponse', 'Your reply')}</Text>
            {!!avis.reponse_at && <Text style={s.date}>· {formaterDate(avis.reponse_at, langue)}</Text>}
          </View>
          <Text style={s.reponseTexte}>{avis.reponse}</Text>
        </View>
      )}

      <View style={s.actions}>
        <Bouton
          titre={avis.reponse ? tr('Modifier la réponse', 'Edit reply') : tr('Répondre', 'Reply')}
          icone="chatbubble-ellipses-outline"
          petit
          variante="secondaire"
          onPress={onRepondre}
          style={{ flex: 1.4 }}
          testID={`bouton-repondre-${avis.id_avis}`}
        />
        {avis.statut !== 'signale' && (
          <Bouton
            titre={tr('Signaler', 'Report')}
            icone="flag-outline"
            petit
            variante="danger"
            onPress={onSignaler}
            style={{ flex: 1 }}
            testID={`bouton-signaler-${avis.id_avis}`}
          />
        )}
      </View>
    </Carte>
  );
}

function CarteCommentaire({ commentaire, onMasquer, masquage }: { commentaire: CommentaireArtisan; onMasquer: () => void; masquage: boolean }) {
  const { tr, langue } = useLangue();
  const masque = commentaire.statut === 'masque';
  return (
    <Carte style={masque ? { opacity: 0.6 } : undefined}>
      <View style={s.avisHaut}>
        <View style={[s.avatar, { backgroundColor: COULEURS.accentPale }]}>
          <Text style={[s.avatarTexte, { color: COULEURS.accent }]}>{(commentaire.nom_auteur || '?').trim().charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.auteur}>{commentaire.nom_auteur}</Text>
          <Text style={s.date}>{formaterDate(commentaire.created_at, langue)}</Text>
        </View>
        {masque && <Badge texte={tr('Masqué', 'Hidden')} icone="eye-off" couleur={COULEURS.texteDoux} />}
      </View>
      {!!commentaire.realisation?.titre && (
        <View style={s.realisation}>
          <Ionicons name="images-outline" size={13} color={COULEURS.primaireClair} />
          <Text style={s.realisationTexte} numberOfLines={1}>
            {commentaire.realisation.titre}
          </Text>
        </View>
      )}
      <Text style={s.commentaire}>{commentaire.contenu}</Text>
      {!masque && (
        <View style={s.actions}>
          <Bouton
            titre={tr('Masquer ce commentaire', 'Hide this comment')}
            icone="eye-off-outline"
            petit
            variante="danger"
            onPress={onMasquer}
            chargement={masquage}
            style={{ flex: 1 }}
            testID={`bouton-masquer-${commentaire.id_commentaire}`}
          />
        </View>
      )}
    </Carte>
  );
}

const listeVide = <T,>(): Liste<T> => ({ elements: [], page: 0, derniere: 1, total: 0 });

export default function AvisEtCommentaires() {
  const router = useRouter();
  const { tr } = useLangue();
  const { autorise } = useArtisanGuard();
  const params = useLocalSearchParams<{ onglet?: string }>();
  const [onglet, setOnglet] = useState<Onglet>(params.onglet === 'commentaires' ? 'commentaires' : 'avis');
  const [avis, setAvis] = useState<Liste<Avis> | null>(null);
  const [commentaires, setCommentaires] = useState<Liste<CommentaireArtisan> | null>(null);
  const [chargementPlus, setChargementPlus] = useState(false);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [masquage, setMasquage] = useState<number | null>(null);

  const chargerAvis = useCallback(async (page = 1) => {
    try {
      const res = await listerAvis(page);
      if (res.status < 400 && res.data?.error === 0) {
        const meta = res.data.meta;
        const donnees = res.data.data ?? [];
        setAvis((p) => ({
          elements: page === 1 ? donnees : [...(p?.elements ?? []), ...donnees],
          page: meta?.current_page ?? page,
          derniere: meta?.last_page ?? page,
          total: meta?.total ?? donnees.length,
        }));
      } else {
        alerterReponse(res, tr('Chargement impossible', 'Unable to load'));
        setAvis((p) => p ?? listeVide());
      }
    } catch (e) {
      alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
      setAvis((p) => p ?? listeVide());
    }
  }, [tr]);

  const chargerCommentaires = useCallback(async (page = 1) => {
    try {
      const res = await listerCommentaires(page);
      if (res.status < 400 && res.data?.error === 0) {
        const meta = res.data.meta;
        const donnees = res.data.data ?? [];
        setCommentaires((p) => ({
          elements: page === 1 ? donnees : [...(p?.elements ?? []), ...donnees],
          page: meta?.current_page ?? page,
          derniere: meta?.last_page ?? page,
          total: meta?.total ?? donnees.length,
        }));
      } else {
        alerterReponse(res, tr('Chargement impossible', 'Unable to load'));
        setCommentaires((p) => p ?? listeVide());
      }
    } catch (e) {
      alerterErreur(e, tr('Chargement impossible', 'Unable to load'));
      setCommentaires((p) => p ?? listeVide());
    }
  }, [tr]);

  useEffect(() => {
    if (!autorise) return;
    if (onglet === 'avis' && !avis) chargerAvis(1);
    if (onglet === 'commentaires' && !commentaires) chargerCommentaires(1);
  }, [autorise, onglet, avis, commentaires, chargerAvis, chargerCommentaires]);

  // Retour de l'écran de réponse / signalement : l'avis modifié est mis à jour sans tout recharger.
  useFocusEffect(
    useCallback(() => {
      const maj = prendreAvisModifie();
      if (maj) {
        setAvis((p) => (p ? { ...p, elements: p.elements.map((x) => (x.id_avis === maj.id_avis ? { ...x, ...maj } : x)) } : p));
      }
    }, [])
  );

  const ouvrirReponse = (a: Avis, mode: 'repondre' | 'signaler') => {
    memoriserAvis(a);
    router.push(route(`/artisan-espace/avis-reponse?id=${a.id_avis}&mode=${mode}`));
  };

  const rafraichir = async () => {
    setRafraichissement(true);
    if (onglet === 'avis') await chargerAvis(1);
    else await chargerCommentaires(1);
    setRafraichissement(false);
  };

  const plus = async () => {
    setChargementPlus(true);
    if (onglet === 'avis' && avis) await chargerAvis(avis.page + 1);
    if (onglet === 'commentaires' && commentaires) await chargerCommentaires(commentaires.page + 1);
    setChargementPlus(false);
  };

  const masquer = async (c: CommentaireArtisan) => {
    const ok = await confirmer(
      tr('Masquer le commentaire', 'Hide comment'),
      tr('Ce commentaire ne sera plus visible sur votre profil public.', 'This comment will no longer be visible on your public profile.'),
      tr('Masquer', 'Hide')
    );
    if (!ok) return;
    setMasquage(c.id_commentaire);
    try {
      const res = await masquerCommentaire(c.id_commentaire);
      if (res.status < 400 && res.data?.error === 0) {
        setCommentaires((p) =>
          p ? { ...p, elements: p.elements.map((x) => (x.id_commentaire === c.id_commentaire ? { ...x, statut: 'masque' } : x)) } : p
        );
        toastSucces(tr('Commentaire masqué', 'Comment hidden'));
      } else alerterReponse(res, tr('Action impossible', 'Action failed'));
    } catch (e) {
      alerterErreur(e, tr('Action impossible', 'Action failed'));
    } finally {
      setMasquage(null);
    }
  };

  const liste = onglet === 'avis' ? avis : commentaires;

  return (
    <EcranEspace titre={tr('Avis & commentaires', 'Reviews & comments')} sousTitre={tr('Votre réputation en ligne', 'Your online reputation')}>
      <View style={s.onglets}>
        <Segmente<Onglet>
          valeur={onglet}
          onChange={setOnglet}
          testIDPrefixe="onglet"
          options={[
            { valeur: 'avis', libelle: `${tr('Avis', 'Reviews')}${avis ? ` (${avis.total})` : ''}`, icone: 'star-outline' },
            {
              valeur: 'commentaires',
              libelle: `${tr('Commentaires', 'Comments')}${commentaires ? ` (${commentaires.total})` : ''}`,
              icone: 'chatbubbles-outline',
            },
          ]}
        />
      </View>
      {!autorise || !liste ? (
        <Chargement />
      ) : (
        <ScrollView
          contentContainerStyle={s.contenu}
          refreshControl={<RefreshControl refreshing={rafraichissement} onRefresh={rafraichir} colors={[COULEURS.primaire]} tintColor={COULEURS.primaire} />}
        >
          {onglet === 'avis' && avis && (
            <>
              {avis.elements.length === 0 ? (
                <EtatVide
                  icone="star-outline"
                  titre={tr("Aucun avis pour l'instant", 'No reviews yet')}
                  texte={tr(
                    "Invitez vos clients satisfaits à laisser un avis sur votre profil public : c'est gratuit et très efficace.",
                    'Invite your satisfied clients to leave a review on your public profile: it is free and very effective.'
                  )}
                />
              ) : (
                avis.elements.map((a) => (
                  <CarteAvis key={a.id_avis} avis={a} onRepondre={() => ouvrirReponse(a, 'repondre')} onSignaler={() => ouvrirReponse(a, 'signaler')} />
                ))
              )}
            </>
          )}

          {onglet === 'commentaires' && commentaires && (
            <>
              {commentaires.elements.length === 0 ? (
                <EtatVide
                  icone="chatbubbles-outline"
                  titre={tr('Aucun commentaire', 'No comments')}
                  texte={tr(
                    'Les visiteurs peuvent commenter vos réalisations. Leurs messages apparaîtront ici.',
                    'Visitors can comment on your projects. Their messages will appear here.'
                  )}
                />
              ) : (
                commentaires.elements.map((c) => (
                  <CarteCommentaire key={c.id_commentaire} commentaire={c} onMasquer={() => masquer(c)} masquage={masquage === c.id_commentaire} />
                ))
              )}
            </>
          )}

          {liste.page < liste.derniere && (
            <Bouton titre={tr('Afficher plus', 'Show more')} icone="chevron-down" variante="secondaire" onPress={plus} chargement={chargementPlus} />
          )}
        </ScrollView>
      )}
    </EcranEspace>
  );
}

const s = StyleSheet.create({
  onglets: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  contenu: { padding: 16, paddingBottom: 48 },
  avisHaut: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COULEURS.primairePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexte: { color: COULEURS.primaire, fontWeight: '900', fontSize: 17 },
  auteur: { fontWeight: '800', color: COULEURS.texte, fontSize: 15 },
  date: { color: COULEURS.texteTresDoux, fontSize: 12 },
  commentaire: { color: COULEURS.texte, fontSize: 14.5, lineHeight: 21, marginTop: 10 },
  reponse: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: COULEURS.primairePale },
  reponseTitre: { fontWeight: '800', color: COULEURS.primaire, fontSize: 13 },
  reponseTexte: { color: COULEURS.texte, marginTop: 5, fontSize: 13.5, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  realisation: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  realisationTexte: { color: COULEURS.primaireClair, fontWeight: '700', fontSize: 12.5, flex: 1 },
});
