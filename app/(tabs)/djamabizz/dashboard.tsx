import { FORM_COLORS } from '@/components/form';
import useDjamabizzGuard from '@/hooks/useDjamabizzGuard';
import { useFormulaireClavier } from '@/hooks/useFormulaireClavier';
import { trad, useLangue } from '@/i18n';
import { deleteResource, getResource, postResource } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { lienAvisAgent } from '@/utils/lienAvis';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { jwtDecode } from 'jwt-decode';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const apiUrl = process.env.EXPO_PUBLIC_STORAGE_URL || process.env.EXPO_PUBLIC_API_URI_BASE;

// Libellés affichés des valeurs envoyées à l'API (statut, type, opération).
type Libelle = { fr: string; en: string };
const STATUTS: Record<string, Libelle> = {
  disponible: { fr: 'Disponible', en: 'Available' },
  reserve: { fr: 'Réservé', en: 'Reserved' },
  vendu: { fr: 'Vendu', en: 'Sold' },
  loue: { fr: 'Loué', en: 'Rented' },
  archived: { fr: 'Archivé', en: 'Archived' },
};
const TYPES: Record<string, Libelle> = {
  appartement: { fr: 'Appartement', en: 'Apartment' },
  maison: { fr: 'Maison', en: 'House' },
  terrain: { fr: 'Terrain', en: 'Land' },
  commerce: { fr: 'Commerce', en: 'Retail space' },
  bureau: { fr: 'Bureau', en: 'Office' },
};
const OPERATIONS: Record<string, Libelle> = {
  vente: { fr: 'Vente', en: 'Sale' },
  location: { fr: 'Location', en: 'Rent' },
  location_saisonniere: { fr: 'Location saisonnière', en: 'Holiday rental' },
};

export default function Dashboard() {
  // ── Garde d'accès ────────────────────────────────────────────────────────
  // Seuls les comptes djamabizz peuvent rester sur cet écran. Tout autre
  // compte est déconnecté automatiquement et renvoyé vers la connexion.
  useDjamabizzGuard();

  const router = useRouter();
  const { tr, locale } = useLangue();
  const insets = useSafeAreaInsets();
  // Barre d'état claire (sur l'en-tête bleu) uniquement quand l'écran est affiché.
  const actif = useIsFocused();
  const libelle = (liste: Record<string, Libelle>, valeur: string) =>
    liste[valeur] ? tr(liste[valeur].fr, liste[valeur].en) : valeur;

  // États
  const [properties, setProperties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [idAgent, setIdAgent] = useState<number | null>(null);
  const [agentVerifie, setAgentVerifie] = useState(true);
  const [userInfo, setUserInfo] = useState<any>(null);
  const [wallet, setWallet] = useState<{ solde: number; devise: string; peut_retirer: boolean } | null>(null);

  // Recherche et filtres
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    statut: '',
    type: '',
    operation: '',
    ville: '',
    prix_min: '',
    prix_max: '',
  });
  const [showFilterModal, setShowFilterModal] = useState(false);

  // La fenêtre des filtres remonte au-dessus du clavier.
  const clavierFiltres = useFormulaireClavier(['ville', 'prix_min', 'prix_max'], { modal: true });

  // États pour la suppression
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [propertyToDelete, setPropertyToDelete] = useState<any>(null);

  // Initialisation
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
      setAgentVerifie(Boolean(agentRes.data.verifie));

      const userRes = await getResource(`/me?id=${decoded.id_utilisateur}`);
      if (userRes.data) {
        setUserInfo(userRes.data);
      }

      await fetchProperties(agentId);
      fetchWallet(agentId);
    } catch (error) {
      console.error('Erreur init:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchWallet = async (agentId: number) => {
    try {
      const res = await getResource(`/djamabizz/portefeuille/${agentId}`);
      if (res?.data?.data) setWallet(res.data.data);
    } catch (error) {
      console.error('Erreur chargement portefeuille:', error);
    }
  };

  // Charger les propriétés avec filtres et recherche
  const fetchProperties = async (agentId: number, search = '', filtersObj = filters) => {
    try {
      setRefreshing(true);
      const params = new URLSearchParams();
      params.append('id_agent', String(agentId));
      if (search) params.append('search', search);
      Object.entries(filtersObj).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });

      const res = await getResource(`/proprietes?${params.toString()}`);
      setProperties(res.data.data || []);
    } catch (error) {
      console.error('Erreur chargement propriétés:', error);
      // trad() : cette fonction est aussi appelée depuis des callbacks mémorisés (focus, rafraîchissement).
      showAlert(trad('Erreur', 'Error'), trad('Impossible de charger les propriétés', 'Unable to load the properties'));
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    init();
  }, []);

  // Recharge au retour sur l'écran (après une modification, un ajout, etc.).
  const etatCourant = useRef({ idAgent, searchTerm, filters });
  etatCourant.current = { idAgent, searchTerm, filters };
  useFocusEffect(
    useCallback(() => {
      const { idAgent: agentId, searchTerm: recherche, filters: filtres } = etatCourant.current;
      if (!agentId) return;
      fetchProperties(agentId, recherche, filtres);
      fetchWallet(agentId);
    }, [])
  );

  // Rafraîchissement
  const onRefresh = useCallback(() => {
    if (idAgent) {
      fetchProperties(idAgent, searchTerm, filters);
    } else {
      init();
    }
  }, [idAgent, searchTerm, filters]);

  // Appliquer la recherche
  const handleSearch = () => {
    if (idAgent) {
      fetchProperties(idAgent, searchTerm, filters);
    }
  };

  // Appliquer les filtres
  const applyFilters = () => {
    setShowFilterModal(false);
    if (idAgent) {
      fetchProperties(idAgent, searchTerm, filters);
    }
  };

  // Réinitialiser les filtres
  const clearFilters = () => {
    setFilters({
      statut: '',
      type: '',
      operation: '',
      ville: '',
      prix_min: '',
      prix_max: '',
    });
    setSearchTerm('');
    setShowFilterModal(false);
    if (idAgent) {
      fetchProperties(idAgent, '', {
        statut: '',
        type: '',
        operation: '',
        ville: '',
        prix_min: '',
        prix_max: '',
      });
    }
  };

  // Changer le statut d'une propriété
  const handleStatusChange = async (propertyId: number, newStatus: string) => {
    try {
      const reponse = await postResource(`/proprietesstatus/${propertyId}`, { statut: newStatus });
      // L'intercepteur renvoie les 4xx comme des réponses : sans ce contrôle,
      // un refus du serveur affichait quand même « Succès ».
      if (reponse.status >= 400) {
        const details = reponse.data?.errors
          ? Object.values(reponse.data.errors as Record<string, string[]>).flat().join('\n')
          : reponse.data?.message;
        showAlert(
          tr('Erreur', 'Error'),
          details || tr(`Changement refusé (code ${reponse.status}).`, `Change refused (code ${reponse.status}).`)
        );
        return;
      }
      showAlert(tr('Succès', 'Success'), tr('Statut mis à jour', 'Status updated'));
      if (idAgent) fetchProperties(idAgent, searchTerm, filters);
    } catch (error: any) {
      // Message exact du serveur : indispensable pour distinguer un refus
      // d'autorisation (403) d'une route absente (404) ou d'une panne réseau.
      const messageServeur = error?.response?.data?.message
        || (error?.response?.status
          ? tr(`Changement refusé (code ${error.response.status}).`, `Change refused (code ${error.response.status}).`)
          : null);
      showAlert(
        tr('Erreur', 'Error'),
        messageServeur || tr('Impossible de changer le statut. Vérifiez votre connexion.', 'Unable to change the status. Check your connection.')
      );
      console.error('changement de statut', error?.response?.status, error?.response?.data);
    }
  };

  // Supprimer une propriété
  const confirmDelete = (property: any) => {
    setPropertyToDelete(property);
    setDeleteModalVisible(true);
  };

  const handleDelete = async () => {
    if (!propertyToDelete) return;
    try {
      await deleteResource(`/proprietes/${propertyToDelete.id_propriete}`);
      showAlert(tr('Succès', 'Success'), tr('Propriété supprimée', 'Property deleted'));
      setDeleteModalVisible(false);
      setPropertyToDelete(null);
      if (idAgent) fetchProperties(idAgent, searchTerm, filters);
    } catch (error) {
      showAlert(tr('Erreur', 'Error'), tr('Impossible de supprimer la propriété', 'Unable to delete the property'));
    }
  };

  // Construction de l'URL de la photo de profil
  const getProfileImage = () => {
    if (userInfo?.photo_profil) {
      return `${apiUrl}/storage/${userInfo.photo_profil}`;
    }
    return null;
  };

  // Construction de l'image d'une propriété
  const getPropertyImage = (p: any) => {
    if (p.images?.length) {
      const main = p.images.find((i: any) => i.principale) || p.images[0];
      return `${apiUrl}/storage/${main.url}`;
    }
    return undefined;
  };

  const formatPrice = (price: number, devise = 'GNF') =>
    `${new Intl.NumberFormat(locale).format(price)} ${devise}`;

  const lienAvis = idAgent ? lienAvisAgent(idAgent) : '';

  const copierLienAvis = async () => {
    await Clipboard.setStringAsync(lienAvis);
    showAlert(
      tr('Lien copié', 'Link copied'),
      tr(
        'Collez-le dans un message (WhatsApp, SMS…) pour que vos clients vous laissent une note et un commentaire.',
        'Paste it into a message (WhatsApp, SMS…) so your clients can leave you a rating and a review.'
      )
    );
  };

  const partagerLienAvis = () => {
    Share.share({
      message: tr(
        `Votre avis compte ! Laissez-moi une note et un commentaire sur Shop Immobilier : ${lienAvis}`,
        `Your feedback matters! Leave me a rating and a review on Shop Immobilier: ${lienAvis}`
      ),
    });
  };

  // Rendu d'une propriété
  const renderItem = ({ item }: any) => {
    const statusColors: any = {
      disponible: '#dcfce7',
      reserve: '#fef3c7',
      vendu: '#fee2e2',
      loue: '#e0f2fe',
      archived: '#f1f5f9',
    };
    const statusTextColors: any = {
      disponible: '#15803d',
      reserve: '#92400e',
      vendu: '#dc2626',
      loue: '#0369a1',
      archived: '#64748b',
    };

    return (
      <View style={s.card}>
        <Image source={{ uri: getPropertyImage(item) }} style={s.cardImg} />
        <View style={s.cardContent}>
          <Text style={s.cardTitle} numberOfLines={1}>
            {item.titre}
          </Text>
          <Text style={s.cardLoc}>
            <Ionicons name="location-sharp" size={12} color="#94a3b8" /> {item.ville}
          </Text>
          <Text style={s.cardPrice}>{formatPrice(item.prix, item.devise)}</Text>

          {/* Statut et métriques */}
          <View style={s.metricsRow}>
            <View
              style={[
                s.badge,
                { backgroundColor: statusColors[item.statut] || '#f1f5f9' },
              ]}
            >
              <Text
                style={[
                  s.badgeText,
                  { color: statusTextColors[item.statut] || '#64748b' },
                ]}
              >
                {libelle(STATUTS, item.statut)}
              </Text>
            </View>
            <View style={s.metrics}>
              <Ionicons name="eye-outline" size={14} color="#94a3b8" />
              <Text style={s.metricText}>{item.views || 0}</Text>
              <Ionicons name="call-outline" size={14} color="#94a3b8" style={{ marginLeft: 8 }} />
              <Text style={s.metricText}>{item.calls || 0}</Text>
            </View>
          </View>

          {/* Actions */}
          <View style={s.actionsRow}>
            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: '#065483' }]}
              onPress={() => router.push({
                pathname: '/djamabizz/edit-property/[id]',
                params: { id: String(item.id_propriete) }
              })}
            >
              <Ionicons name="create-outline" size={16} color="#fff" />
              <Text style={s.actionText}>{tr('Modifier', 'Edit')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: '#dc2626' }]}
              onPress={() => confirmDelete(item)}
            >
              <Ionicons name="trash-outline" size={16} color="#fff" />
              <Text style={s.actionText}>{tr('Supprimer', 'Delete')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color="#065483" />
        <Text style={{ marginTop: 12, color: '#64748b' }}>{tr('Chargement du tableau de bord...', 'Loading dashboard...')}</Text>
      </View>
    );
  }

  return (
    <View style={s.container}>
      {actif && <StatusBar style="light" />}
      {/* En-tête profil (bleu du site, sous la barre d'état) */}
      <View style={[s.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          style={s.profileButton}
          onPress={() => router.push('/djamabizz/profile')}
          activeOpacity={0.7}
        >
          <View style={s.userInfo}>
            {getProfileImage() ? (
              <Image source={{ uri: getProfileImage()! }} style={s.avatar} />
            ) : (
              <View style={[s.avatar, s.avatarPlaceholder]}>
                <Ionicons name="person" size={24} color="#fff" />
              </View>
            )}
            <View style={s.userText}>
              <Text style={s.userName}>
                {userInfo?.prenom} {userInfo?.nom}
              </Text>
              <Text style={s.userEmail} numberOfLines={1}>
                {userInfo?.email}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Carte portefeuille Djamabizz */}
      <TouchableOpacity
        style={s.walletCard}
        activeOpacity={0.85}
        onPress={() => router.push('/djamabizz/wallet')}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={s.walletIcon}>
            <Ionicons name="wallet-outline" size={22} color="#fff" />
          </View>
          <View>
            <Text style={s.walletLabel}>{tr('Mon portefeuille', 'My wallet')}</Text>
            <Text style={s.walletAmount}>
              {wallet ? `${new Intl.NumberFormat(locale).format(wallet.solde)} ${wallet.devise}` : '...'}
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#fff" />
      </TouchableOpacity>

      {/* Accès aux demandes de visite reçues sur les propriétés publiées */}
      <TouchableOpacity
        style={s.visitesCard}
        activeOpacity={0.85}
        onPress={() => router.push('/djamabizz/visites')}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={s.visitesIcon}>
            <Ionicons name="calendar-outline" size={20} color="#065483" />
          </View>
          <Text style={s.visitesLabel}>{tr('Demandes de visite reçues', 'Visit requests received')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#065483" />
      </TouchableOpacity>

      {/* Lien à envoyer aux clients pour recueillir des avis */}
      {!!lienAvis && (
        <View style={s.avisCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <View style={s.visitesIcon}>
              <Ionicons name="star-outline" size={20} color="#065483" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.visitesLabel}>{tr("Mon lien d'avis clients", 'My customer review link')}</Text>
              <Text style={s.avisLink} numberOfLines={1}>{lienAvis}</Text>
              {!agentVerifie && (
                <Text style={s.avisWarning}>
                  {tr(
                    "Profil non vérifié : le lien sera actif après validation par l'administrateur.",
                    'Profile not verified: the link will be active once approved by the administrator.'
                  )}
                </Text>
              )}
            </View>
          </View>
          <TouchableOpacity
            style={s.avisBtn}
            onPress={copierLienAvis}
            accessibilityLabel={tr("Copier le lien d'avis", 'Copy the review link')}
          >
            <Ionicons name="copy-outline" size={18} color="#065483" />
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.avisBtn, s.avisBtnPrimary]}
            onPress={partagerLienAvis}
            accessibilityLabel={tr("Partager le lien d'avis", 'Share the review link')}
          >
            <Ionicons name="share-social-outline" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      )}

      {/* Section "Mes propriétés" avec barre de recherche et filtre */}
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>{tr('Mes propriétés', 'My properties')}</Text>
        <View style={s.headerButtons}>
          <TouchableOpacity style={s.refreshBtn} onPress={onRefresh} disabled={refreshing}>
            <Ionicons
              name={refreshing ? 'sync' : 'refresh'}
              size={22}
              color={refreshing ? '#94a3b8' : '#065483'}
            />
          </TouchableOpacity>
          <TouchableOpacity style={s.addBtn} onPress={() => router.push('/djamabizz/add-property')}>
            <Ionicons name="add" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Barre de recherche et filtre */}
      <View style={s.searchContainer}>
        <View style={s.searchInputWrapper}>
          <Ionicons name="search" size={20} color="#94a3b8" style={s.searchIcon} />
          <TextInput
            style={s.searchInput}
            placeholder={tr('Rechercher une propriété...', 'Search for a property...')}
            placeholderTextColor="#94a3b8"
            value={searchTerm}
            onChangeText={setSearchTerm}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {searchTerm.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchTerm(''); handleSearch(); }}>
              <Ionicons name="close-circle" size={20} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={s.filterBtn} onPress={() => setShowFilterModal(true)}>
          <Ionicons name="options-outline" size={24} color="#065483" />
        </TouchableOpacity>
      </View>

      {/* Liste des propriétés */}
      <FlatList
        data={properties}
        keyExtractor={(item) => String(item.id_propriete)}
        renderItem={renderItem}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#065483']}
            tintColor="#065483"
          />
        }
        ListEmptyComponent={
          <View style={s.emptyContainer}>
            <Ionicons name="home-outline" size={64} color="#cbd5e1" />
            <Text style={{ color: '#94a3b8', marginTop: 12 }}>
              {tr('Aucune propriété trouvée', 'No properties found')}
            </Text>
          </View>
        }
        ListHeaderComponent={
          <View style={{ height: 8 }} />
        }
      />

      {/* Modal des filtres */}
      <Modal visible={showFilterModal} animationType="slide" transparent>
        <View style={[s.modalOverlay, { paddingBottom: clavierFiltres.decalageClavier }]}>
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{tr('Filtres', 'Filters')}</Text>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>
            <ScrollView {...clavierFiltres.propsScrollView} style={s.modalBody}>
              {/* Statut */}
              <View style={s.filterGroup}>
                <Text style={s.filterLabel}>{tr('Statut', 'Status')}</Text>
                <View style={s.filterOptions}>
                  {['', 'disponible', 'reserve', 'vendu', 'loue', 'archived'].map((status) => (
                    <TouchableOpacity
                      key={status}
                      style={[
                        s.filterChip,
                        filters.statut === status && s.filterChipActive,
                      ]}
                      onPress={() => setFilters({ ...filters, statut: status })}
                    >
                      <Text
                        style={[
                          s.filterChipText,
                          filters.statut === status && s.filterChipTextActive,
                        ]}
                      >
                        {status ? libelle(STATUTS, status) : tr('Tous', 'All')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Type */}
              <View style={s.filterGroup}>
                <Text style={s.filterLabel}>Type</Text>
                <View style={s.filterOptions}>
                  {['', 'appartement', 'maison', 'terrain', 'commerce', 'bureau'].map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        s.filterChip,
                        filters.type === type && s.filterChipActive,
                      ]}
                      onPress={() => setFilters({ ...filters, type })}
                    >
                      <Text
                        style={[
                          s.filterChipText,
                          filters.type === type && s.filterChipTextActive,
                        ]}
                      >
                        {type ? libelle(TYPES, type) : tr('Tous', 'All')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Opération */}
              <View style={s.filterGroup}>
                <Text style={s.filterLabel}>{tr('Opération', 'Transaction')}</Text>
                <View style={s.filterOptions}>
                  {['', 'vente', 'location', 'location_saisonniere'].map((op) => (
                    <TouchableOpacity
                      key={op}
                      style={[
                        s.filterChip,
                        filters.operation === op && s.filterChipActive,
                      ]}
                      onPress={() => setFilters({ ...filters, operation: op })}
                    >
                      <Text
                        style={[
                          s.filterChipText,
                          filters.operation === op && s.filterChipTextActive,
                        ]}
                      >
                        {op ? libelle(OPERATIONS, op) : tr('Toutes', 'All')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Ville */}
              <View style={s.filterGroup}>
                <Text style={s.filterLabel}>{tr('Ville', 'City')}</Text>
                <TextInput
                  {...clavierFiltres.champ('ville')}
                  style={s.filterInput}
                  placeholder={tr('Ex: Conakry', 'E.g. Conakry')}
                  placeholderTextColor="#94a3b8"
                  value={filters.ville}
                  onChangeText={(text) => setFilters({ ...filters, ville: text })}
                />
              </View>

              {/* Prix min et max */}
              <View style={s.filterRow}>
                <View style={[s.filterGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={s.filterLabel}>{tr('Prix min', 'Min price')}</Text>
                  <TextInput
                    {...clavierFiltres.champ('prix_min')}
                    style={s.filterInput}
                    placeholder="Min"
                    keyboardType="numeric"
                    value={filters.prix_min}
                    onChangeText={(text) => setFilters({ ...filters, prix_min: text })}
                  />
                </View>
                <View style={[s.filterGroup, { flex: 1 }]}>
                  <Text style={s.filterLabel}>{tr('Prix max', 'Max price')}</Text>
                  <TextInput
                    {...clavierFiltres.champ('prix_max')}
                    style={s.filterInput}
                    placeholder="Max"
                    keyboardType="numeric"
                    value={filters.prix_max}
                    onChangeText={(text) => setFilters({ ...filters, prix_max: text })}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={s.modalFooter}>
              <TouchableOpacity style={[s.modalBtn, s.clearBtn]} onPress={clearFilters}>
                <Text style={s.clearBtnText}>{tr('Réinitialiser', 'Reset')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.modalBtn, s.applyBtn]} onPress={applyFilters}>
                <Text style={s.applyBtnText}>{tr('Appliquer', 'Apply')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de confirmation de suppression */}
      <Modal visible={deleteModalVisible} animationType="fade" transparent>
        <View style={s.modalOverlay}>
          <View style={s.deleteModalContent}>
            <View style={s.deleteModalHeader}>
              <Ionicons name="warning-outline" size={40} color="#dc2626" />
              <Text style={s.deleteModalTitle}>{tr('Confirmer la suppression', 'Confirm deletion')}</Text>
            </View>
            <Text style={s.deleteModalBody}>
              {tr('Êtes-vous sûr de vouloir supprimer la propriété', 'Are you sure you want to delete the property')}{' '}
              <Text style={{ fontWeight: 'bold' }}>{propertyToDelete?.titre}</Text>
              {tr(' ? Cette action est irréversible.', '? This action cannot be undone.')}
            </Text>
            <View style={s.deleteModalFooter}>
              <TouchableOpacity
                style={[s.deleteModalBtn, s.cancelDeleteBtn]}
                onPress={() => {
                  setDeleteModalVisible(false);
                  setPropertyToDelete(null);
                }}
              >
                <Text style={s.cancelDeleteText}>{tr('Annuler', 'Cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.deleteModalBtn, s.confirmDeleteBtn]}
                onPress={handleDelete}
              >
                <Text style={s.confirmDeleteText}>{tr('Supprimer', 'Delete')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Styles
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: FORM_COLORS.espace },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60, backgroundColor: FORM_COLORS.espace },
  header: {
    backgroundColor: FORM_COLORS.header,
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  profileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e2e8f0',
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarPlaceholder: { backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  userText: { flexShrink: 1 },
  userName: { fontSize: 16, fontWeight: '700', color: '#fff' },
  userEmail: { fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  walletCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#065483',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  walletIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  walletLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' },
  walletAmount: { color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 2 },
  visitesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  visitesIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#eaf2f8',
    alignItems: 'center', justifyContent: 'center',
  },
  visitesLabel: { color: '#0f172a', fontSize: 13.5, fontWeight: '700' },
  avisCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  avisLink: { color: '#64748b', fontSize: 12, marginTop: 2 },
  avisWarning: { color: '#b45309', fontSize: 11, marginTop: 4 },
  avisBtn: {
    width: 38, height: 38, borderRadius: 10,
    backgroundColor: '#eaf2f8',
    alignItems: 'center', justifyContent: 'center',
  },
  avisBtnPrimary: { backgroundColor: '#065483' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: FORM_COLORS.espace,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e2e8f0',
  },
  addBtn: {
    backgroundColor: '#065483',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'transparent',
  },
  searchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: { marginRight: 8 },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
    paddingVertical: 8,
  },
  filterBtn: {
    marginLeft: 12,
    padding: 8,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dbe4ee',
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    marginBottom: 12,
    padding: 12,
    elevation: 2,
    gap: 12,
  },
  cardImg: { width: 70, height: 70, borderRadius: 12, backgroundColor: '#e2e8f0' },
  cardContent: { flex: 1, justifyContent: 'space-between' },
  cardTitle: { fontWeight: '700', fontSize: 15, color: '#0f172a' },
  cardLoc: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  cardPrice: { fontWeight: '800', color: '#065483', marginTop: 4 },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  metrics: { flexDirection: 'row', alignItems: 'center' },
  metricText: { fontSize: 12, color: '#64748b', marginLeft: 4, marginRight: 8 },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 6,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  actionText: { fontSize: 12, fontWeight: '600', color: '#fff' },
  statusDropdown: { flex: 1 },
  emptyContainer: { paddingTop: 40, alignItems: 'center', justifyContent: 'center' },

  // Modal Filtres
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 12,
    marginBottom: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  modalBody: { marginBottom: 16 },
  filterGroup: { marginBottom: 16 },
  filterLabel: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 8 },
  filterOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterChipActive: { backgroundColor: '#065483', borderColor: '#065483' },
  filterChipText: { fontSize: 13, color: '#64748b' },
  filterChipTextActive: { color: '#fff', fontWeight: '600' },
  filterInput: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    color: '#0f172a',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterRow: { flexDirection: 'row' },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 16,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  clearBtn: { backgroundColor: '#f1f5f9', marginRight: 8 },
  clearBtnText: { color: '#334155', fontWeight: '600' },
  applyBtn: { backgroundColor: '#065483', marginLeft: 8 },
  applyBtnText: { color: '#fff', fontWeight: '700' },

  // Modal Suppression
  deleteModalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 20,
  },
  deleteModalHeader: { alignItems: 'center', marginBottom: 16 },
  deleteModalTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a', marginTop: 8 },
  deleteModalBody: { fontSize: 15, color: '#334155', textAlign: 'center', marginBottom: 20 },
  deleteModalFooter: { flexDirection: 'row', gap: 12 },
  deleteModalBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  cancelDeleteBtn: { backgroundColor: '#f1f5f9' },
  cancelDeleteText: { color: '#334155', fontWeight: '600' },
  confirmDeleteBtn: { backgroundColor: '#dc2626' },
  confirmDeleteText: { color: '#fff', fontWeight: '700' },
});