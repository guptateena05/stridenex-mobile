import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import {
  Rocket,
  Sparkles,
  CheckCircle2,
  Gauge,
  Lightbulb,
  Plus,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Flag,
  Calendar,
  Check,
  Loader,
  Circle,
  X,
  Search,
  Users,
} from 'lucide-react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import {
  getVentures,
  createVenture,
  getMasterIndustrySectors,
  MasterPagination,
  ApiVenture,
} from '../../../api/venture.services';
import { executionService } from '../../../api/execution.services';
import { teamService, toPermission, type VenturePermission } from '../../../api/team.services';
import { useToast } from '../../../context/ToastContext';
import {
  VentureSwitcherModal,
  DropdownAnchor,
} from '../../../components/venturelab/shared/VentureSwitcherModal';
import { ArchetypeSelectField } from '../../../components/venturelab/shared/ArchetypeSelectField';
import {
  PendingInvitesBanner,
  ReadOnlyAccessBanner,
  SharedVentureBadge,
} from '../../../components/venturelab/shared/VentureBanners';
import {
  computeJourneySteps,
  formatOwnershipFooter,
  formatShortDayMonth,
  summarizeRoadmap,
  weightedVentureProgress,
  type RoadmapSummary,
} from '../../../components/venturelab/shared/ventureProgress';

interface VentureItem {
  id: string;
  name: string;
  stage: string;
  sector: string;
  description: string;
  progress: number;
  updatedTime: string;
  studentOwner?: string;
  archived?: boolean;
  myPermission: VenturePermission;
  isShared: boolean;
  collaboratorsCount?: number;
  roadmap?: RoadmapSummary;
  raw?: ApiVenture;
}

const DEFAULT_SECTORS = [
  'HR & Recruitment',
  'Food & Beverage',
  'Energy & Power',
  'Hospitality & Tourism',
  'Agriculture & Agro Products',
  'Retail & E-commerce',
  'Construction & Infrastructure',
  'Education & Training',
  'Information Services',
  'Research & Development',
  'Healthcare & Pharma:',
  'Financial Services',
  'Utilities',
  'Manufacturing',
];

const getStageBadgeColors = (stage?: string) => {
  switch (stage) {
    case 'Story':
    case 'Validation':
      return { bg: '#FEF3C7', text: '#B45309' };
    case 'Ideation':
      return { bg: '#F3E8FF', text: '#6B21A8' };
    case 'Development':
    case 'Canvas':
      return { bg: '#DBEAFE', text: '#1E40AF' };
    case 'Launch':
    case 'Launch Ready':
      return { bg: '#DCFCE7', text: '#166534' };
    case 'Discovery':
    default:
      return { bg: '#FAF5FF', text: '#7C3AED' };
  }
};

export const VentureLabDashboardScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { showToast } = useToast();

  // User state
  const [firstName, setFirstName] = useState<string>('Founder');

  // Ventures state
  const [ventures, setVentures] = useState<VentureItem[]>([]);
  const [archivedCount, setArchivedCount] = useState<number>(0);
  const [activeVentureId, setActiveVentureId] = useState<string>('');
  const [showVenturePicker, setShowVenturePicker] = useState<boolean>(false);
  const [dropdownAnchor, setDropdownAnchor] = useState<DropdownAnchor | null>(null);
  const ventureTriggerRef = useRef<any>(null);

  const openVenturePicker = () => {
    if (ventureTriggerRef.current?.measureInWindow) {
      ventureTriggerRef.current.measureInWindow(
        (x: number, y: number, width: number, height: number) => {
          setDropdownAnchor({ x, y, width, height });
          setShowVenturePicker(true);
        }
      );
    } else {
      setDropdownAnchor(null);
      setShowVenturePicker(true);
    }
  };

  // Metrics
  const [completedMilestonesCount, setCompletedMilestonesCount] = useState<number>(0);
  const [invitationsCount, setInvitationsCount] = useState<number>(0);

  // Create Modal state
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [newVentureName, setNewVentureName] = useState<string>('');
  const [newVentureSector, setNewVentureSector] = useState<string>('Agriculture & Agro Products');
  const [newVentureArchetype, setNewVentureArchetype] = useState<string>('');
  const [newVentureStage] = useState<string>('Discovery');
  const [newVentureDesc, setNewVentureDesc] = useState<string>('');

  // Industry Sector picker state
  const [isSelectingSector, setIsSelectingSector] = useState<boolean>(false);
  const [sectorSearch, setSectorSearch] = useState<string>('');
  const [sectorPage, setSectorPage] = useState<number>(1);
  const [sectorOptions, setSectorOptions] = useState<string[]>(DEFAULT_SECTORS);
  const [sectorPagination, setSectorPagination] = useState<MasterPagination>({
    page: 1,
    page_size: 20,
    total_count: DEFAULT_SECTORS.length,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });
  const [loadingSectors, setLoadingSectors] = useState<boolean>(false);

  // Load user name
  const loadUserName = useCallback(async () => {
    try {
      const email = await AsyncStorage.getItem('user_email');
      const userData = await AsyncStorage.getItem('user_data');
      if (userData) {
        try {
          const parsed = JSON.parse(userData);
          if (parsed.first_name) {
            setFirstName(parsed.first_name);
            return;
          }
          if (parsed.full_name) {
            setFirstName(parsed.full_name.split(' ')[0]);
            return;
          }
        } catch {
          // ignore
        }
      }
      if (email) {
        const prefix = email.split('@')[0];
        setFirstName(prefix);
      }
    } catch {
      // ignore
    }
  }, []);

  // Fetch Master Industry Sectors
  const fetchSectors = async (page = 1, search = '') => {
    try {
      setLoadingSectors(true);
      const res = await getMasterIndustrySectors(page, search);
      if (res.data && res.data.length > 0) {
        setSectorOptions(res.data);
        setSectorPagination(res.pagination);
        setSectorPage(page);
      }
    } catch (err) {
      console.warn('Error fetching sectors in Dashboard:', err);
    } finally {
      setLoadingSectors(false);
    }
  };

  useEffect(() => {
    fetchSectors(1, '');
    loadUserName();
  }, [loadUserName]);

  // Load all ventures + invitations + live roadmap & collaborator counts matching Web c16f525 / 36c0ebc
  const loadVentures = async (targetVentureId?: string) => {
    let liveVentures: ApiVenture[] = [];
    try {
      const [apiList, invites] = await Promise.all([
        getVentures(),
        teamService.getMyInvitations().catch(() => []),
      ]);
      setInvitationsCount(invites.length);

      if (Array.isArray(apiList) && apiList.length > 0) {
        const live = apiList.filter((v) => v.status !== 'Archived');
        liveVentures = live;
        const archived = apiList.filter((v) => v.status === 'Archived');
        setArchivedCount(archived.length);

        const mapped: VentureItem[] = live.map((v) => {
          const perm = toPermission(v.my_permission) ?? 'Owner';
          const fallbackProgress = weightedVentureProgress({ stage: v.stage });
          const rawProgress =
            typeof v.overall_progress === 'number' && Number.isFinite(v.overall_progress)
              ? Math.round(v.overall_progress)
              : fallbackProgress;
          return {
            id: v.name,
            name: v.venture_name || v.name,
            stage: v.stage || 'Discovery',
            sector: v.industry_sector || 'General',
            description: v.tagline || '',
            progress: rawProgress,
            updatedTime: formatRelativeTime(v.modified || v.creation),
            studentOwner: v.student_owner || '',
            archived: false,
            myPermission: perm,
            isShared: !!Number(v.is_shared) || perm !== 'Owner',
            raw: v,
          };
        });

        setVentures(mapped);

        // Determine active venture
        const storedId = targetVentureId || (await AsyncStorage.getItem('activeVentureId'));
        if (storedId && mapped.some((v) => v.id === storedId)) {
          setActiveVentureId(storedId);
        } else if (mapped.length > 0) {
          setActiveVentureId(mapped[0].id);
          await AsyncStorage.setItem('activeVentureId', mapped[0].id);
          await AsyncStorage.setItem('activeVentureName', mapped[0].name);
        }
      } else {
        setVentures([]);
        setArchivedCount(0);
      }
    } catch (err) {
      console.warn('Error fetching ventures in Dashboard:', err);
    }

    if (liveVentures.length === 0) {
      setCompletedMilestonesCount(0);
      return;
    }

    try {
      const extras = await Promise.all(
        liveVentures.map(async (v) => {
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
      const totalDoneMilestones = extras.reduce((n, e) => n + e.roadmap.milestonesDone, 0);
      setCompletedMilestonesCount(totalDoneMilestones);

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
      setCompletedMilestonesCount(0);
    }
  };

  useFocusEffect(
    useCallback(() => {
      const targetId = route?.params?.ventureId;
      if (targetId) {
        setActiveVentureId(targetId);
      }
      loadVentures(targetId);
    }, [route?.params?.ventureId])
  );

  // Active venture object
  const activeVenture = useMemo(() => {
    return ventures.find((v) => v.id === activeVentureId) || ventures[0] || null;
  }, [ventures, activeVentureId]);

  // Ordered active ventures matching web: active venture first, then remaining
  const orderedVentures = useMemo(() => {
    return [...ventures].sort((a, b) => (a.id === activeVentureId ? -1 : b.id === activeVentureId ? 1 : 0));
  }, [ventures, activeVentureId]);

  // Overall average progress across active ventures
  const avgProgress = useMemo(() => {
    if (ventures.length === 0) return 0;
    const total = ventures.reduce((acc, v) => acc + (v.progress || 0), 0);
    return Math.round(total / ventures.length);
  }, [ventures]);

  // Dynamic Startup Journey steps matching Web c16f525 utils.ts journeySteps()
  const computedJourney = useMemo(() => {
    const res = computeJourneySteps({
      stage: activeVenture?.stage,
      roadmap: activeVenture?.roadmap,
      collaboratorsCount: activeVenture?.collaboratorsCount,
    });
    return {
      completedCount: res.completedCount,
      steps: res.steps.map((s) => ({
        ...s,
        status: s.status === 'Done' ? 'Completed' : s.status,
      })),
    };
  }, [activeVenture]);

  // Switch active venture
  const handleSelectVenture = async (venture: VentureItem) => {
    setShowVenturePicker(false);
    setActiveVentureId(venture.id);
    await AsyncStorage.setItem('activeVentureId', venture.id);
    await AsyncStorage.setItem('activeVentureName', venture.name);
    showToast(`Active venture: "${venture.name}"`, 'info');
  };

  // Open venture: matches web openVenture - lands the founder on their journey step in progress
  const handleOpenVenture = async (venture: VentureItem) => {
    setActiveVentureId(venture.id);
    await AsyncStorage.setItem('activeVentureId', venture.id);
    await AsyncStorage.setItem('activeVentureName', venture.name);
    showToast(`Active venture: "${venture.name}"`, 'info');

    const st = venture.stage || 'Discovery';
    const p = venture.progress || 0;
    const parent = navigation.getParent();

    let targetScreen = 'Discovery';
    if (st === 'Discovery' && p < 20) {
      targetScreen = 'Discovery';
    } else if (['Story', 'Ideation', 'Discovery'].includes(st) && p < 50) {
      targetScreen = 'Canvas';
    } else if (['Validation', 'Development'].includes(st) && p < 80) {
      targetScreen = 'Execution';
    } else {
      targetScreen = 'Team';
    }

    if (parent) {
      parent.navigate('ModuleTabs', {
        screen: targetScreen,
        params: { ventureId: venture.id, ventureName: venture.name },
      });
    } else {
      navigation.navigate(targetScreen, {
        ventureId: venture.id,
        ventureName: venture.name,
      });
    }
  };

  // Create Venture
  const handleCreateVenture = async () => {
    if (!newVentureName.trim()) {
      Alert.alert('Required Field', 'Please enter a venture name.');
      return;
    }

    const name = newVentureName.trim();
    const sector = newVentureSector.trim() || 'Agriculture & Agro Products';
    const desc = newVentureDesc.trim();
    const stage = newVentureStage;

    try {
      setSubmitting(true);
      const res = await createVenture({
        venture_name: name,
        industry_sector: sector,
        archetype: newVentureArchetype || null,
        tagline: desc,
        stage,
      });

      const newId =
        res?.data?.name ||
        res?.message?.data?.name ||
        res?.message?.name ||
        `VEN-${Date.now()}`;

      const created: VentureItem = {
        id: newId,
        name,
        stage,
        sector,
        description: desc,
        progress: 0,
        updatedTime: 'Updated just now',
        myPermission: 'Owner',
        isShared: false,
      };

      setVentures([created, ...ventures]);
      setActiveVentureId(newId);
      await AsyncStorage.setItem('activeVentureId', newId);
      await AsyncStorage.setItem('activeVentureName', name);

      setNewVentureName('');
      setNewVentureSector('Agriculture & Agro Products');
      setNewVentureArchetype('');
      setNewVentureDesc('');
      setShowCreateModal(false);
      showToast(`Venture "${name}" created successfully`, 'success');
      loadVentures();

      // Redirect user directly to Idea Discovery when newly created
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
    } catch (err) {
      console.error('Create venture error:', err);
      showToast('Could not create venture. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Breadcrumb & Venture Switcher */}
        <View style={styles.breadcrumbBar}>
          <View style={styles.breadcrumbRightRow}>
            <Text style={styles.breadcrumbPathText}>
              StrideNex / VentureLab / <Text style={styles.breadcrumbActiveText}>Overview</Text>
            </Text>

            {/* Venture Pill Selector */}
            {activeVenture && (
              <View ref={ventureTriggerRef} collapsable={false}>
                <TouchableOpacity
                  style={styles.venturePill}
                  onPress={openVenturePicker}
                  activeOpacity={0.8}
                >
                  <View style={styles.ventureAvatar}>
                    <Text style={styles.ventureAvatarText}>
                      {activeVenture.name.trim().charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.venturePillName} numberOfLines={1}>
                    {activeVenture.name}
                  </Text>
                  <View style={[styles.stageTag, { backgroundColor: getStageBadgeColors(activeVenture.stage).bg }]}>
                    <Text style={[styles.stageTagText, { color: getStageBadgeColors(activeVenture.stage).text }]}>
                      {activeVenture.stage}
                    </Text>
                  </View>
                  <ChevronDown size={14} color="#64748B" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* Invitations & Read-Only Banners matching Web */}
        <PendingInvitesBanner
          count={invitationsCount}
          onPressView={() => {
            const parent = navigation.getParent();
            if (parent) parent.navigate('ModuleTabs', { screen: 'Team' });
            else navigation.navigate('Team');
          }}
        />
        {activeVenture?.myPermission === 'Viewer' && <ReadOnlyAccessBanner />}

        {/* Page Header: Welcome back, {firstName} 👋 matching Web */}
        <View style={styles.pageHeader}>
          <View style={styles.pageHeaderLeft}>
            <Text style={styles.welcomeTitle}>Welcome back, {firstName} 👋</Text>
            <Text style={styles.welcomeSubtitle}>
              Your founder cockpit — every venture, milestone and next step in one place.
            </Text>
          </View>

          {/* Action Buttons matching Web */}
          <View style={styles.headerActionRow}>
            <TouchableOpacity
              style={styles.outlineExploreBtn}
              onPress={() => {
                const parent = navigation.getParent();
                if (parent) {
                  parent.navigate('ModuleTabs', { screen: 'Discovery' });
                } else {
                  navigation.navigate('Discovery');
                }
              }}
              activeOpacity={0.8}
            >
              <Lightbulb size={16} color="#0F172A" />
              <Text style={styles.outlineExploreBtnText}>Explore My Ideas</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryCreateBtn}
              onPress={() => setShowCreateModal(true)}
              activeOpacity={0.85}
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.primaryCreateBtnText}>Create New Venture</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 4 Metric KPI Cards matching Web & other modules single-row layout */}
        <View style={styles.metricsRow}>
          {/* 1. Active Ventures */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) parent.navigate('ModuleTabs', { screen: 'My Ventures' });
              else navigation.navigate('My Ventures');
            }}
            activeOpacity={0.8}
          >
            <View style={[styles.metricIconBox, { backgroundColor: '#EFF6FF' }]}>
              <Rocket size={18} color="#0F0FBD" />
            </View>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {ventures.length}
            </Text>
            <Text style={styles.metricLabel} numberOfLines={2}>
              Active Ventures
            </Text>
          </TouchableOpacity>

          {/* 2. Ideas Explored */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) parent.navigate('ModuleTabs', { screen: 'Discovery' });
              else navigation.navigate('Discovery');
            }}
            activeOpacity={0.8}
          >
            <View style={[styles.metricIconBox, { backgroundColor: '#F5F3FF' }]}>
              <Sparkles size={18} color="#7C3AED" />
            </View>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {ventures.length + archivedCount}
            </Text>
            <Text style={styles.metricLabel} numberOfLines={2}>
              Ideas Explored
            </Text>
          </TouchableOpacity>

          {/* 3. Completed Milestones */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) parent.navigate('ModuleTabs', { screen: 'Execution' });
              else navigation.navigate('Execution');
            }}
            activeOpacity={0.8}
          >
            <View style={[styles.metricIconBox, { backgroundColor: '#ECFDF5' }]}>
              <CheckCircle2 size={18} color="#059669" />
            </View>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {completedMilestonesCount}
            </Text>
            <Text style={styles.metricLabel} numberOfLines={2}>
              Completed Milestones
            </Text>
          </TouchableOpacity>

          {/* 4. Overall Progress */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) parent.navigate('ModuleTabs', { screen: 'Canvas' });
              else navigation.navigate('Canvas');
            }}
            activeOpacity={0.8}
          >
            <View style={[styles.metricIconBox, { backgroundColor: '#FFF7ED' }]}>
              <Gauge size={18} color="#EA580C" />
            </View>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {avgProgress}%
            </Text>
            <Text style={styles.metricLabel} numberOfLines={2}>
              Overall Progress
            </Text>
          </TouchableOpacity>
        </View>

        {/* Section 1: Active ventures */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Active ventures</Text>
            <TouchableOpacity
              onPress={() => {
                const parent = navigation.getParent();
                if (parent) parent.navigate('ModuleTabs', { screen: 'My Ventures' });
                else navigation.navigate('My Ventures');
              }}
            >
              <Text style={styles.viewAllText}>View all</Text>
            </TouchableOpacity>
          </View>

          {/* Venture Card(s) matching Web OverviewView: lists all active ventures with active first */}
          {orderedVentures.length > 0 ? (
            <View style={{ gap: 14 }}>
              {orderedVentures.map((v) => {
                const isActive = v.id === activeVentureId;
                const stageColors = getStageBadgeColors(v.stage);
                const isProgressHigh = v.progress >= 70;

                return (
                  <View
                    key={v.id}
                    style={[
                      styles.ventureCard,
                      isActive && { borderColor: '#0F0FBD', borderWidth: 1.5 },
                    ]}
                  >
                    <View style={styles.ventureCardHeader}>
                      {/* Initials Badge */}
                      <View style={styles.ventureInitialsBox}>
                        <Text style={styles.ventureInitialsText}>
                          {v.name.trim().charAt(0).toUpperCase()}
                        </Text>
                      </View>

                      {/* Title & ACTIVE tag */}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.ventureTitleRow}>
                          <Text style={styles.ventureNameText} numberOfLines={1}>
                            {v.name}
                          </Text>
                          {isActive && <Text style={styles.activeLabel}>ACTIVE</Text>}
                        </View>

                        {/* Sector, Stage & Shared Badges */}
                        <View style={styles.tagRow}>
                          {v.sector ? (
                            <View style={styles.sectorBadge}>
                              <Text style={styles.sectorBadgeText}>{v.sector}</Text>
                            </View>
                          ) : null}
                          <View style={[styles.stageBadge, { backgroundColor: stageColors.bg }]}>
                            <Text style={[styles.stageBadgeText, { color: stageColors.text }]}>
                              {v.stage}
                            </Text>
                          </View>
                          <SharedVentureBadge myPermission={v.myPermission} isShared={v.isShared} />
                        </View>
                      </View>
                    </View>

                    {/* Tagline / Description */}
                    <Text style={styles.ventureDescText} numberOfLines={2}>
                      {v.description || 'No tagline yet — add one from Edit details.'}
                    </Text>

                    {/* Venture Progress Bar */}
                    <View style={styles.progressContainer}>
                      <View style={styles.progressHeaderRow}>
                        <Text style={styles.progressLabelText}>Venture progress</Text>
                        <Text style={styles.progressValueText}>{v.progress}%</Text>
                      </View>
                      <View style={styles.progressBarTrack}>
                        <View
                          style={[
                            styles.progressBarFill,
                            {
                              width: `${Math.max(v.progress, 0)}%`,
                              backgroundColor: isProgressHigh ? '#10B981' : '#0F0FBD',
                            },
                          ]}
                        />
                      </View>
                    </View>

                    {/* Next Milestone Box matching Web c16f525 */}
                    <View style={styles.nextMilestoneBox}>
                      <Flag size={14} color="#EA580C" style={{ marginTop: 1 }} />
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

                    {/* Updated Timestamp Row */}
                    <View style={styles.updatedTimeRow}>
                      <Calendar size={13} color="#64748B" />
                      <Text style={styles.updatedTimeText}>{v.updatedTime}</Text>
                    </View>

                    {/* Card Footer: Ownership summary + Open Venture button */}
                    <View style={styles.ventureCardFooter}>
                      <View style={styles.ownershipInline}>
                        <Users size={12} color="#64748B" />
                        <Text style={styles.ownershipInlineText} numberOfLines={1}>
                          {formatOwnershipFooter({
                            myPermission: v.myPermission,
                            collaboratorsCount: v.collaboratorsCount,
                          })}
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={[styles.openVentureBtn, !isActive && { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }]}
                        onPress={() => handleOpenVenture(v)}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.openVentureBtnText, !isActive && { color: '#0F172A' }]}>Open Venture</Text>
                        <ArrowRight size={14} color={isActive ? '#FFFFFF' : '#0F172A'} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No active ventures found.</Text>
            </View>
          )}
        </View>

        {/* Section 2: Startup Journey matching Web StartupJourneyProgress.tsx */}
        <View style={styles.journeyCard}>
          <View style={styles.journeyHeaderRow}>
            <View>
              <Text style={styles.journeyTitle}>Startup Journey</Text>
              <Text style={styles.journeySubtitle}>{activeVenture?.name || 'Venture'}</Text>
            </View>
            <View style={styles.journeyProgressBadge}>
              <Text style={styles.journeyProgressBadgeText}>{computedJourney.completedCount}/4</Text>
            </View>
          </View>

          {/* 4 Sequential Steps */}
          <View style={styles.journeyStepper}>
            {computedJourney.steps.map((step, idx) => {
              const isLast = idx === computedJourney.steps.length - 1;
              const isDone = step.status === 'Completed';
              const isInProgress = step.status === 'In Progress';

              return (
                <TouchableOpacity
                  key={step.key}
                  style={[styles.journeyStepRow, isLast && { paddingBottom: 0 }]}
                  onPress={() => {
                    const parent = navigation.getParent();
                    if (parent) parent.navigate('ModuleTabs', { screen: step.screen });
                    else navigation.navigate(step.screen);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.journeyTimelineCol}>
                    <View
                      style={[
                        isDone
                          ? styles.journeyDotDone
                          : isInProgress
                            ? styles.journeyDotActive
                            : styles.journeyDotUpcoming,
                      ]}
                    >
                      {isDone ? (
                        <Check size={14} color="#FFFFFF" strokeWidth={3} />
                      ) : isInProgress ? (
                        <Loader size={14} color="#FFFFFF" />
                      ) : (
                        <Circle size={8} color="#94A3B8" />
                      )}
                    </View>
                    {!isLast && (
                      <View
                        style={[
                          styles.journeyLine,
                          isDone && { backgroundColor: '#10B981' },
                        ]}
                      />
                    )}
                  </View>
                  <View style={styles.journeyStepContent}>
                    <View style={styles.journeyStepTextCol}>
                      <Text style={styles.journeyStepTitle}>{step.title}</Text>
                      <Text style={styles.journeyStepDesc}>{step.desc}</Text>
                      <View
                        style={
                          isDone
                            ? styles.completedBadge
                            : isInProgress
                              ? styles.inProgressBadge
                              : styles.upcomingBadge
                        }
                      >
                        <Text
                          style={
                            isDone
                              ? styles.completedBadgeText
                              : isInProgress
                                ? styles.inProgressBadgeText
                                : styles.upcomingBadgeText
                          }
                        >
                          {step.status}
                        </Text>
                      </View>
                    </View>
                    <ChevronRight size={16} color="#94A3B8" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <VentureSwitcherModal
        visible={showVenturePicker}
        anchor={dropdownAnchor}
        ventures={ventures.map((v) => ({
          id: v.id,
          name: v.name,
          stage: v.stage,
          sector: v.sector,
          archived: v.archived,
          raw: v.raw,
        }))}
        activeVentureId={activeVentureId}
        onClose={() => setShowVenturePicker(false)}
        onSelect={(item) => {
          const found = ventures.find((v) => v.id === item.id);
          if (found) {
            handleSelectVenture(found);
          }
        }}
        onCreateNew={() => setShowCreateModal(true)}
      />

      {/* Create Venture Modal (Sector picker renders inside the same Modal for iOS UIKit compatibility) */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (isSelectingSector) {
            setIsSelectingSector(false);
            return;
          }
          setShowCreateModal(false);
          setNewVentureName('');
          setNewVentureSector('Agriculture & Agro Products');
          setNewVentureArchetype('');
          setNewVentureDesc('');
          setIsSelectingSector(false);
          setSectorSearch('');
        }}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalBackdrop}>
            {isSelectingSector ? (
              <View style={styles.sectorPickerCard}>
                <View style={styles.sectorPickerHeader}>
                  <Text style={styles.sectorPickerTitle}>Select Industry Sector</Text>
                  <TouchableOpacity onPress={() => setIsSelectingSector(false)}>
                    <X size={18} color="#64748B" />
                  </TouchableOpacity>
                </View>

                {/* Search Input */}
                <View style={styles.sectorSearchRow}>
                  <Search size={16} color="#94A3B8" />
                  <TextInput
                    style={styles.sectorSearchInput}
                    placeholder="Search Industry Sector..."
                    placeholderTextColor="#94A3B8"
                    value={sectorSearch}
                    onChangeText={(text) => {
                      setSectorSearch(text);
                      fetchSectors(1, text);
                    }}
                  />
                </View>

                {/* Sector List */}
                {loadingSectors ? (
                  <View style={{ padding: 24, alignItems: 'center' }}>
                    <ActivityIndicator size="small" color="#0F0FBD" />
                  </View>
                ) : (
                  <ScrollView
                    style={{ maxHeight: 240 }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                  >
                    {sectorOptions.map((sector) => {
                      const isSelected = newVentureSector === sector;
                      return (
                        <TouchableOpacity
                          key={sector}
                          style={[
                            styles.sectorOptionRow,
                            isSelected && styles.sectorOptionRowSelected,
                          ]}
                          onPress={() => {
                            setNewVentureSector(sector);
                            setIsSelectingSector(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.sectorOptionText,
                              isSelected && styles.sectorOptionTextSelected,
                            ]}
                          >
                            {sector}
                          </Text>
                          {isSelected && <Check size={16} color="#0F0FBD" strokeWidth={2.5} />}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}

                {/* Pagination controls */}
                {sectorPagination.total_pages > 1 && (
                  <View style={styles.sectorPaginationRow}>
                    <TouchableOpacity
                      style={[
                        styles.paginationBtn,
                        !sectorPagination.has_prev && styles.paginationBtnDisabled,
                      ]}
                      disabled={!sectorPagination.has_prev}
                      onPress={() => fetchSectors(sectorPage - 1, sectorSearch)}
                    >
                      <Text style={styles.paginationBtnText}>Previous</Text>
                    </TouchableOpacity>

                    <Text style={styles.paginationPageText}>
                      Page {sectorPagination.page} of {sectorPagination.total_pages}
                    </Text>

                    <TouchableOpacity
                      style={[
                        styles.paginationBtn,
                        !sectorPagination.has_next && styles.paginationBtnDisabled,
                      ]}
                      disabled={!sectorPagination.has_next}
                      onPress={() => fetchSectors(sectorPage + 1, sectorSearch)}
                    >
                      <Text style={styles.paginationBtnText}>Next</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.createModalCard}>
                <View style={styles.createModalHeader}>
                  <View>
                    <Text style={styles.createModalTitle}>Create New Venture</Text>
                    <Text style={styles.createModalSubtitle}>
                      Give your venture a name and a clear starting problem.
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setShowCreateModal(false);
                      setNewVentureName('');
                      setNewVentureSector('Agriculture & Agro Products');
                      setNewVentureArchetype('');
                      setNewVentureDesc('');
                      setIsSelectingSector(false);
                      setSectorSearch('');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={20} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  {/* Venture Name */}
                  <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Venture Name</Text>
                    <TextInput
                      style={styles.formInput}
                      value={newVentureName}
                      onChangeText={setNewVentureName}
                      placeholder="e.g. DairyConnect"
                      placeholderTextColor="#94A3B8"
                      maxLength={60}
                    />
                  </View>

                  {/* Industry Sector Dropdown */}
                  <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Industry Sector</Text>
                    <TouchableOpacity
                      style={styles.dropdownTrigger}
                      onPress={() => {
                        setSectorSearch('');
                        fetchSectors(1, '');
                        setIsSelectingSector(true);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                        {newVentureSector}
                      </Text>
                      <ChevronDown size={18} color="#64748B" />
                    </TouchableOpacity>
                  </View>

                  {/* Solution Type (optional) */}
                  <ArchetypeSelectField value={newVentureArchetype} onChange={setNewVentureArchetype} />

                  {/* Description / Tagline */}
                  <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Description / Tagline</Text>
                    <TextInput
                      style={[styles.formInput, styles.formTextarea]}
                      value={newVentureDesc}
                      onChangeText={setNewVentureDesc}
                      placeholder="What starting problem does this solve?"
                      placeholderTextColor="#94A3B8"
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                    />
                  </View>
                </ScrollView>

                {/* Modal Actions */}
                <View style={styles.createModalActions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => {
                      setShowCreateModal(false);
                      setNewVentureName('');
                      setNewVentureSector('Agriculture & Agro Products');
                      setNewVentureArchetype('');
                      setNewVentureDesc('');
                      setIsSelectingSector(false);
                      setSectorSearch('');
                    }}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.submitCreateBtn, submitting && styles.submitCreateBtnDisabled]}
                    disabled={submitting}
                    onPress={handleCreateVenture}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitCreateBtnText}>Create Venture</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

// Helper relative time formatter
function formatRelativeTime(dateStr?: string | null): string {
  if (!dateStr) return 'Updated just now';
  try {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 1) return 'Updated just now';
    if (diffHours === 1) return 'Updated 1 hour ago';
    if (diffHours < 24) return `Updated about ${diffHours} hours ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Updated yesterday';
    return `Updated ${diffDays} days ago`;
  } catch {
    return 'Updated just now';
  }
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
  },

  /* Top Breadcrumb Bar */
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  breadcrumbRightRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  breadcrumbPathText: {
    fontSize: 12,
    color: '#64748B',
  },
  breadcrumbActiveText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  venturePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 6,
  },
  ventureAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ventureAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  venturePillName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    maxWidth: 90,
  },
  stageTag: {
    backgroundColor: '#FAF5FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stageTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#7C3AED',
  },

  /* Page Header */
  pageHeader: {
    marginBottom: 20,
    gap: 14,
  },
  pageHeaderLeft: {
    gap: 4,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  welcomeSubtitle: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  headerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  outlineExploreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  outlineExploreBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  primaryCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF6B00',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  primaryCreateBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* 4 Metric KPI Cards (single-row matching other modules) */
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 24,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  metricIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 12,
  },

  /* Section: Active ventures */
  sectionWrap: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F0FBD',
  },

  /* Venture Card matching Web VentureCard.tsx */
  ventureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  ventureCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  ventureInitialsBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ventureInitialsText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  ventureTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  ventureNameText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  activeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F0FBD',
    letterSpacing: 0.5,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  sectorBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sectorBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  stageBadge: {
    backgroundColor: '#FAF5FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stageBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7C3AED',
  },
  ventureDescText: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginTop: 12,
  },

  /* Venture Progress */
  progressContainer: {
    marginTop: 14,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLabelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  progressValueText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  progressBarTrack: {
    height: 7,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#0F0FBD',
    borderRadius: 4,
  },

  /* Next Milestone Box */
  nextMilestoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 14,
  },
  nextMilestoneText: {
    fontSize: 12,
    color: '#C2410C',
    flex: 1,
  },

  /* Venture Card Footer */
  updatedTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
  },
  updatedTimeText: {
    fontSize: 12,
    color: '#64748B',
  },
  ventureCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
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
  openVentureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F0FBD',
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 9,
    flexShrink: 0,
  },
  openVentureBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Empty state */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
  },

  /* Startup Journey Card matching Web StartupJourneyProgress.tsx */
  journeyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  journeyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  journeyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  journeySubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  journeyProgressBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  journeyProgressBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  journeyStepper: {
    gap: 2,
  },
  journeyStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  journeyTimelineCol: {
    alignItems: 'center',
    width: 32,
  },
  journeyDotActive: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF6B00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  journeyDotDone: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  journeyDotUpcoming: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  journeyLine: {
    width: 2,
    flex: 1,
    minHeight: 38,
    backgroundColor: '#E2E8F0',
    marginVertical: 4,
  },
  journeyStepContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    paddingBottom: 16,
  },
  journeyStepTextCol: {
    flex: 1,
    gap: 2,
  },
  journeyStepTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  journeyStepDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },
  inProgressBadge: {
    backgroundColor: '#FEF3C7',
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  inProgressBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  completedBadge: {
    backgroundColor: '#ECFDF5',
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  completedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#047857',
  },
  upcomingBadge: {
    backgroundColor: '#F1F5F9',
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  upcomingBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },

  /* Venture Picker Modal */
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  pickerModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '100%',
    maxWidth: 360,
    padding: 16,
  },
  pickerModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  pickerVentureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  pickerVentureItemActive: {
    backgroundColor: '#EEF2FF',
  },
  pickerItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pickerItemStage: {
    fontSize: 11,
    color: '#64748B',
  },

  /* Create Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  createModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    width: '100%',
    maxWidth: 440,
    padding: 20,
    maxHeight: '90%',
  },
  createModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  createModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  createModalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  formGroup: {
    marginBottom: 14,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  formTextarea: {
    minHeight: 70,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownTriggerText: {
    fontSize: 13,
    color: '#0F172A',
  },
  createModalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 14,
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
  submitCreateBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  submitCreateBtnDisabled: {
    opacity: 0.6,
  },
  submitCreateBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Sector Picker Modal */
  sectorPickerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    padding: 16,
  },
  sectorPickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectorPickerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectorSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  sectorSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    padding: 0,
  },
  sectorOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  sectorOptionRowSelected: {
    backgroundColor: '#EEF2FF',
  },
  sectorOptionText: {
    fontSize: 13,
    color: '#334155',
  },
  sectorOptionTextSelected: {
    fontWeight: '700',
    color: '#0F0FBD',
  },
  sectorPaginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  paginationBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
  },
  paginationBtnDisabled: {
    opacity: 0.4,
  },
  paginationBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  paginationPageText: {
    fontSize: 11,
    color: '#64748B',
  },
});
