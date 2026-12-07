import React, { useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  RefreshControl,
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import {
  Plus,
  MoreVertical,
  Calendar,
  X,
  Check,
  ChevronDown,
  Pencil,
  Archive,
  ArchiveRestore,
  Copy,
  ArrowRight,
  FolderSearch,
  Trash2,
  Search,
  Flag,
  Users,
} from 'lucide-react-native';
import {
  getVentures,
  createVenture,
  getVentureDetails,
  updateVenture,
  deleteVenture,
  getMasterIndustrySectors,
  MasterPagination,
  ApiVenture
} from '../../../api/venture.services';
import { executionService } from '../../../api/execution.services';
import { teamService, toPermission, type VenturePermission } from '../../../api/team.services';
import { useToast } from '../../../context/ToastContext';
import { ArchetypeSelectField } from '../../../components/venturelab/shared/ArchetypeSelectField';
import {
  PendingInvitesBanner,
  SharedVentureBadge,
} from '../../../components/venturelab/shared/VentureBanners';
import {
  formatOwnershipFooter,
  formatShortDayMonth,
  summarizeRoadmap,
  weightedVentureProgress,
  type RoadmapSummary,
} from '../../../components/venturelab/shared/ventureProgress';

interface VentureItem {
  id: string;
  name: string;
  sector: string;
  archetype?: string | null;
  stage: string;
  progress: number;
  updatedTime: string;
  description: string;
  team: string[];
  archived: boolean;
  isActive?: boolean;
  studentOwner?: string;
  createdOn?: string;
  myPermission: VenturePermission;
  isShared: boolean;
  collaboratorsCount?: number;
  roadmap?: RoadmapSummary;
}

const STAGE_BADGE_STYLE: Record<string, { bg: string; text: string; ring: string }> = {
  Discovery: { bg: '#F1F5F9', text: '#475569', ring: '#E2E8F0' },
  Story: { bg: '#FEF3C7', text: '#B45309', ring: '#FDE68A' },
  Ideation: { bg: '#F3E8FF', text: '#6B21A8', ring: '#E9D5FF' },
  Validation: { bg: '#FEF3C7', text: '#92400E', ring: '#FDE68A' },
  Development: { bg: '#DBEAFE', text: '#1E40AF', ring: '#BFDBFE' },
  Canvas: { bg: '#DBEAFE', text: '#1E40AF', ring: '#BFDBFE' },
  Launch: { bg: '#DCFCE7', text: '#166534', ring: '#BBF7D0' },
  'Launch Ready': { bg: '#DCFCE7', text: '#166534', ring: '#BBF7D0' },
};

const getStageBadgeStyle = (stage?: string) => {
  if (!stage) return { bg: '#F1F5F9', text: '#475569', ring: '#E2E8F0' };
  return STAGE_BADGE_STYLE[stage] || { bg: '#F1F5F9', text: '#475569', ring: '#E2E8F0' };
};

// Skeleton Card for loading state
const VentureCardSkeleton = () => {
  const pulseAnim = React.useRef(new Animated.Value(0.4)).current;

  React.useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  return (
    <View style={styles.ventureCard}>
      {/* Top Header Row */}
      <View style={styles.cardHeader}>
        {/* Left Icon box */}
        <Animated.View style={[styles.skeletonBox, { width: 44, height: 44, borderRadius: 12, opacity: pulseAnim }]} />

        {/* Middle Meta */}
        <View style={[styles.cardHeaderMeta, { marginLeft: 12 }]}>
          <Animated.View style={[styles.skeletonBox, { width: '55%', height: 16, borderRadius: 4, marginBottom: 8, opacity: pulseAnim }]} />
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Animated.View style={[styles.skeletonBox, { width: 85, height: 18, borderRadius: 10, opacity: pulseAnim }]} />
            <Animated.View style={[styles.skeletonBox, { width: 60, height: 18, borderRadius: 10, opacity: pulseAnim }]} />
          </View>
        </View>

        {/* Right 3 dots placeholder */}
        <Animated.View style={[styles.skeletonBox, { width: 24, height: 24, borderRadius: 12, opacity: pulseAnim }]} />
      </View>

      {/* Description lines */}
      <View style={{ marginTop: 16 }}>
        <Animated.View style={[styles.skeletonBox, { width: '92%', height: 13, borderRadius: 4, marginBottom: 6, opacity: pulseAnim }]} />
        <Animated.View style={[styles.skeletonBox, { width: '70%', height: 13, borderRadius: 4, opacity: pulseAnim }]} />
      </View>

      {/* Progress Bar */}
      <View style={{ marginTop: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
          <Animated.View style={[styles.skeletonBox, { width: 50, height: 11, borderRadius: 4, opacity: pulseAnim }]} />
          <Animated.View style={[styles.skeletonBox, { width: 30, height: 11, borderRadius: 4, opacity: pulseAnim }]} />
        </View>
        <Animated.View style={[styles.skeletonBox, { width: '100%', height: 6, borderRadius: 3, opacity: pulseAnim }]} />
      </View>

      {/* Timestamp row placeholder */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14, marginBottom: 14 }}>
        <Animated.View style={[styles.skeletonBox, { width: 14, height: 14, borderRadius: 7, marginRight: 6, opacity: pulseAnim }]} />
        <Animated.View style={[styles.skeletonBox, { width: 110, height: 11, borderRadius: 4, opacity: pulseAnim }]} />
      </View>

      {/* Footer */}
      <View style={styles.cardFooter}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Animated.View style={[styles.skeletonBox, { width: 26, height: 26, borderRadius: 13, opacity: pulseAnim }]} />
          <Animated.View style={[styles.skeletonBox, { width: 26, height: 26, borderRadius: 13, marginLeft: -8, opacity: pulseAnim }]} />
        </View>
        <Animated.View style={[styles.skeletonBox, { width: 110, height: 32, borderRadius: 8, opacity: pulseAnim }]} />
      </View>
    </View>
  );
};

const DEFAULT_SECTORS = [
  "HR & Recruitment",
  "Food & Beverage",
  "Energy & Power",
  "Hospitality & Tourism",
  "Agriculture & Agro Products",
  "Retail & E-commerce",
  "Construction & Infrastructure",
  "Education & Training",
  "Information Services",
  "Research & Development",
  "Healthcare & Pharma:",
  "Financial Services",
  "Utilities",
  "Manufacturing"
];

export const VentureLabVenturesScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  // Filter state
  const [filter, setFilter] = useState<string>('All');
  const [showArchived, setShowArchived] = useState(false);

  // Active venture ID
  const [activeVentureId, setActiveVentureId] = useState('');

  // Active 3-dots menu
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [invitationsCount, setInvitationsCount] = useState(0);

  // Venture Details Bottomsheet state
  const [detailsVenture, setDetailsVenture] = useState<VentureItem | null>(null);
  const [showDetailsSheet, setShowDetailsSheet] = useState<boolean>(false);

  // Edit Venture Modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingVenture, setEditingVenture] = useState<VentureItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editSector, setEditSector] = useState('Agriculture & Agro Products');
  const [editArchetype, setEditArchetype] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Form states for Create New Venture
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formSector, setFormSector] = useState('Agriculture & Agro Products');
  const [formArchetype, setFormArchetype] = useState('');

  // Master Industry Sector picker modal state
  const [sectorPickerTarget, setSectorPickerTarget] = useState<'create' | 'edit' | null>(null);
  const [sectorSearch, setSectorSearch] = useState('');
  const [sectorPage, setSectorPage] = useState(1);
  const [sectorOptions, setSectorOptions] = useState<string[]>(DEFAULT_SECTORS);
  const [sectorPagination, setSectorPagination] = useState<MasterPagination>({
    page: 1,
    page_size: 20,
    total_count: DEFAULT_SECTORS.length,
    total_pages: 1,
    has_next: false,
    has_prev: false
  });
  const [loadingSectors, setLoadingSectors] = useState(false);

  // Delete confirmation modal state matching web
  const [deletingVenture, setDeletingVenture] = useState<VentureItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Loading states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Global Toast
  const { showToast } = useToast();

  const [ventures, setVentures] = useState<VentureItem[]>([]);

  const fetchSectors = async (page = 1, search = "") => {
    try {
      setLoadingSectors(true);
      const res = await getMasterIndustrySectors(page, search);
      if (res.data && res.data.length > 0) {
        setSectorOptions(res.data);
        setSectorPagination(res.pagination);
        setSectorPage(page);
      }
    } catch (err) {
      console.warn("Error fetching sectors:", err);
    } finally {
      setLoadingSectors(false);
    }
  };

  useEffect(() => {
    fetchSectors(1, "");
  }, []);

  const openSectorPicker = (target: 'create' | 'edit') => {
    setSectorSearch('');
    fetchSectors(1, '');
    setSectorPickerTarget(target);
  };

  const handleSectorSearchChange = (text: string) => {
    setSectorSearch(text);
    fetchSectors(1, text);
  };

  const handleSectorPageChange = (newPage: number) => {
    fetchSectors(newPage, sectorSearch);
  };

  const handleSelectSector = (sector: string) => {
    if (sectorPickerTarget === 'create') {
      setFormSector(sector);
    } else if (sectorPickerTarget === 'edit') {
      setEditSector(sector);
    }
    setSectorPickerTarget(null);
  };

  const getInitials = (name: string) => {
    return name
      .replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  const formatTimeAgo = (dateStr?: string) => {
    if (!dateStr) return 'recently';
    try {
      const cleanStr = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T');
      const d = new Date(cleanStr);
      if (isNaN(d.getTime())) return dateStr;
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 30) return `${diffDays}d ago`;
      return d.toLocaleDateString();
    } catch {
      return dateStr;
    }
  };

  const mapApiVenture = (v: ApiVenture): VentureItem => {
    const rawStage = v.stage || 'Discovery';
    const perm = toPermission(v.my_permission) ?? 'Owner';
    const fallbackProgress = weightedVentureProgress({ stage: rawStage });
    const rawProgress =
      typeof v.overall_progress === 'number' && Number.isFinite(v.overall_progress)
        ? Math.round(v.overall_progress)
        : fallbackProgress;

    const teamInitials = v.student_owner
      ? [v.student_owner.split('@')[0].slice(0, 2).toUpperCase()]
      : ['AK'];

    return {
      id: v.name,
      name: v.venture_name || v.name,
      sector: v.industry_sector || 'Agriculture & Agro Products',
      archetype: v.archetype ?? null,
      stage: rawStage,
      progress: rawProgress,
      updatedTime: formatTimeAgo(v.modified || v.creation || v.created_on),
      description: v.tagline || `Startup venture in ${rawStage} stage.`,
      team: teamInitials,
      archived: v.status === 'Archived',
      studentOwner: v.student_owner,
      createdOn: v.created_on || v.creation || undefined,
      myPermission: perm,
      isShared: !!Number(v.is_shared) || perm !== 'Owner',
    };
  };

  /**
   * 1. GET VENTURES API INTEGRATION + live roadmap & collaborator counts matching Web c16f525 / 36c0ebc
   */
  const loadVentures = async (isRefresh = false) => {
    let rawList: ApiVenture[] = [];
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const [apiList, invites] = await Promise.all([
        getVentures(),
        teamService.getMyInvitations().catch(() => []),
      ]);
      setInvitationsCount(invites.length);

      if (Array.isArray(apiList)) {
        rawList = apiList;
        const mapped = apiList.map(mapApiVenture);
        setVentures(mapped);
        if (mapped.length > 0) {
          const storedId = await AsyncStorage.getItem('activeVentureId');
          if (storedId && mapped.some((v) => v.id === storedId)) {
            setActiveVentureId(storedId);
          } else {
            setActiveVentureId(mapped[0].id);
          }
        }
      }
    } catch (err) {
      console.warn("Could not fetch remote ventures, retaining existing list:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }

    const activeRows = rawList.filter((v) => v.status !== 'Archived');
    if (activeRows.length === 0) return;
    try {
      const extras = await Promise.all(
        activeRows.map(async (v) => {
          const [milestonesRes, tasksRes, teamRes] = await Promise.allSettled([
            executionService.getMilestones(v.name),
            executionService.getTasks({ venture: v.name }),
            teamService.getTeamMembers(v.name),
          ]);
          const milestones = milestonesRes.status === 'fulfilled' ? milestonesRes.value : [];
          const tasks = tasksRes.status === 'fulfilled' ? tasksRes.value.tasks : [];
          const roadmap = summarizeRoadmap(milestones, tasks);
          const collaboratorsCount =
            teamRes.status === 'fulfilled'
              ? teamRes.value.data.filter((m) => m.invitation_status === 'Accepted').length
              : undefined;
          return { id: v.name, rawOverall: v.overall_progress, stage: v.stage, roadmap, collaboratorsCount };
        })
      );
      const byId = new Map(extras.map((e) => [e.id, e]));
      setVentures((prev) =>
        prev.map((item) => {
          const ext = byId.get(item.id);
          if (!ext) return item;
          const computed = weightedVentureProgress({
            stage: ext.stage,
            roadmap: ext.roadmap,
            collaboratorsCount: ext.collaboratorsCount,
          });
          const nextProgress =
            typeof ext.rawOverall === 'number' && Number.isFinite(ext.rawOverall)
              ? Math.round(ext.rawOverall)
              : computed;
          return {
            ...item,
            roadmap: ext.roadmap,
            collaboratorsCount: ext.collaboratorsCount ?? item.collaboratorsCount,
            progress: nextProgress,
          };
        })
      );
    } catch {
      /* optional enrichment */
    }
  };

  const loadVenturesRef = useRef(loadVentures);
  loadVenturesRef.current = loadVentures;

  useFocusEffect(
    useCallback(() => {
      loadVenturesRef.current();
    }, [])
  );

  // Filtering matching web: pool by archived, then filter by stage
  const pool = ventures.filter((v) => v.archived === showArchived);
  const stagesFromVentures = Array.from(new Set(ventures.map((v) => v.stage))).filter(Boolean);
  const defaultStages = ['Discovery', 'Story', 'Ideation', 'Validation', 'Development', 'Launch Ready'];
  const allStages = Array.from(new Set([...defaultStages, ...stagesFromVentures]));
  const filters = ['All', ...allStages];
  const activeFilter = filters.includes(filter) ? filter : 'All';
  const visible = pool.filter(
    (v) => activeFilter === 'All' || v.stage?.toLowerCase() === activeFilter.toLowerCase()
  );
  const countFor = (f: string) =>
    pool.filter((v) => f === 'All' || v.stage?.toLowerCase() === f.toLowerCase()).length;
  const archivedCount = ventures.filter((v) => v.archived).length;

  /**
   * 3. GET VENTURE DETAILS & OPEN BOTTOMSHEET (Displays details, does NOT navigate to overview)
   */
  const handleOpenVenture = async (venture: VentureItem) => {
    setActiveMenuId(null);
    if (venture.archived && venture.myPermission !== 'Viewer') {
      handleArchiveToggle(venture);
    }
    setActiveVentureId(venture.id);
    await AsyncStorage.setItem('activeVentureId', venture.id);
    await AsyncStorage.setItem('activeVentureName', venture.name);

    // Open bottomsheet to display venture details (do NOT navigate to overview)
    setDetailsVenture(venture);
    setShowDetailsSheet(true);
    showToast(`Opened "${venture.name}"`, 'info');

    try {
      const details = await getVentureDetails(venture.id);
      if (details) {
        setDetailsVenture((prev) =>
          prev
            ? {
                ...prev,
                name: details.venture_name || details.name || prev.name,
                sector: details.industry_sector || prev.sector,
                archetype: details.archetype !== undefined ? details.archetype : prev.archetype,
                stage: details.stage || prev.stage,
                description: details.tagline || prev.description,
                progress: Math.round(Number(details.overall_progress ?? prev.progress)),
                studentOwner: details.student_owner || prev.studentOwner,
                createdOn: details.created_on || details.creation || prev.createdOn,
                myPermission: toPermission(details.my_permission) ?? prev.myPermission,
              }
            : prev
        );
      }
    } catch (err) {
      console.warn("Error getting venture details:", err);
    }
  };

  /**
   * OPEN EDIT VENTURE MODAL
   */
  const handleOpenEdit = (venture: VentureItem) => {
    if (venture.myPermission === 'Viewer') return;
    setActiveMenuId(null);
    setEditingVenture(venture);
    setEditName(venture.name);
    setEditDesc(venture.description);
    setEditSector(venture.sector || 'Agriculture & Agro Products');
    setEditArchetype(venture.archetype || '');
    setShowEditModal(true);
  };

  const hasEditChanges = (() => {
    if (!editingVenture) return false;
    const origName = (editingVenture.name || '').trim();
    const origSector = editingVenture.sector || 'Agriculture & Agro Products';
    const origArchetype = editingVenture.archetype || '';
    const origDesc = (editingVenture.description || '').trim();
    return (
      editName.trim() !== origName ||
      editSector !== origSector ||
      (editArchetype || '') !== origArchetype ||
      editDesc.trim() !== origDesc
    );
  })();
  const canSaveEdit = hasEditChanges && editName.trim().length > 0 && !savingEdit;

  /**
   * 4. UPDATE VENTURE API INTEGRATION (EDIT VENTURE)
   * Matches Web: Sends name, venture_name, tagline, industry_sector, archetype via PUT
   */
  const handleSaveEdit = async () => {
    if (!hasEditChanges) return;
    if (!editName.trim() || !editingVenture) {
      Alert.alert('Required', 'Please enter a venture name.');
      return;
    }
    const vId = editingVenture.id;
    const newName = editName.trim();
    const newSector = editSector;
    const newArchetype = editArchetype || null;
    const newDesc = editDesc.trim();

    // Optimistic UI update
    setVentures((prev) =>
      prev.map((v) =>
        v.id === vId
          ? {
              ...v,
              name: newName,
              sector: newSector,
              archetype: newArchetype,
              description: newDesc,
            }
          : v
      )
    );
    setShowEditModal(false);
    setEditingVenture(null);
    showToast(`Venture "${newName}" updated successfully`, 'success');

    try {
      setSavingEdit(true);
      await updateVenture({
        name: vId,
        venture_name: newName,
        tagline: newDesc,
        industry_sector: newSector,
        archetype: newArchetype,
      });
      loadVentures();
    } catch (err: any) {
      console.warn("Error updating venture on server:", err);
      showToast(err?.response?.data?.message || err?.message || `Could not update "${newName}"`, 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  /**
   * DUPLICATE VENTURE
   * Matches Web: calls createVenture with `${src.name} (Copy)`
   */
  const handleDuplicate = async (venture: VentureItem) => {
    setActiveMenuId(null);
    const copyName = `${venture.name} (Copy)`;
    const duplicated: VentureItem = {
      ...venture,
      id: `VEN-${Date.now()}`,
      name: copyName,
      updatedTime: 'just now',
      archived: false,
    };
    setVentures((prev) => [duplicated, ...prev]);
    showToast(`Venture "${copyName}" created as duplicate`, 'success');

    try {
      await createVenture({
        venture_name: copyName,
        tagline: venture.description || null,
        stage: venture.stage,
        industry_sector: venture.sector || null,
        archetype: venture.archetype || null,
      });
      loadVentures();
    } catch (err) {
      console.warn("Error duplicating venture on server:", err);
      showToast(`Failed to duplicate "${venture.name}"`, 'error');
    }
  };

  /**
   * 4. UPDATE VENTURE API INTEGRATION (ARCHIVE / RESTORE)
   * Matches Web: sends status: 'Archived' | 'Active' via PUT
   */
  const handleArchiveToggle = async (venture: VentureItem) => {
    if (venture.myPermission === 'Viewer') return;
    setActiveMenuId(null);
    const willArchive = !venture.archived;
    const newStatus = willArchive ? 'Archived' : 'Active';

    // Optimistic UI update
    setVentures((prev) =>
      prev.map((v) => (v.id === venture.id ? { ...v, archived: willArchive } : v))
    );
    showToast(
      willArchive ? `"${venture.name}" moved to archive` : `"${venture.name}" restored to active`,
      'info'
    );

    try {
      await updateVenture({
        name: venture.id,
        status: newStatus,
      });
    } catch (err) {
      console.warn("Error updating venture archive status on server:", err);
      showToast(`Failed to update archive status for "${venture.name}"`, 'error');
    }
  };

  /**
   * 5. DELETE VENTURE API INTEGRATION
   * Matches Web: Opens dedicated confirmation modal and calls deleteVenture
   */
  const handleOpenDelete = (venture: VentureItem) => {
    if (venture.myPermission !== 'Owner') return;
    const wasEditOpen = showEditModal;
    setActiveMenuId(null);
    setShowEditModal(false);
    setEditingVenture(null);
    if (Platform.OS === 'ios' && wasEditOpen) {
      setTimeout(() => setDeletingVenture(venture), 320);
    } else {
      setDeletingVenture(venture);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingVenture) return;
    const target = deletingVenture;
    setDeletingVenture(null);

    // Optimistic update
    setVentures((prev) => prev.filter((v) => v.id !== target.id));
    showToast(`Venture "${target.name}" deleted successfully`, 'success');

    try {
      setIsDeleting(true);
      await deleteVenture(target.id);
      loadVentures();
    } catch (err) {
      console.warn("Error deleting venture on server:", err);
      showToast(`Failed to delete "${target.name}" on server`, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * 2. CREATE VENTURE API INTEGRATION
   */
  const handleCreateVenture = async () => {
    if (!formName.trim()) {
      Alert.alert('Required', 'Please enter a venture name.');
      return;
    }
    const name = formName.trim();
    const sector = formSector;
    const archetype = formArchetype || null;
    const desc = formDesc.trim();

    try {
      setSubmitting(true);
      const res = await createVenture({
        venture_name: name,
        industry_sector: sector,
        archetype,
        tagline: desc || undefined,
        stage: 'Discovery',
      });

      const newId =
        res?.data?.name ||
        res?.message?.data?.name ||
        res?.message?.name ||
        `VEN-${Date.now()}`;

      const created: VentureItem = {
        id: newId,
        name,
        sector,
        archetype,
        stage: 'Discovery',
        progress: 0,
        updatedTime: 'just now',
        description: desc || 'A new startup venture in Discovery stage.',
        team: ['AK'],
        archived: false,
        myPermission: 'Owner',
        isShared: false,
      };

      setVentures((prev) => [created, ...prev]);
      setActiveVentureId(newId);
      await AsyncStorage.setItem('activeVentureId', newId);
      await AsyncStorage.setItem('activeVentureName', name);
      await AsyncStorage.removeItem(`@stridenex_discovery_${newId}`);
      await AsyncStorage.removeItem(`@stridenex_active_canvas_${newId}`);
      setShowCreateModal(false);
      setFormName('');
      setFormArchetype('');
      setFormDesc('');
      showToast(`Venture "${name}" created successfully`, 'success');

      // Refresh in background to sync
      loadVentures();

      // Redirect user directly to Idea Discovery ONLY when newly created
      const parent = navigation.getParent();
      if (parent) {
        parent.navigate('ModuleTabs', {
          screen: 'Discovery',
          params: { ventureId: newId, ventureName: name },
        });
      } else {
        navigation.navigate('Discovery', {
          ventureId: newId,
          ventureName: name,
        });
      }
    } catch (err: any) {
      console.error("Create venture error:", err);
      const msg =
        err?.response?.data?.message?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Could not create venture. Please try again.';
      showToast(typeof msg === 'string' ? msg : 'Could not create venture. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const renderSectorPickerCard = (target: 'create' | 'edit') => {
    const activeSector = target === 'create' ? formSector : editSector;
    return (
      <View style={[styles.modalCard, styles.modalPickerCard]}>
        <View style={styles.modalHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.modalTitle}>Select Industry Sector</Text>
          </View>
          <TouchableOpacity onPress={() => setSectorPickerTarget(null)} style={{ padding: 4 }}>
            <X size={20} color="#64748B" />
          </TouchableOpacity>
        </View>

        <View style={styles.searchBarContainer}>
          <Search size={16} color="#64748B" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchBarInput}
            placeholder="Search Industry Sector..."
            placeholderTextColor="#94A3B8"
            value={sectorSearch}
            onChangeText={handleSectorSearchChange}
            autoCorrect={false}
          />
          {sectorSearch.length > 0 && (
            <TouchableOpacity onPress={() => handleSectorSearchChange('')}>
              <X size={16} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.sectorListContainer}>
          {loadingSectors ? (
            <View style={styles.sectorLoadingBox}>
              <ActivityIndicator size="small" color="#0F0FBD" />
            </View>
          ) : sectorOptions.length === 0 ? (
            <View style={styles.sectorEmptyBox}>
              <Text style={styles.sectorEmptyText}>No industry sectors found</Text>
            </View>
          ) : (
            <ScrollView
              style={styles.sectorScrollView}
              contentContainerStyle={styles.sectorScrollContent}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {sectorOptions.map((item, index) => {
                const isSelected = activeSector === item;
                return (
                  <TouchableOpacity
                    key={item + index}
                    style={[
                      styles.sectorOptionItem,
                      isSelected && styles.sectorOptionItemSelected,
                    ]}
                    onPress={() => handleSelectSector(item)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.sectorOptionText,
                        isSelected && styles.sectorOptionTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {item}
                    </Text>
                    {isSelected && <Check size={16} color="#0F0FBD" strokeWidth={2.5} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {sectorPagination.total_pages > 1 && (
          <View style={styles.paginationRow}>
            <TouchableOpacity
              style={[
                styles.pageBtn,
                (!sectorPagination.has_prev || loadingSectors) && styles.pageBtnDisabled,
              ]}
              disabled={!sectorPagination.has_prev || loadingSectors}
              onPress={() => handleSectorPageChange(sectorPage - 1)}
            >
              <Text
                style={[
                  styles.pageBtnText,
                  (!sectorPagination.has_prev || loadingSectors) && styles.pageBtnTextDisabled,
                ]}
              >
                Previous
              </Text>
            </TouchableOpacity>

            <Text style={styles.pageInfoText}>
              Page {sectorPagination.page} of {sectorPagination.total_pages || 1}
            </Text>

            <TouchableOpacity
              style={[
                styles.pageBtn,
                (!sectorPagination.has_next || loadingSectors) && styles.pageBtnDisabled,
              ]}
              disabled={!sectorPagination.has_next || loadingSectors}
              onPress={() => handleSectorPageChange(sectorPage + 1)}
            >
              <Text
                style={[
                  styles.pageBtnText,
                  (!sectorPagination.has_next || loadingSectors) && styles.pageBtnTextDisabled,
                ]}
              >
                Next
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadVentures(true)}
            colors={['#FF6B00']}
            tintColor="#FF6B00"
          />
        }
      >
        {/* Top Breadcrumb */}
        <View style={styles.topBar}>
          <View style={styles.breadcrumbPath}>
            <Text style={styles.breadcrumbMuted}>StrideNex / VentureLab / </Text>
            <Text style={styles.breadcrumbActive}>My Ventures</Text>
          </View>
        </View>

        <PendingInvitesBanner
          count={invitationsCount}
          onPressView={() => {
            const parent = navigation.getParent();
            if (parent) parent.navigate('ModuleTabs', { screen: 'Team' });
            else navigation.navigate('Team');
          }}
        />

        {/* Page Header */}
        <View style={styles.pageHeader}>
          <View style={styles.pageHeaderLeft}>
            <Text style={styles.pageTitle}>My Ventures</Text>
            <Text style={styles.pageSubtitle}>
              Every idea you’re building, at every stage. Switch, duplicate or archive in a click.
            </Text>
          </View>

          {/* Single Orange Accent Button spanning full header width cleanly */}
          <TouchableOpacity
            style={[styles.createBtn, styles.headerCreateBtn]}
            onPress={() => {
              setActiveMenuId(null);
              setFormName('');
              setFormSector('Agriculture & Agro Products');
              setFormArchetype('');
              setFormDesc('');
              setShowCreateModal(true);
            }}
            activeOpacity={0.85}
          >
            <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.createBtnText}>Create New Venture</Text>
          </TouchableOpacity>
        </View>

        {/* Filters and Show Archived Row matching Web */}
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterPillsContainer}
          >
            {filters.map((f) => {
              const isSelected = activeFilter === f;
              const count = countFor(f);
              return (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterPill, isSelected ? styles.filterPillActive : styles.filterPillInactive]}
                  onPress={() => {
                    setFilter(f);
                    setActiveMenuId(null);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterPillText, isSelected && styles.filterPillTextActive]}>
                    {f}
                  </Text>
                  <View style={[styles.countBadge, isSelected ? styles.countBadgeActive : styles.countBadgeInactive]}>
                    <Text style={[styles.countBadgeText, isSelected && styles.countBadgeTextActive]}>
                      {count}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Show Archived Checkbox matching Web */}
          <TouchableOpacity
            style={styles.archivedToggle}
            onPress={() => {
              setShowArchived(!showArchived);
              setActiveMenuId(null);
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.checkboxBox, showArchived && styles.checkboxBoxChecked]}>
              {showArchived && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
            </View>
            <Archive size={15} color="#64748B" />
            <Text style={styles.archivedToggleText}>Show archived ({archivedCount})</Text>
          </TouchableOpacity>
        </View>

        {/* Loading Skeleton Cards */}
        {loading && !refreshing ? (
          <View style={styles.cardsGrid}>
            <VentureCardSkeleton />
            <VentureCardSkeleton />
            <VentureCardSkeleton />
          </View>
        ) : visible.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <FolderSearch size={28} color="#64748B" />
            </View>
            <Text style={styles.emptyTitle}>
              {showArchived ? "No archived ventures here" : filter === "All" ? "No ventures yet" : `No ventures in ${filter}`}
            </Text>
            <Text style={styles.emptySubtitle}>
              {filter === "All"
                ? "Every big company started as a small idea. Create your first venture to begin."
                : `None of your ${showArchived ? "archived " : ""}ventures are at the ${filter} stage yet.`}
            </Text>
            <TouchableOpacity
              style={styles.createBtn}
              onPress={() => {
                setFormName('');
                setFormSector('Agriculture & Agro Products');
                setFormArchetype('');
                setFormDesc('');
                setShowCreateModal(true);
              }}
              activeOpacity={0.85}
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.createBtnText}>Create New Venture</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Cards Grid */
          <View style={styles.cardsGrid}>
            {visible.map((v) => {
              const isActive = v.id === activeVentureId;
              const isMenuOpen = activeMenuId === v.id;
              const stageStyle = getStageBadgeStyle(v.stage);
              const isProgressHigh = v.progress >= 70;
              const isOwner = v.myPermission === 'Owner';
              const canEdit = v.myPermission !== 'Viewer';

              return (
                <View
                  key={v.id}
                  style={[
                    styles.ventureCard,
                    isActive && styles.ventureCardActive,
                    v.archived && styles.ventureCardArchived,
                  ]}
                >
                  {/* Top Header Row */}
                  <View style={styles.cardHeader}>
                    {/* Left Icon: Initial Square with Blue Gradient look */}
                    <View style={styles.initialBox}>
                      <Text style={styles.initialText}>{getInitials(v.name)}</Text>
                    </View>

                    {/* Middle: Title, Active tag, Badges */}
                    <View style={styles.cardHeaderMeta}>
                      <View style={styles.titleRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>{v.name}</Text>
                        {isActive && <Text style={styles.activeTag}>ACTIVE</Text>}
                      </View>
                      <View style={styles.badgeRow}>
                        <View style={styles.sectorBadge}>
                          <Text style={styles.sectorBadgeText}>{v.sector}</Text>
                        </View>
                        <View style={[styles.stageBadge, { backgroundColor: stageStyle.bg, borderColor: stageStyle.ring }]}>
                          <Text style={[styles.stageBadgeText, { color: stageStyle.text }]}>{v.stage}</Text>
                        </View>
                        {v.archived && (
                          <View style={styles.archivedBadge}>
                            <Text style={styles.archivedBadgeText}>Archived</Text>
                          </View>
                        )}
                        <SharedVentureBadge myPermission={v.myPermission} isShared={v.isShared} />
                      </View>
                    </View>

                    {/* 3-dots Menu Button */}
                    <TouchableOpacity
                      style={styles.dotsBtn}
                      onPress={() => setActiveMenuId(isMenuOpen ? null : v.id)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                      <MoreVertical size={18} color="#64748B" />
                    </TouchableOpacity>
                  </View>

                  {/* 3-dots Dropdown Menu matching Web VentureCard permission gates */}
                  {isMenuOpen && (
                    <View style={styles.dropdownMenu}>
                      {canEdit && (
                        <TouchableOpacity style={styles.dropdownItem} onPress={() => handleOpenEdit(v)}>
                          <Pencil size={14} color="#0F172A" style={{ marginRight: 8 }} />
                          <Text style={styles.dropdownItemText}>Edit Details</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity style={styles.dropdownItem} onPress={() => handleDuplicate(v)}>
                        <Copy size={14} color="#0F172A" style={{ marginRight: 8 }} />
                        <Text style={styles.dropdownItemText}>Duplicate</Text>
                      </TouchableOpacity>
                      {canEdit && (
                        <>
                          <View style={styles.dropdownDivider} />
                          <TouchableOpacity
                            style={styles.dropdownItem}
                            onPress={() => handleArchiveToggle(v)}
                          >
                            {v.archived ? (
                              <>
                                <ArchiveRestore size={14} color="#0F172A" style={{ marginRight: 8 }} />
                                <Text style={styles.dropdownItemText}>Restore</Text>
                              </>
                            ) : (
                              <>
                                <Archive size={14} color="#D97706" style={{ marginRight: 8 }} />
                                <Text style={[styles.dropdownItemText, { color: '#D97706' }]}>Archive</Text>
                              </>
                            )}
                          </TouchableOpacity>
                        </>
                      )}
                      {isOwner && (
                        <>
                          <View style={styles.dropdownDivider} />
                          <TouchableOpacity
                            style={[styles.dropdownItem, { borderBottomWidth: 0 }]}
                            onPress={() => handleOpenDelete(v)}
                          >
                            <Trash2 size={14} color="#DC2626" style={{ marginRight: 8 }} />
                            <Text style={[styles.dropdownItemText, { color: '#DC2626' }]}>Delete Venture</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  )}

                  {/* Description (2 lines clamp) */}
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {v.description}
                  </Text>

                  {/* Progress Row */}
                  <View style={styles.progressContainer}>
                    <View style={styles.progressLabelRow}>
                      <Text style={styles.progressLabel}>Venture progress</Text>
                      <Text style={styles.progressValue}>{v.progress}%</Text>
                    </View>
                    <View style={styles.progressBarTrack}>
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            width: `${v.progress}%`,
                            backgroundColor: isProgressHigh ? '#10B981' : '#0F0FBD',
                          },
                        ]}
                      />
                    </View>
                  </View>

                  {/* Next Milestone Box matching Web c16f525 */}
                  {!v.archived && (
                    <View style={styles.nextMilestoneBox}>
                      <Flag size={13} color="#EA580C" />
                      <Text style={styles.nextMilestoneText} numberOfLines={1}>
                        {v.roadmap?.next ? (
                          <>
                            Next: <Text style={{ fontWeight: '700' }}>{v.roadmap.next.title}</Text>
                            {v.roadmap.next.targetDate
                              ? ` · due ${formatShortDayMonth(v.roadmap.next.targetDate)}`
                              : ''}
                          </>
                        ) : v.roadmap?.milestonesTotal ? (
                          'All milestones complete 🎉'
                        ) : (
                          'No roadmap yet — start one in the Execution Hub.'
                        )}
                      </Text>
                    </View>
                  )}

                  {/* Timestamp with Calendar icon matching Web */}
                  <View style={styles.timestampRow}>
                    <Calendar size={13} color="#64748B" style={{ marginRight: 5 }} />
                    <Text style={styles.timestampText}>Updated {v.updatedTime}</Text>
                  </View>

                  {/* Footer: Ownership / Collaborators & Open Venture Action matching Web 36c0ebc */}
                  <View style={styles.cardFooter}>
                    <View style={styles.ownershipInline}>
                      <Users size={13} color="#64748B" />
                      <Text style={styles.ownershipInlineText} numberOfLines={1}>
                        {formatOwnershipFooter({
                          myPermission: v.myPermission,
                          collaboratorsCount: v.collaboratorsCount,
                        })}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.openVentureBtn,
                        isActive ? styles.openVentureBtnActive : styles.openVentureBtnInactive,
                      ]}
                      onPress={() => handleOpenVenture(v)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.openVentureBtnText,
                          isActive ? styles.openVentureBtnTextActive : styles.openVentureBtnTextInactive,
                        ]}
                      >
                        Open Venture
                      </Text>
                      <ArrowRight size={14} color={isActive ? '#FFFFFF' : '#0F172A'} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* 1. CREATE NEW VENTURE MODAL */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (sectorPickerTarget === 'create') {
            setSectorPickerTarget(null);
            return;
          }
          if (submitting) return;
          setShowCreateModal(false);
          setFormName('');
          setFormSector('Agriculture & Agro Products');
          setFormArchetype('');
          setFormDesc('');
        }}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalOverlay}>
            {sectorPickerTarget === 'create' ? (
              renderSectorPickerCard('create')
            ) : (
              <View style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.modalTitle}>Create New Venture</Text>
                    <Text style={styles.modalSubtitle}>Give your venture a name and a clear starting problem.</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setShowCreateModal(false);
                      setFormName('');
                      setFormSector('Agriculture & Agro Products');
                      setFormArchetype('');
                      setFormDesc('');
                    }}
                    disabled={submitting}
                    style={{ padding: 4 }}
                  >
                    <X size={20} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={{ maxHeight: 420 }}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <Text style={styles.inputLabel}>Venture Name</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="e.g. FarmFlow"
                    placeholderTextColor="#94A3B8"
                    value={formName}
                    onChangeText={setFormName}
                  />

                  <Text style={styles.inputLabel}>Industry Sector</Text>
                  <TouchableOpacity
                    style={styles.categoryPickerBtn}
                    onPress={() => openSectorPicker('create')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.categoryPickerText} numberOfLines={1}>{formSector}</Text>
                    <ChevronDown size={16} color="#64748B" />
                  </TouchableOpacity>

                  <ArchetypeSelectField value={formArchetype} onChange={setFormArchetype} />

                  <Text style={styles.inputLabel}>Description</Text>
                  <TextInput
                    style={[styles.modalInput, { height: 75, textAlignVertical: 'top' }]}
                    placeholder="What problem will your venture solve?"
                    placeholderTextColor="#94A3B8"
                    multiline
                    value={formDesc}
                    onChangeText={setFormDesc}
                  />
                </ScrollView>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => {
                      setShowCreateModal(false);
                      setFormName('');
                      setFormSector('Agriculture & Agro Products');
                      setFormArchetype('');
                      setFormDesc('');
                    }}
                    disabled={submitting}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
                    onPress={handleCreateVenture}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitBtnText}>Create Venture</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 2. EDIT / UPDATE VENTURE MODAL (Matches Web: Name, Sector, Tagline) */}
      <Modal
        visible={showEditModal && editingVenture !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (sectorPickerTarget === 'edit') {
            setSectorPickerTarget(null);
            return;
          }
          if (savingEdit) return;
          setShowEditModal(false);
          setEditingVenture(null);
        }}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalOverlay}>
            {sectorPickerTarget === 'edit' ? (
              renderSectorPickerCard('edit')
            ) : (
              <View style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.modalTitle}>Edit Venture</Text>
                    <Text style={styles.modalSubtitle}>Update your venture details.</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setShowEditModal(false);
                      setEditingVenture(null);
                    }}
                    style={{ padding: 4 }}
                  >
                    <X size={20} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={{ maxHeight: 420 }}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <Text style={styles.inputLabel}>Venture Name</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Venture name..."
                    placeholderTextColor="#94A3B8"
                  />

                  <Text style={styles.inputLabel}>Industry Sector</Text>
                  <TouchableOpacity
                    style={styles.categoryPickerBtn}
                    onPress={() => openSectorPicker('edit')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.categoryPickerText} numberOfLines={1}>{editSector}</Text>
                    <ChevronDown size={16} color="#64748B" />
                  </TouchableOpacity>

                  <ArchetypeSelectField value={editArchetype} onChange={setEditArchetype} />

                  <Text style={styles.inputLabel}>Description / Tagline</Text>
                  <TextInput
                    style={[styles.modalInput, { height: 75, textAlignVertical: 'top' }]}
                    value={editDesc}
                    onChangeText={setEditDesc}
                    placeholder="What problem does this venture solve?"
                    placeholderTextColor="#94A3B8"
                    multiline
                  />
                </ScrollView>

                {/* Action Buttons: Cancel/Save cleanly aligned inside modal, Delete Venture in separated Owner row */}
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => {
                      setShowEditModal(false);
                      setEditingVenture(null);
                    }}
                    disabled={savingEdit}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.submitBtn, !canSaveEdit && styles.submitBtnDisabled]}
                    onPress={handleSaveEdit}
                    disabled={!canSaveEdit}
                  >
                    {savingEdit ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitBtnText}>Save Changes</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {editingVenture && editingVenture.myPermission === 'Owner' && (
                  <View style={styles.editModalDangerRow}>
                    <TouchableOpacity
                      style={styles.modalDeleteBtn}
                      onPress={() => handleOpenDelete(editingVenture)}
                      disabled={savingEdit}
                    >
                      <Trash2 size={14} color="#DC2626" />
                      <Text style={styles.modalDeleteBtnText}>Delete Venture</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 3. DEDICATED DELETE VENTURE CONFIRMATION MODAL (Matches Web) */}
      <Modal visible={deletingVenture !== null} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxWidth: 380 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Delete venture?</Text>
              <TouchableOpacity onPress={() => setDeletingVenture(null)} style={{ padding: 4 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.deleteModalDesc}>
              {deletingVenture?.name} will be permanently deleted. This can’t be undone.
            </Text>
            <View style={styles.deleteModalWarningBox}>
              <Text style={styles.deleteModalWarningText}>
                Want to keep it around? Archive it instead — you can restore it any time.
              </Text>
            </View>
            <View style={[styles.modalActions, { marginTop: 20 }]}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setDeletingVenture(null)}
                disabled={isDeleting}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteConfirmBtn, isDeleting && { opacity: 0.7 }]}
                onPress={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.deleteConfirmBtnText}>Delete</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 5. VENTURE DETAILS BOTTOMSHEET MODAL (Opens on 'Open Venture', does not navigate to Overview) */}
      <Modal
        visible={showDetailsSheet && detailsVenture !== null}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowDetailsSheet(false);
          setDetailsVenture(null);
        }}
      >
        <TouchableOpacity
          style={styles.bottomSheetOverlay}
          activeOpacity={1}
          onPress={() => {
            setShowDetailsSheet(false);
            setDetailsVenture(null);
          }}
        >
          <TouchableOpacity
            style={styles.bottomSheetContainer}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Grab handle */}
            <View style={styles.sheetHandle} />

            {/* Header */}
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderLeft}>
                <View style={styles.sheetAvatar}>
                  <Text style={styles.sheetAvatarText}>
                    {detailsVenture?.name?.trim().charAt(0).toUpperCase() || 'V'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.sheetTitleRow}>
                    <Text style={styles.sheetTitle} numberOfLines={1}>
                      {detailsVenture?.name}
                    </Text>
                    <Text style={styles.sheetActiveTag}>
                      {detailsVenture?.archived ? 'ARCHIVED' : 'ACTIVE'}
                    </Text>
                  </View>
                  <Text style={styles.sheetSubtitle}>{detailsVenture?.id}</Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => {
                  setShowDetailsSheet(false);
                  setDetailsVenture(null);
                }}
                style={styles.sheetCloseBtn}
              >
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
              {/* Badges Row */}
              <View style={styles.sheetBadgesRow}>
                {detailsVenture?.sector ? (
                  <View style={styles.sheetBadgeSector}>
                    <Text style={styles.sheetBadgeSectorText}>{detailsVenture.sector}</Text>
                  </View>
                ) : null}
                {detailsVenture?.stage ? (
                  <View
                    style={[
                      styles.sheetBadgeStage,
                      { backgroundColor: getStageBadgeStyle(detailsVenture.stage).bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sheetBadgeStageText,
                        { color: getStageBadgeStyle(detailsVenture.stage).text },
                      ]}
                    >
                      {detailsVenture.stage}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Description Section */}
              <View style={styles.sheetSectionBox}>
                <Text style={styles.sheetSectionLabel}>Description / Tagline</Text>
                <Text style={styles.sheetDescText}>
                  {detailsVenture?.description || 'No description provided for this venture.'}
                </Text>
              </View>

              {/* Progress Section */}
              <View style={styles.sheetSectionBox}>
                <View style={styles.sheetProgressRow}>
                  <Text style={styles.sheetSectionLabel}>Venture progress</Text>
                  <Text style={styles.sheetProgressValue}>{detailsVenture?.progress ?? 0}%</Text>
                </View>
                <View style={styles.sheetProgressTrack}>
                  <View
                    style={[
                      styles.sheetProgressFill,
                      { width: `${Math.max(detailsVenture?.progress ?? 0, 0)}%` },
                    ]}
                  />
                </View>
              </View>

              {/* Key Details Grid */}
              <View style={styles.sheetGridBox}>
                <View style={styles.sheetGridItem}>
                  <Text style={styles.sheetGridLabel}>Stage</Text>
                  <Text style={styles.sheetGridValue}>{detailsVenture?.stage}</Text>
                </View>
                <View style={styles.sheetGridItem}>
                  <Text style={styles.sheetGridLabel}>Status</Text>
                  <Text style={styles.sheetGridValue}>
                    {detailsVenture?.archived ? 'Archived' : 'Active'}
                  </Text>
                </View>
                <View style={styles.sheetGridItem}>
                  <Text style={styles.sheetGridLabel}>Industry Sector</Text>
                  <Text style={styles.sheetGridValue} numberOfLines={1}>
                    {detailsVenture?.sector}
                  </Text>
                </View>
                <View style={styles.sheetGridItem}>
                  <Text style={styles.sheetGridLabel}>Last Updated</Text>
                  <Text style={styles.sheetGridValue}>{detailsVenture?.updatedTime}</Text>
                </View>
                {detailsVenture?.studentOwner ? (
                  <View style={[styles.sheetGridItem, { width: '100%' }]}>
                    <Text style={styles.sheetGridLabel}>Student Owner</Text>
                    <Text style={styles.sheetGridValue}>{detailsVenture.studentOwner}</Text>
                  </View>
                ) : null}
              </View>
            </ScrollView>

            {/* Bottom Sheet Actions */}
            <View style={styles.sheetActionsRow}>
              {detailsVenture?.myPermission !== 'Viewer' && (
                <TouchableOpacity
                  style={styles.sheetEditBtn}
                  onPress={() => {
                    if (detailsVenture) {
                      const target = detailsVenture;
                      setShowDetailsSheet(false);
                      setDetailsVenture(null);
                      handleOpenEdit(target);
                    }
                  }}
                >
                  <Pencil size={15} color="#0F172A" />
                  <Text style={styles.sheetEditBtnText}>Edit Details</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.sheetContinueBtn}
                onPress={() => {
                  if (detailsVenture) {
                    const target = detailsVenture;
                    setShowDetailsSheet(false);
                    setDetailsVenture(null);
                    const parent = navigation.getParent();
                    if (parent) {
                      parent.navigate('ModuleTabs', {
                        screen: 'Discovery',
                        params: { ventureId: target.id, ventureName: target.name },
                      });
                    } else {
                      navigation.navigate('Discovery', {
                        ventureId: target.id,
                        ventureName: target.name,
                      });
                    }
                  }
                }}
              >
                <Text style={styles.sheetContinueBtnText}>
                  {detailsVenture?.myPermission === 'Viewer'
                    ? 'View Discovery'
                    : 'Continue to Discovery'}
                </Text>
                <ArrowRight size={15} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  topBar: {
    marginBottom: 14,
  },
  breadcrumbPath: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breadcrumbMuted: {
    fontSize: 12,
    color: '#64748B',
  },
  breadcrumbActive: {
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '700',
  },
  pageHeader: {
    marginBottom: 16,
  },
  pageHeaderLeft: {
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 18,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF6B00',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignSelf: 'center',
  },
  headerCreateBtn: {
    alignSelf: 'stretch',
    paddingVertical: 11,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  filterSection: {
    marginBottom: 16,
    gap: 12,
  },
  filterPillsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 16,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterPillActive: {
    backgroundColor: '#0F0FBD',
    borderColor: '#0F0FBD',
  },
  filterPillInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  countBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  countBadgeInactive: {
    backgroundColor: '#F1F5F9',
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  countBadgeTextActive: {
    color: '#FFFFFF',
  },
  archivedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxBoxChecked: {
    backgroundColor: '#0F0FBD',
    borderColor: '#0F0FBD',
  },
  archivedToggleText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 30,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
  },
  cardsGrid: {
    gap: 14,
  },
  ventureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  ventureCardActive: {
    borderColor: '#C7D2FE',
    borderWidth: 2,
  },
  ventureCardArchived: {
    opacity: 0.75,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  initialBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  cardHeaderMeta: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  activeTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F0FBD',
    letterSpacing: 0.5,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  sectorBadge: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  sectorBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  stageBadge: {
    borderWidth: 1,
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  stageBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  archivedBadge: {
    backgroundColor: '#1E293B',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  archivedBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  dotsBtn: {
    padding: 4,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 50,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 100,
    width: 150,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  dropdownItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  cardDesc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
    marginTop: 10,
  },
  progressContainer: {
    marginTop: 12,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  nextMilestoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 10,
  },
  nextMilestoneText: {
    flex: 1,
    fontSize: 11,
    color: '#C2410C',
  },
  timestampText: {
    fontSize: 12,
    color: '#64748B',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
    flexWrap: 'wrap',
    gap: 8,
  },
  ownershipInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  ownershipInlineText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    flexShrink: 1,
  },
  footerBtnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  footerEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  footerEditBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  footerDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  footerDeleteBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  openVentureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 8,
    flexShrink: 0,
  },
  openVentureBtnActive: {
    backgroundColor: '#0F0FBD',
  },
  openVentureBtnInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  openVentureBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  openVentureBtnTextActive: {
    color: '#FFFFFF',
  },
  openVentureBtnTextInactive: {
    color: '#0F172A',
  },
  toastContainer: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 999,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
    marginTop: 8,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  categoryPickerBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#FFFFFF',
  },
  categoryPickerText: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  categoryDropdown: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    maxHeight: 180,
  },
  categoryOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  categoryOptionText: {
    fontSize: 13,
    color: '#334155',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  submitBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  editModalDangerRow: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    alignItems: 'flex-start',
  },
  modalDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  modalDeleteBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  deleteModalDesc: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
    marginBottom: 14,
  },
  deleteModalWarningBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  deleteModalWarningText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
  },
  deleteConfirmBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
    minWidth: 90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteConfirmBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* In-modal Master Search Dropdown Styles */
  modalPickerCard: {
    maxHeight: 520,
    height: 480,
  },
  modalCardPicker: {
    maxHeight: 520,
    minHeight: 460,
  },
  sectorListContainer: {
    flex: 1,
    marginVertical: 4,
    minHeight: 220,
    maxHeight: 300,
  },
  sectorScrollView: {
    flex: 1,
  },
  sectorScrollContent: {
    paddingBottom: 8,
  },
  sectorLoadingBox: {
    padding: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectorEmptyBox: {
    padding: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectorEmptyText: {
    color: '#64748B',
    fontSize: 13,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    padding: 0,
  },
  sectorOptionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    borderRadius: 6,
  },
  sectorOptionItemSelected: {
    backgroundColor: '#EEF2FF',
  },
  sectorOptionText: {
    fontSize: 13,
    color: '#334155',
    flex: 1,
  },
  sectorOptionTextSelected: {
    color: '#0F0FBD',
    fontWeight: '700',
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 4,
  },
  pageBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  pageBtnDisabled: {
    backgroundColor: '#E2E8F0',
  },
  pageBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pageBtnTextDisabled: {
    color: '#94A3B8',
  },
  pageInfoText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Venture Details BottomSheet Styles */
  bottomSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  bottomSheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    maxHeight: '82%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 20,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 14,
  },
  sheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  sheetAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetAvatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  sheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  sheetActiveTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F0FBD',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sheetSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  sheetBadgeSector: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  sheetBadgeSectorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  sheetBadgeStage: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  sheetBadgeStageText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
  },
  sheetSectionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  sheetSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  sheetDescText: {
    fontSize: 13,
    color: '#1E293B',
    lineHeight: 19,
  },
  sheetProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sheetProgressValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  sheetProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  sheetProgressFill: {
    height: '100%',
    backgroundColor: '#0F0FBD',
    borderRadius: 3,
  },
  sheetGridBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 16,
    gap: 10,
  },
  sheetGridItem: {
    width: '47%',
    paddingVertical: 4,
  },
  sheetGridLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 2,
  },
  sheetGridValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  sheetActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  sheetEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sheetEditBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  sheetContinueBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
  },
  sheetContinueBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  skeletonBox: {
    backgroundColor: '#E2E8F0',
  },
});
