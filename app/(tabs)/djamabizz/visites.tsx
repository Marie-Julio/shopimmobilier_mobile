import { FORM_COLORS, FormScreen } from '@/components/form';
import useDjamabizzGuard, { useEspaceOngletsDjamabizz } from '@/hooks/useDjamabizzGuard';
import { useLangue } from '@/i18n';
import api, { getResource } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { jwtDecode } from 'jwt-decode';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

type Texte = { fr: string; en: string };

// Les clés (statuts, types) viennent de l'API et ne sont pas traduites : seuls les libellés le sont.
const STATUT_INFO: Record<string, { label: Texte; color: string }> = {
  nouveau: { label: { fr: 'Nouveau', en: 'New' }, color: '#0d6efd' },
  en_cours: { label: { fr: 'En cours', en: 'In progress' }, color: '#f59e0b' },
  traite: { label: { fr: 'Traité', en: 'Handled' }, color: '#16a34a' },
  ignore: { label: { fr: 'Ignoré', en: 'Ignored' }, color: '#94a3b8' },
};

const TYPE_LABELS: Record<string, Texte> = {
  visite: { fr: 'Demande de visite', en: 'Visit request' },
  information: { fr: "Demande d'information", en: 'Information request' },
  devis: { fr: 'Demande de devis', en: 'Quote request' },
  autre: { fr: 'Autre', en: 'Other' },
};

const FILTRES: { value: string; label: Texte }[] = [
  { value: '', label: { fr: 'Toutes', en: 'All' } },
  { value: 'nouveau', label: { fr: 'Nouvelles', en: 'New' } },
  { value: 'en_cours', label: { fr: 'En cours', en: 'In progress' } },
  { value: 'traite', label: { fr: 'Traitées', en: 'Handled' } },
];

export default function Visites() {
  // ── Garde d'accès ────────────────────────────────────────────────────────
  // Seuls les comptes djamabizz peuvent rester sur cet écran. Tout autre
  // compte est déconnecté automatiquement et renvoyé vers la connexion.
  useDjamabizzGuard();

  const router = useRouter();
  const { tr, langue, locale } = useLangue();
  const onglets = useEspaceOngletsDjamabizz();
  const [idAgent, setIdAgent] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [demandes, setDemandes] = useState<any[]>([]);
  const [filtre, setFiltre] = useState('');
  const derniereRequete = useRef(0);

  const init = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        router.replace('/djamabizz?view=login');
        return;
      }
      const decoded: any = jwtDecode(token);
      const agentRes = await getResource(`/agents-utilisateur/${decoded.id_utilisateur}`);
      const agentId = agentRes.data.id_agent;
      setIdAgent(agentId);
      await fetchDemandes(agentId);
    } catch (error) {
      console.error('Erreur init visites:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDemandes = async (agentId: number, statut = filtre) => {
    const requete = ++derniereRequete.current;
    try {
      const url = statut
        ? `/agents/${agentId}/contacts?statut=${statut}`
        : `/agents/${agentId}/contacts`;
      const res = await getResource(url);
      // Ignore la réponse d'un onglet quitté entre-temps.
      if (requete !== derniereRequete.current) return;
      const liste: any[] = res?.data?.data || [];
      // Filtré aussi ici : un serveur pas encore mis à jour ignore ?statut.
      setDemandes(statut ? liste.filter((d) => d.statut === statut) : liste);
    } catch (error) {
      console.error('Erreur chargement visites:', error);
    }
  };

  useEffect(() => { init(); }, []);
  useEffect(() => { if (idAgent) fetchDemandes(idAgent, filtre); }, [filtre]);

  const onRefresh = async () => {
    if (!idAgent) return;
    setRefreshing(true);
    await fetchDemandes(idAgent, filtre);
    setRefreshing(false);
  };

  const changerStatut = async (id: number, statut: string) => {
    try {
      const reponse = await api.patch(`/contacts-status/${id}`, { statut });
      if (reponse.status >= 400) {
        const details = reponse.data?.errors
          ? Object.values(reponse.data.errors as Record<string, string[]>).flat().join('\n')
          : reponse.data?.message;
        showAlert(
          tr('Erreur', 'Error'),
          details || tr(`Changement refusé (code ${reponse.status}).`, `Change rejected (code ${reponse.status}).`)
        );
        return;
      }
      if (idAgent) fetchDemandes(idAgent, filtre);
    } catch (error: any) {
      const messageServeur = error?.response?.data?.message
        || (error?.response?.status
          ? tr(`Changement refusé (code ${error.response.status}).`, `Change rejected (code ${error.response.status}).`)
          : null);
      showAlert(
        tr('Erreur', 'Error'),
        messageServeur || tr('Impossible de mettre à jour le statut. Vérifiez votre connexion.', 'Unable to update the status. Check your connection.')
      );
      console.error('statut demande', error?.response?.status, error?.response?.data);
    }
  };

  // En-tête bleu de FormScreen (comme le reste de l'app) ; filtres et liste sur le fond bleu clair de l'espace.
  return (
    <View style={{ flex: 1 }} onLayout={onglets.onLayout}>
      <FormScreen
        title={tr('Demandes de visite', 'Visit requests')}
        leftIcon="back"
        fallbackHref="/djamabizz/dashboard"
        variant="espace"
        scroll={false}
      >
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color="#065483" />
            <Text style={{ marginTop: 12, color: '#64748b' }}>{tr('Chargement des demandes...', 'Loading requests...')}</Text>
          </View>
        ) : (
          <>
            <View style={s.filtres}>
              {FILTRES.map((f) => (
                <TouchableOpacity
                  key={f.value}
                  style={[s.filtreChip, filtre === f.value && s.filtreChipActive]}
                  onPress={() => setFiltre(f.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filtre === f.value }}
                >
                  <Text style={[s.filtreChipText, filtre === f.value && s.filtreChipTextActive]}>{f.label[langue]}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <FlatList
              data={demandes}
              keyExtractor={(item) => String(item.id_contact)}
              contentContainerStyle={{ padding: 16, paddingBottom: 40 + onglets.recouvrement }}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
              ListEmptyComponent={
                <View style={{ alignItems: 'center', marginTop: 60 }}>
                  <Ionicons name="calendar-outline" size={40} color="#cbd5e1" />
                  <Text style={{ color: '#94a3b8', marginTop: 10, textAlign: 'center', paddingHorizontal: 30 }}>
                    {tr(
                      "Aucune demande de visite pour l'instant. Elles apparaîtront ici dès qu'un visiteur s'intéressera à l'une de vos propriétés.",
                      'No visit requests yet. They will appear here as soon as a visitor shows interest in one of your properties.'
                    )}
                  </Text>
                </View>
              }
              renderItem={({ item }) => (
                <View style={s.card}>
                  <View style={s.cardTop}>
                    <Text style={s.typeLabel}>{TYPE_LABELS[item.type]?.[langue] || item.type}</Text>
                    <View style={[s.badge, { backgroundColor: (STATUT_INFO[item.statut]?.color || '#94a3b8') + '22' }]}>
                      <Text style={[s.badgeText, { color: STATUT_INFO[item.statut]?.color || '#94a3b8' }]}>
                        {STATUT_INFO[item.statut]?.label[langue] || item.statut}
                      </Text>
                    </View>
                  </View>

                  <Text style={s.nom}>{item.nom}</Text>
                  <Text style={s.contactInfo}>{item.email}</Text>
                  {item.telephone ? <Text style={s.contactInfo}>{item.telephone}</Text> : null}
                  {item.propriete ? (
                    <Text style={s.propriete} numberOfLines={1}>
                      <Ionicons name="home-outline" size={13} /> {item.propriete.titre}
                    </Text>
                  ) : null}

                  <Text style={s.message}>{item.message}</Text>

                  <Text style={s.date}>
                    {new Date(item.created_at).toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </Text>

                  <View style={s.actions}>
                    {item.statut !== 'traite' && (
                      <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#16a34a' }]} onPress={() => changerStatut(item.id_contact, 'traite')}>
                        <Text style={s.actionBtnText}>{tr('Marquer traité', 'Mark as handled')}</Text>
                      </TouchableOpacity>
                    )}
                    {item.statut === 'nouveau' && (
                      <TouchableOpacity style={[s.actionBtn, s.actionBtnOutline]} onPress={() => changerStatut(item.id_contact, 'en_cours')}>
                        <Text style={s.actionBtnOutlineText}>{tr('En cours', 'In progress')}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
            />
          </>
        )}
      </FormScreen>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Filtres directement sur le fond bleu clair (pas de bandeau blanc).
  filtres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 },
  filtreChip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff',
    borderWidth: 1, borderColor: '#d7e2ec',
  },
  filtreChipActive: { backgroundColor: FORM_COLORS.primary, borderColor: FORM_COLORS.primary },
  filtreChipText: { fontSize: 12.5, color: '#475569', fontWeight: '600' },
  filtreChipTextActive: { color: '#fff' },
  card: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  typeLabel: { fontSize: 12, fontWeight: '700', color: '#065483' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  nom: { fontSize: 15.5, fontWeight: '800', color: '#0f172a', marginBottom: 2 },
  contactInfo: { fontSize: 13, color: '#64748b' },
  propriete: { fontSize: 13, color: '#334155', marginTop: 6, fontWeight: '600' },
  message: { fontSize: 13.5, color: '#334155', marginTop: 8, lineHeight: 19 },
  date: { fontSize: 11.5, color: '#94a3b8', marginTop: 10 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 12.5 },
  actionBtnOutline: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#e2e8f0' },
  actionBtnOutlineText: { color: '#475569', fontWeight: '700', fontSize: 12.5 },
});
