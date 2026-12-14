import ArtisanCard from '@/components/artisans/ArtisanCard';
import GardeConnexion from '@/components/compte/GardeConnexion';
import { COULEURS_COMPTE, messageErreur } from '@/components/compte/outils';
import { Carte, EtatVide } from '@/components/compte/ui';
import FavoriBouton, { chargerIdsFavoris } from '@/components/favoris/FavoriBouton';
import { FORM_COLORS, FormButton, FormScreen, FormSegmented } from '@/components/form';
import { rafraichirSession } from '@/hooks/useSession';
import { useLangue } from '@/i18n';
import { estOk, formatPrix, getMesFavoris } from '@/services/abonnements';
import type { FavorisRegroupes } from '@/types/abonnement';
import { urlStockage } from '@/utils/stockage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

type Onglet = 'proprietes' | 'artisans' | 'agents';

const IMAGE_BIEN = require('@/assets/images/default-property.jpg');
const IMAGE_AGENT = require('@/assets/images/default-agent.jpg');

interface ProprieteFavorite {
  id_propriete: number;
  titre: string;
  prix: number;
  devise?: string | null;
  ville?: string | null;
  quartier?: string | null;
  type?: string | null;
  operation?: string | null;
  image?: string | null;
  statut?: string | null;
}

interface AgentFavori {
  id_agent: number;
  nom?: string | null;
  prenom?: string | null;
  photo_profil?: string | null;
  titre?: string | null;
  note_moyenne?: number | null;
  nombre_avis?: number | null;
  verifie?: boolean;
}

const OPERATIONS: Record<string, { fr: string; en: string }> = {
  vente: { fr: 'À vendre', en: 'For sale' },
  location: { fr: 'À louer', en: 'For rent' },
};

function CartePropriete({ p }: { p: ProprieteFavorite }) {
  const { tr } = useLangue();
  const image = urlStockage(p.image);
  const lieu = [p.quartier, p.ville].filter(Boolean).join(', ');
  const operation = p.operation ? OPERATIONS[p.operation] : undefined;
  return (
    <Carte style={s.bien} onPress={() => router.push(`/property/${p.id_propriete}` as Href)} testID={`favori-propriete-carte-${p.id_propriete}`}>
      <Image source={image ? { uri: image } : IMAGE_BIEN} placeholder={IMAGE_BIEN} style={s.bienImage} contentFit="cover" transition={150} />
      <View style={s.bienCorps}>
        {p.operation ? <Text style={s.bienOperation}>{operation ? tr(operation.fr, operation.en) : p.operation}</Text> : null}
        <Text style={s.bienTitre} numberOfLines={2}>{p.titre}</Text>
        {lieu ? (
          <View style={s.bienLieu}>
            <Ionicons name="location-sharp" size={12} color={COULEURS_COMPTE.accent} />
            <Text style={s.bienLieuTexte} numberOfLines={1}>{lieu}</Text>
          </View>
        ) : null}
        <Text style={s.bienPrix}>{formatPrix(p.prix, p.devise || 'GNF')}</Text>
      </View>
      <View style={s.coeur}>
        <FavoriBouton type="propriete" id={p.id_propriete} />
      </View>
    </Carte>
  );
}

function CarteAgent({ a }: { a: AgentFavori }) {
  const { tr, langue } = useLangue();
  const photo = urlStockage(a.photo_profil);
  const nom = [a.prenom, a.nom].filter(Boolean).join(' ') || tr('Agent', 'Agent');
  const note = (Number(a.note_moyenne) || 0).toFixed(1);
  const nbAvis = Number(a.nombre_avis) || 0;
  return (
    <Carte style={s.agent} onPress={() => router.push(`/agent/${a.id_agent}` as Href)} testID={`favori-agent-carte-${a.id_agent}`}>
      <Image source={photo ? { uri: photo } : IMAGE_AGENT} placeholder={IMAGE_AGENT} style={s.agentPhoto} contentFit="cover" transition={150} />
      <View style={{ flex: 1 }}>
        <View style={s.nomLigne}>
          <Text style={s.agentNom} numberOfLines={1}>{nom}</Text>
          {a.verifie ? <Ionicons name="checkmark-circle" size={15} color={COULEURS_COMPTE.primaire} /> : null}
        </View>
        <Text style={s.agentTitre} numberOfLines={1}>{a.titre || tr('Agent immobilier', 'Real estate agent')}</Text>
        <View style={s.note}>
          <Ionicons name="star" size={13} color={COULEURS_COMPTE.accent} />
          <Text style={s.noteTexte}>
            {langue === 'en' ? note : note.replace('.', ',')}
            <Text style={{ color: FORM_COLORS.muted, fontWeight: '500' }}>
              {tr(` (${nbAvis} avis)`, ` (${nbAvis} review${nbAvis > 1 ? 's' : ''})`)}
            </Text>
          </Text>
        </View>
      </View>
      <FavoriBouton type="agent" id={a.id_agent} />
    </Carte>
  );
}

function ListeFavoris() {
  const { tr } = useLangue();
  const params = useLocalSearchParams<{ onglet?: string }>();
  const [onglet, setOnglet] = useState<Onglet>(
    params.onglet === 'artisans' || params.onglet === 'agents' ? params.onglet : 'proprietes'
  );
  const [favoris, setFavoris] = useState<FavorisRegroupes | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [actualisation, setActualisation] = useState(false);
  const { width } = useWindowDimensions();
  // Cartes artisans sur 2 colonnes (marges de 16, écart de 12).
  const largeurCarte = Math.floor((width - 32 - 12) / 2);

  const charger = useCallback(async () => {
    try {
      const res = await getMesFavoris();
      if (estOk(res)) {
        setErreur(null);
        setFavoris(res.data.data);
      } else {
        if (res.status === 401) rafraichirSession();
        setErreur(messageErreur(res, tr('Impossible de charger vos favoris.', 'Unable to load your favourites.')));
      }
    } catch (e) {
      setErreur(messageErreur(e, tr('Impossible de charger vos favoris.', 'Unable to load your favourites.')));
    }
  }, [tr]);

  useFocusEffect(
    useCallback(() => {
      charger();
      chargerIdsFavoris(true);
    }, [charger])
  );

  const actualiser = async () => {
    setActualisation(true);
    await Promise.all([charger(), chargerIdsFavoris(true)]);
    setActualisation(false);
  };

  const proprietes = (favoris?.proprietes ?? []) as ProprieteFavorite[];
  const artisans = favoris?.artisans ?? [];
  const agents = (favoris?.agents ?? []) as AgentFavori[];
  const nombres = { proprietes: proprietes.length, artisans: artisans.length, agents: agents.length };

  const vide = (titre: string, texte: string, libelle: string, chemin: string) => (
    <EtatVide
      icone="heart-outline"
      titre={titre}
      texte={texte}
      action={<FormButton title={libelle} icon="search" onPress={() => router.push(chemin as Href)} />}
    />
  );

  return (
    <FormScreen
      title={tr('Mes favoris', 'My favourites')}
      leftIcon="back"
      fallbackHref={'/compte' as Href}
      variant="list"
      scroll={false}
      headerExtra={
        <FormSegmented<Onglet>
          value={onglet}
          onChange={setOnglet}
          options={[
            { value: 'proprietes', label: tr(`Biens (${nombres.proprietes})`, `Properties (${nombres.proprietes})`) },
            { value: 'artisans', label: tr(`Artisans (${nombres.artisans})`, `Tradespeople (${nombres.artisans})`) },
            { value: 'agents', label: tr(`Agents (${nombres.agents})`, `Agents (${nombres.agents})`) },
          ]}
        />
      }
    >
      {!favoris && !erreur ? (
        <ActivityIndicator size="large" color={COULEURS_COMPTE.primaire} style={{ marginTop: 60 }} />
      ) : (
        <ScrollView
          contentContainerStyle={s.liste}
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={actualiser} colors={[COULEURS_COMPTE.primaire]} tintColor={COULEURS_COMPTE.primaire} />}
          testID="liste-favoris"
        >
          {erreur && !favoris ? (
            <EtatVide
              icone="cloud-offline-outline"
              titre={tr('Chargement impossible', 'Unable to load')}
              texte={erreur}
              action={<FormButton title={tr('Réessayer', 'Try again')} onPress={charger} />}
            />
          ) : null}

          {favoris && onglet === 'proprietes'
            ? proprietes.length
              ? proprietes.map((p) => <CartePropriete key={p.id_propriete} p={p} />)
              : vide(
                  tr('Aucun bien favori', 'No favourite properties'),
                  tr('Touchez ♥ sur une annonce pour la retrouver ici.', 'Tap ♥ on a listing to find it here.'),
                  tr('Voir les propriétés', 'View properties'),
                  '/property'
                )
            : null}

          {favoris && onglet === 'artisans'
            ? artisans.length
              ? (
                <View style={s.grilleArtisans}>
                  {artisans.map((a) => (
                    <ArtisanCard
                      key={a.id_artisan}
                      artisan={a}
                      largeur={largeurCarte}
                      onPress={() => router.push(`/artisans/${a.slug}` as Href)}
                    />
                  ))}
                </View>
              )
              : vide(
                  tr('Aucun artisan favori', 'No favourite tradespeople'),
                  tr('Touchez ♥ sur la fiche d’un artisan pour le retrouver ici.', 'Tap ♥ on a tradesperson’s profile to find them here.'),
                  tr('Trouver un artisan', 'Find a tradesperson'),
                  '/artisans'
                )
            : null}

          {favoris && onglet === 'agents'
            ? agents.length
              ? agents.map((a) => <CarteAgent key={a.id_agent} a={a} />)
              : vide(
                  tr('Aucun agent favori', 'No favourite agents'),
                  tr('Touchez ♥ sur le profil d’un agent pour le retrouver ici.', 'Tap ♥ on an agent’s profile to find them here.'),
                  tr('Voir les agents', 'View agents'),
                  '/agent'
                )
            : null}

          {favoris && nombres[onglet] > 0 ? (
            <Text style={s.astuce}>
              {tr(
                'Touchez ♥ pour retirer un favori. La liste se met à jour à votre prochain passage.',
                'Tap ♥ to remove a favourite. The list updates on your next visit.'
              )}
            </Text>
          ) : null}
        </ScrollView>
      )}
    </FormScreen>
  );
}

export default function MesFavoris() {
  const { tr } = useLangue();
  return (
    <GardeConnexion
      titre={tr('Mes favoris', 'My favourites')}
      message={tr('Connectez-vous pour enregistrer et retrouver vos favoris.', 'Sign in to save and find your favourites.')}
    >
      <ListeFavoris />
    </GardeConnexion>
  );
}

const s = StyleSheet.create({
  liste: { padding: 16, paddingBottom: 40 },
  grilleArtisans: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  bien: { flexDirection: 'row', padding: 0, overflow: 'hidden' },
  bienImage: { width: 112, minHeight: 112, alignSelf: 'stretch' },
  bienCorps: { flex: 1, padding: 12, paddingRight: 40, gap: 3 },
  bienOperation: { fontSize: 11, fontWeight: '800', color: COULEURS_COMPTE.primaire, textTransform: 'uppercase', letterSpacing: 0.5 },
  bienTitre: { fontSize: 14.5, fontWeight: '700', color: FORM_COLORS.text },
  bienLieu: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  bienLieuTexte: { fontSize: 12, color: FORM_COLORS.muted, flexShrink: 1 },
  bienPrix: { fontSize: 15, fontWeight: '800', color: FORM_COLORS.text, marginTop: 4 },
  coeur: { position: 'absolute', top: 10, right: 10 },
  agent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  agentPhoto: { width: 56, height: 56, borderRadius: 28 },
  nomLigne: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  agentNom: { fontSize: 15, fontWeight: '700', color: FORM_COLORS.text, flexShrink: 1 },
  agentTitre: { fontSize: 12.5, color: FORM_COLORS.muted, marginTop: 2 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  noteTexte: { fontSize: 12.5, fontWeight: '700', color: FORM_COLORS.text },
  astuce: { fontSize: 12, color: FORM_COLORS.muted, textAlign: 'center', marginTop: 8 },
});
