import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Columns3,
  Flag,
  Folder,
  Inbox,
  Layers,
  List,
  ListChecks,
  ListPlus,
  Map as MapIcon,
  MoreHorizontal,
  PlayCircle,
  Plus,
  Rocket,
  Sparkles,
  Target,
  X,
} from 'lucide-react-native';
import { typography } from '@/theme/typography';
import { useToast } from '@/context/ToastContext';
import { getVentures, type ApiVenture } from '@/api/venture.services';
import {
  executionService,
  TASK_STATUSES,
  type MilestoneStatus,
  type NewTaskPayload,
  type RoadmapTemplate,
  type TaskPatch,
  type TaskStatus,
  type VentureMilestone,
  type VentureTask,
  type VentureTaskChecklist,
} from '@/api/execution.services';
import {
  dueInfo,
  errMsg,
  getStageBadgeTone,
  MILESTONE_STATUS_META,
  percentForMilestoneStatus,
  PRIORITY_TONE,
  STATUS_TONE,
} from '@/components/venturelab/execution/executionHelpers';
import { TemplatePickerView } from '@/components/venturelab/execution/TemplatePickerView';
import {
  DeleteMilestoneModal,
  MilestoneActionModal,
  MilestoneFormModal,
  MoveTaskModal,
  TaskDetailModal,
  TaskFormModal,
  TemplateConfirmModal,
  type MilestoneFormValues,
  type TaskFormValues,
} from '@/components/venturelab/execution/ExecutionModals';
import {
  QuickCreateVentureModal,
  VentureSwitcherModal,
  type DropdownAnchor,
} from '@/components/venturelab/shared/VentureSwitcherModal';

const TASKS_VIEW_KEY = 'stridenex:venturelab:tasks-list-view';

type TemplatesState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  list: RoadmapTemplate[];
  error?: string;
};

export const ExecutionHubScreen = () => {
  const insets = useSafeAreaInsets();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { showToast } = useToast();

  // Venture state
  const [ventures, setVentures] = useState<ApiVenture[]>([]);
  const [activeVenture, setActiveVenture] = useState<ApiVenture | null>(null);
  const [showVenturePicker, setShowVenturePicker] = useState(false);
  const [dropdownAnchor, setDropdownAnchor] = useState<DropdownAnchor | null>(null);
  const [showCreateVenture, setShowCreateVenture] = useState(false);
  const ventureTriggerRef = useRef<View>(null);

  const openVenturePicker = () => {
    ventureTriggerRef.current?.measureInWindow((x, y, width, height) => {
      setDropdownAnchor({ x, y, width, height });
      setShowVenturePicker(true);
    });
  };

  // Roadmap & Tasks state
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [milestones, setMilestones] = useState<VentureMilestone[]>([]);
  const [tasks, setTasks] = useState<VentureTask[]>([]);
  const [templates, setTemplates] = useState<TemplatesState>({ status: 'idle', list: [] });

  // UI state matching Web ExecutionView
  const [filter, setFilter] = useState<string | null>(null);
  const [listView, setListView] = useState(false);

  // Modals
  const [milestoneForm, setMilestoneForm] = useState<{ milestone?: VentureMilestone } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [applying, setApplying] = useState<RoadmapTemplate | null>(null);
  const [applyBusy, setApplyBusy] = useState(false);
  const [deletingMilestone, setDeletingMilestone] = useState<VentureMilestone | null>(null);
  const [deleteMilestoneBusy, setDeleteMilestoneBusy] = useState(false);
  const [menuMilestone, setMenuMilestone] = useState<VentureMilestone | null>(null);

  const [taskForm, setTaskForm] = useState<{ open: boolean; status?: TaskStatus } | null>(null);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [movingTask, setMovingTask] = useState<VentureTask | null>(null);

  const isFetchingRef = useRef(false);
  const activeVentureIdRef = useRef<string>('');

  // Load persisted list/board preference matching Web useLocalFlag
  useEffect(() => {
    AsyncStorage.getItem(TASKS_VIEW_KEY)
      .then((val) => {
        if (route?.params?.tab === 'project') {
          setListView(false);
        } else if (val === '1' || val === 'true') {
          setListView(true);
        }
      })
      .catch(() => {});
  }, [route?.params?.tab]);

  const toggleListView = useCallback((nextIsList: boolean) => {
    setListView(nextIsList);
    AsyncStorage.setItem(TASKS_VIEW_KEY, nextIsList ? '1' : '0').catch(() => {});
  }, []);

  // Load milestones & tasks for a venture (APIs 3 & 7)
  const loadExecutionForVenture = useCallback(async (ventureId: string, isPull = false) => {
    if (!ventureId) return;
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [msList, tasksRes] = await Promise.all([
        executionService.getMilestones(ventureId),
        executionService.getTasks({ venture: ventureId }),
      ]);
      if (activeVentureIdRef.current !== ventureId) return;
      setMilestones(msList);
      setTasks(tasksRes.tasks);
    } catch (e) {
      if (activeVentureIdRef.current !== ventureId) return;
      setError(errMsg(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const initialize = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const resp = await getVentures();
      const targetId = route?.params?.ventureId || (await AsyncStorage.getItem('activeVentureId'));

      if (Array.isArray(resp) && resp.length > 0) {
        setVentures(resp);
        const matched = resp.find((v) => v.name === targetId) || resp[0];
        const prevId = activeVentureIdRef.current;
        activeVentureIdRef.current = matched.name;
        setActiveVenture(matched);
        await AsyncStorage.setItem('activeVentureId', matched.name);
        await AsyncStorage.setItem('activeVentureName', matched.venture_name || matched.name);
        if (prevId !== matched.name) {
          setFilter(null);
        }
        await loadExecutionForVenture(matched.name);
      } else {
        setVentures([]);
        setActiveVenture(null);
        setLoading(false);
      }
    } catch (e) {
      setError(errMsg(e));
      setLoading(false);
    } finally {
      isFetchingRef.current = false;
    }
  }, [route?.params?.ventureId, loadExecutionForVenture]);

  useFocusEffect(
    useCallback(() => {
      initialize();
    }, [initialize])
  );

  // Switch active venture
  const handleSelectVenture = async (ven: ApiVenture) => {
    setShowVenturePicker(false);
    if (ven.name === activeVenture?.name) return;
    activeVentureIdRef.current = ven.name;
    setActiveVenture(ven);
    setFilter(null);
    setOpenTaskId(null);
    await AsyncStorage.setItem('activeVentureId', ven.name);
    await AsyncStorage.setItem('activeVentureName', ven.venture_name || ven.name);
    showToast(`Active venture: "${ven.venture_name || ven.name}"`, 'info');
    await loadExecutionForVenture(ven.name);
  };

  // API 1: Load roadmap templates
  const loadTemplates = useCallback(() => {
    if (templates.status === 'loading' || templates.status === 'ready') return;
    setTemplates({ status: 'loading', list: [] });
    executionService
      .getRoadmapTemplates()
      .then((list) => setTemplates({ status: 'ready', list }))
      .catch((e) => setTemplates({ status: 'error', list: [], error: errMsg(e) }));
  }, [templates.status]);

  const needTemplates = !loading && !error && !!activeVenture && milestones.length === 0 && templates.status === 'idle';
  useEffect(() => {
    if (!needTemplates) return;
    loadTemplates();
  }, [needTemplates, loadTemplates]);

  const openPicker = () => {
    loadTemplates();
    setPickerOpen(true);
  };

  // API 2: Apply Roadmap Template
  const confirmApplyTemplate = async () => {
    if (!applying || !activeVenture) return;
    setApplyBusy(true);
    try {
      await executionService.applyRoadmapTemplate(activeVenture.name, applying.name);
      showToast(
        `${applying.template_name || applying.name} applied: your roadmap is ready 🚀`,
        'success'
      );
      setApplying(null);
      setPickerOpen(false);
      setFilter(null);
      await loadExecutionForVenture(activeVenture.name);
    } catch (e) {
      showToast(`Couldn’t apply the template: ${errMsg(e)}`, 'error');
    } finally {
      setApplyBusy(false);
    }
  };

  // API 4 & 5: Create / Update Milestone
  const handleSubmitMilestone = async (v: MilestoneFormValues) => {
    if (!activeVenture) return;
    if (milestoneForm?.milestone) {
      const m = milestoneForm.milestone;
      await handleUpdateMilestone(m, v);
      showToast('Milestone updated', 'success');
    } else {
      const sequence = milestones.reduce((max, ms) => Math.max(max, ms.sequence || 0), 0) + 1;
      const created = await executionService.createMilestone({
        venture: activeVenture.name,
        title: v.title.trim(),
        target_date: v.target_date,
        sequence,
      });
      if (created.name) {
        setMilestones((prev) =>
          [...prev, created].sort((a, b) => a.sequence - b.sequence)
        );
      } else {
        await loadExecutionForVenture(activeVenture.name);
      }
      showToast('Milestone added', 'success');
    }
    setMilestoneForm(null);
  };

  const handleUpdateMilestone = async (
    m: VentureMilestone,
    patch: { title?: string; target_date?: string; status?: MilestoneStatus; completion_percent?: number }
  ) => {
    const body = { ...patch };
    if (patch.status && patch.completion_percent === undefined) {
      const pct = percentForMilestoneStatus(patch.status, m.completion_percent);
      if (pct !== undefined) body.completion_percent = pct;
    }

    const put = (next: Partial<VentureMilestone>) =>
      setMilestones((prev) => prev.map((x) => (x.name === m.name ? { ...x, ...next } : x)));

    put(body);
    try {
      const saved = await executionService.updateMilestone({ name: m.name, ...body });
      if (saved) put(saved);
    } catch (e) {
      put(m);
      throw e;
    }
  };

  const handleQuickMilestoneStatus = (m: VentureMilestone, s: MilestoneStatus) => {
    handleUpdateMilestone(m, { status: s })
      .then(() =>
        showToast(
          s === 'Completed' ? `“${m.title}” completed 🎉` : `“${m.title}” is now ${s}`,
          'success'
        )
      )
      .catch((e) => showToast(`Couldn’t update the milestone: ${errMsg(e)}`, 'error'));
  };

  // API 6: Delete Milestone
  const confirmDeleteMilestone = async () => {
    if (!deletingMilestone || !activeVenture) return;
    setDeleteMilestoneBusy(true);
    try {
      await executionService.deleteMilestone(deletingMilestone.name);
      setMilestones((prev) => prev.filter((x) => x.name !== deletingMilestone.name));
      if (filter === deletingMilestone.name) setFilter(null);
      showToast('Milestone deleted', 'success');
      setDeletingMilestone(null);
      // Sync tasks in case backend removed or unlinked tasks on that milestone
      executionService
        .getTasks({ venture: activeVenture.name })
        .then((res) => setTasks(res.tasks))
        .catch(() => {});
    } catch (e) {
      showToast(`Couldn’t delete the milestone: ${errMsg(e)}`, 'error');
    } finally {
      setDeleteMilestoneBusy(false);
    }
  };

  // API 8: Create Task
  const handleCreateTask = async (v: TaskFormValues) => {
    if (!activeVenture) return;
    const status = v.status ?? 'Backlog';
    const order = tasks
      .filter((t) => t.status === status)
      .reduce((max, t) => Math.max(max, t.order_in_column + 1), 0);

    const payload: NewTaskPayload = {
      ...v,
      venture: activeVenture.name,
      status,
      order_in_column: order,
    };
    const created = await executionService.createTask(payload);
    if (created.name) {
      setTasks((prev) => [...prev, created]);
    } else {
      await loadExecutionForVenture(activeVenture.name);
    }
    setTaskForm(null);
    showToast(`Task “${created.title || v.title}” created`, 'success');
  };

  // API 9: Update Task (optimistic with rollback)
  const setTaskRow = (name: string, fn: (t: VentureTask) => VentureTask) =>
    setTasks((prev) => prev.map((t) => (t.name === name ? fn(t) : t)));

  const handleUpdateTask = async (task: VentureTask, patch: TaskPatch) => {
    const before = tasks.find((t) => t.name === task.name) ?? task;
    setTaskRow(task.name, (t) => ({ ...t, ...patch }));
    try {
      const saved = await executionService.updateTask(task.name, patch);
      if (saved) setTaskRow(task.name, (t) => ({ ...saved, checklist: t.checklist }));
    } catch (e) {
      setTaskRow(task.name, (t) => ({
        ...t,
        ...Object.fromEntries(Object.keys(patch).map((k) => [k, before[k as keyof VentureTask]])),
      }));
      throw e;
    }
  };

  const handleMoveTask = (task: VentureTask, nextStatus: TaskStatus) => {
    if (task.status === nextStatus) return;
    const order = tasks
      .filter((t) => t.status === nextStatus && t.name !== task.name)
      .reduce((max, t) => Math.max(max, t.order_in_column + 1), 0);

    handleUpdateTask(task, { status: nextStatus, order_in_column: order })
      .then(() => {
        if (nextStatus === 'Done') {
          showToast(`“${task.title}” done ✓`, 'success');
        }
      })
      .catch((e) => showToast(`Couldn’t move the task: ${errMsg(e)}`, 'error'));
  };

  // API 10: Delete Task
  const handleDeleteTask = async (task: VentureTask) => {
    await executionService.deleteTask(task.name);
    setTasks((prev) => prev.filter((t) => t.name !== task.name));
  };

  // APIs 11, 12, 13: Checklist CRUD
  const setChecklistRows = (
    taskName: string,
    fn: (rows: VentureTaskChecklist[]) => VentureTaskChecklist[]
  ) => setTaskRow(taskName, (t) => ({ ...t, checklist: fn(t.checklist) }));

  const handleAddChecklistItem = async (task: VentureTask, text: string) => {
    const clean = text.trim();
    if (!clean || !activeVenture) return;
    const rows = await executionService.addChecklistItem(task.name, clean);
    if (rows.length > 0) {
      setChecklistRows(task.name, () => rows);
    } else {
      await loadExecutionForVenture(activeVenture.name);
    }
  };

  const handleUpdateChecklistItem = async (
    task: VentureTask,
    row: VentureTaskChecklist,
    patch: { checklist_item?: string; is_completed?: 0 | 1 }
  ) => {
    const put = (next: Partial<VentureTaskChecklist>) =>
      setChecklistRows(task.name, (rows) =>
        rows.map((r) => (r.name === row.name ? { ...r, ...next } : r))
      );
    put(patch);
    try {
      await executionService.updateChecklistItem({
        task: task.name,
        checklist_id: row.name,
        ...patch,
      });
    } catch (e) {
      put({ checklist_item: row.checklist_item, is_completed: row.is_completed });
      throw e;
    }
  };

  const handleDeleteChecklistItem = async (task: VentureTask, row: VentureTaskChecklist) => {
    const currentRows = tasks.find((t) => t.name === task.name)?.checklist ?? [];
    const index = currentRows.findIndex((r) => r.name === row.name);
    setChecklistRows(task.name, (rows) => rows.filter((r) => r.name !== row.name));
    try {
      await executionService.deleteChecklistItem(task.name, row.name);
    } catch (e) {
      setChecklistRows(task.name, (rows) => {
        const next = [...rows];
        next.splice(index < 0 ? next.length : index, 0, row);
        return next;
      });
      throw e;
    }
  };

  // Derived stats matching Web useExecution + ExecutionView
  const stats = useMemo(() => {
    const milestonesDone = milestones.filter((m) => m.status === 'Completed').length;
    const milestonesTotal = milestones.length;
    const tasksDone = tasks.filter((t) => t.status === 'Done').length;
    const tasksTotal = tasks.length;
    const activeMilestone = milestones.find((m) => m.status === 'In Progress') ?? null;
    const templateApplied = milestones.some((m) => !m.is_custom);
    return {
      milestonesDone,
      milestonesTotal,
      tasksDone,
      tasksTotal,
      activeMilestone,
      templateApplied,
    };
  }, [milestones, tasks]);

  const hasRoadmap = milestones.length > 0;
  const selectedMilestone = filter ? milestones.find((m) => m.name === filter) ?? null : null;
  const shownTasks = useMemo(
    () => (selectedMilestone ? tasks.filter((t) => t.milestone === selectedMilestone.name) : tasks),
    [selectedMilestone, tasks]
  );

  const taskCountsByMilestone = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const t of tasks) {
      if (t.milestone) {
        acc[t.milestone] = (acc[t.milestone] ?? 0) + 1;
      }
    }
    return acc;
  }, [tasks]);

  const milestonesByName = useMemo(
    () => Object.fromEntries(milestones.map((m) => [m.name, m])),
    [milestones]
  );

  const columns = useMemo(
    () =>
      TASK_STATUSES.map((s) => ({
        status: s,
        items: shownTasks
          .filter((t) => t.status === s)
          .sort((a, b) => a.order_in_column - b.order_in_column),
      })),
    [shownTasks]
  );

  const milestonePct = stats.milestonesTotal
    ? Math.round((stats.milestonesDone / stats.milestonesTotal) * 100)
    : 0;
  const taskPct = stats.tasksTotal ? Math.round((stats.tasksDone / stats.tasksTotal) * 100) : 0;
  const nextSequence = milestones.reduce((max, m) => Math.max(max, m.sequence || 0), 0) + 1;
  const detailTask = openTaskId ? tasks.find((t) => t.name === openTaskId) : undefined;
  const stageTone = getStageBadgeTone(activeVenture?.stage);

  /* ---------------- Render Guards ---------------- */

  if (!activeVenture && loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="small" color="#0F0FBD" />
          <Text style={styles.loadingText}>Loading your roadmap…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!activeVenture && !loading && !error) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centerContainer}>
          <Folder size={40} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>No Ventures Found</Text>
          <Text style={styles.emptySub}>Create a venture first to plan your Execution Hub.</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) parent.navigate('ModuleTabs', { screen: 'My Ventures' });
              else navigation.navigate('My Ventures');
            }}
          >
            <Text style={styles.retryBtnText}>Go to My Ventures</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (error && !activeVenture) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.centerContainer}>
          <AlertTriangle size={36} color="#DC2626" />
          <Text style={styles.errorTitle}>Couldn’t load the Execution Hub</Text>
          <Text style={styles.errorSub}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={initialize}>
            <Text style={styles.retryBtnText}>Try again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  /* ---------------- Main UI ---------------- */

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => activeVenture && loadExecutionForVenture(activeVenture.name, true)}
            colors={['#0F0FBD']}
          />
        }
      >
        {/* Top Hero Card matching Web ExecutionView */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroTagRow}>
              <Rocket size={13} color="#0F0FBD" />
              <Text style={styles.heroTagText}>EXECUTION HUB</Text>
            </View>

            <View ref={ventureTriggerRef} collapsable={false} style={{ alignSelf: 'flex-start' }}>
              <TouchableOpacity
                style={styles.venturePickerBtn}
                onPress={openVenturePicker}
                activeOpacity={0.7}
              >
                <Text style={styles.ventureTitle}>
                  {activeVenture?.venture_name || activeVenture?.name || 'Venture'}
                </Text>
                <ChevronDown size={18} color="#475569" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>

            <View style={styles.badgeRow}>
              <View style={[styles.stageBadge, { backgroundColor: stageTone.bg }]}>
                <Text style={[styles.stageBadgeText, { color: stageTone.text }]}>
                  {activeVenture?.stage || 'Discovery'}
                </Text>
              </View>
            </View>

            {activeVenture?.tagline ? (
              <Text style={styles.ventureTagline}>{activeVenture.tagline}</Text>
            ) : null}

            {/* Action Buttons matching Web */}
            <View style={styles.actionsGrid}>
              <TouchableOpacity
                style={[
                  styles.outlineActionBtn,
                  stats.templateApplied && styles.outlineActionBtnDisabled,
                ]}
                onPress={openPicker}
                disabled={stats.templateApplied}
                activeOpacity={0.75}
              >
                {stats.templateApplied ? (
                  <CheckCircle2 size={14} color="#059669" style={{ marginRight: 6 }} />
                ) : (
                  <MapIcon size={14} color="#0F172A" style={{ marginRight: 6 }} />
                )}
                <Text
                  style={[
                    styles.outlineActionBtnText,
                    stats.templateApplied && { color: '#475569' },
                  ]}
                  numberOfLines={1}
                >
                  {stats.templateApplied ? 'Template applied' : 'Apply Template'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.outlineActionBtn}
                onPress={() => setMilestoneForm({})}
                activeOpacity={0.75}
              >
                <Plus size={14} color="#0F172A" style={{ marginRight: 5 }} />
                <Text style={styles.outlineActionBtnText} numberOfLines={1}>
                  Custom Milestone
                </Text>
              </TouchableOpacity>

              {hasRoadmap && (
                <TouchableOpacity
                  style={styles.newTaskBtn}
                  onPress={() => setTaskForm({ open: true })}
                  activeOpacity={0.8}
                >
                  <ListPlus size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.newTaskBtnText}>New Task</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* 3 KPI Metrics Row matching Web */}
        <View style={styles.metricsGrid}>
          <View style={[styles.metricCard, { flex: 1 }]}>
            <View style={styles.metricHead}>
              <View style={[styles.metricIconBox, { backgroundColor: '#EEF2FF' }]}>
                <Flag size={15} color="#4338CA" />
              </View>
              <Text style={styles.metricLabel}>MILESTONE PROGRESS</Text>
            </View>
            <Text style={styles.metricValue}>
              {stats.milestonesDone}
              <Text style={styles.metricValueMuted}>/{stats.milestonesTotal}</Text>
            </Text>
            <Text style={styles.metricSub} numberOfLines={2}>
              {stats.milestonesTotal
                ? `${milestonePct}% of milestones completed`
                : 'No milestones yet'}
            </Text>
            <View style={styles.metricBarTrack}>
              <View style={[styles.metricBarFill, { width: `${milestonePct}%` }]} />
            </View>
          </View>

          <View style={[styles.metricCard, { flex: 1 }]}>
            <View style={styles.metricHead}>
              <View style={[styles.metricIconBox, { backgroundColor: '#ECFDF5' }]}>
                <ListChecks size={15} color="#047857" />
              </View>
              <Text style={styles.metricLabel}>TASKS COMPLETED</Text>
            </View>
            <Text style={styles.metricValue}>
              {stats.tasksDone}
              <Text style={styles.metricValueMuted}>/{stats.tasksTotal}</Text>
            </Text>
            <Text style={styles.metricSub} numberOfLines={2}>
              {stats.tasksTotal ? `${taskPct}% of tasks done` : 'No tasks yet'}
            </Text>
            <View style={styles.metricBarTrack}>
              <View style={[styles.metricBarFill, { width: `${taskPct}%` }]} />
            </View>
          </View>
        </View>

        {/* Active Milestone Metric Card */}
        <View style={[styles.metricCard, { marginBottom: 16 }]}>
          <View style={styles.metricHead}>
            <View style={[styles.metricIconBox, { backgroundColor: '#FFF7ED' }]}>
              <Target size={15} color="#C2410C" />
            </View>
            <Text style={styles.metricLabel}>ACTIVE MILESTONE</Text>
          </View>
          <Text style={[styles.metricValue, { fontSize: 16 }]} numberOfLines={2}>
            {stats.activeMilestone ? stats.activeMilestone.title : 'Nothing in progress'}
          </Text>
          {stats.activeMilestone ? (
            <Text style={styles.metricSub}>
              Milestone {stats.activeMilestone.sequence} · {stats.activeMilestone.completion_percent}% done
            </Text>
          ) : hasRoadmap ? (
            <Text style={styles.metricSub}>Start a milestone to focus the team</Text>
          ) : null}
        </View>

        {/* Loading / Error inside venture */}
        {loading ? (
          <View style={styles.inlineLoading}>
            <ActivityIndicator size="small" color="#0F0FBD" />
            <Text style={styles.loadingText}>Loading your roadmap…</Text>
          </View>
        ) : error ? (
          <View style={styles.inlineErrorCard}>
            <AlertTriangle size={28} color="#DC2626" />
            <Text style={styles.errorTitle}>Couldn’t load the Execution Hub</Text>
            <Text style={styles.errorSub}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => activeVenture && loadExecutionForVenture(activeVenture.name)}
            >
              <Text style={styles.retryBtnText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : !hasRoadmap ? (
          /* State A: No Roadmap Yet -> Onboarding Banner + Template Picker */
          <View style={{ gap: 14 }}>
            <View style={styles.onboardCard}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={styles.onboardIcon}>
                  <Sparkles size={20} color="#0F0FBD" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.onboardTitle}>
                    No execution roadmap initialized for this venture.
                  </Text>
                  <Text style={styles.onboardSub}>
                    Pick a ready-made roadmap to get milestones and tasks instantly, or build your
                    own from scratch.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.onboardBtn}
                onPress={() => setMilestoneForm({})}
                activeOpacity={0.75}
              >
                <Plus size={14} color="#0F172A" style={{ marginRight: 6 }} />
                <Text style={styles.onboardBtnText}>Start from scratch</Text>
              </TouchableOpacity>
            </View>

            <TemplatePickerView
              status={templates.status}
              templates={templates.list}
              error={templates.error}
              onRetry={loadTemplates}
              onPick={setApplying}
            />
          </View>
        ) : (
          /* State B: Roadmap Strip + Task Board */
          <View style={{ gap: 18 }}>
            {/* Roadmap Section */}
            <View>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>Roadmap</Text>
                <Text style={styles.sectionHint}>Tap a milestone to filter its tasks</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.milestoneScroll}
              >
                {/* All Milestones Card */}
                <TouchableOpacity
                  style={[
                    styles.allMilestonesCard,
                    filter === null ? styles.allMilestonesActive : styles.allMilestonesIdle,
                  ]}
                  onPress={() => setFilter(null)}
                  activeOpacity={0.8}
                >
                  <Layers size={22} color={filter === null ? '#FFFFFF' : '#475569'} />
                  <View>
                    <Text
                      style={[
                        styles.allMilestonesTitle,
                        { color: filter === null ? '#FFFFFF' : '#0F172A' },
                      ]}
                    >
                      All milestones
                    </Text>
                    <Text
                      style={[
                        styles.allMilestonesSub,
                        { color: filter === null ? 'rgba(255,255,255,0.82)' : '#64748B' },
                      ]}
                    >
                      {milestones.length} milestones · {tasks.length} tasks
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Milestone Cards */}
                {milestones.map((m) => {
                  const s = MILESTONE_STATUS_META[m.status];
                  const IconComp = s.icon;
                  const due = dueInfo(m.target_date, m.status === 'Completed');
                  const pct = m.status === 'Completed' ? 100 : m.completion_percent;
                  const isSelected = filter === m.name;
                  const tCount = taskCountsByMilestone[m.name] ?? 0;
                  const nextStatus: MilestoneStatus | null =
                    m.status === 'Pending' || m.status === 'Blocked'
                      ? 'In Progress'
                      : m.status === 'In Progress'
                      ? 'Completed'
                      : null;

                  return (
                    <TouchableOpacity
                      key={m.name}
                      style={[
                        styles.milestoneCard,
                        isSelected && styles.milestoneCardSelected,
                      ]}
                      onPress={() => setFilter(isSelected ? null : m.name)}
                      activeOpacity={0.85}
                    >
                      <View style={styles.msCardTop}>
                        <View style={[styles.msSeqCircle, { backgroundColor: s.dotBg }]}>
                          {m.status === 'Completed' ? (
                            <CheckCircle2 size={18} color={s.dotText} />
                          ) : (
                            <Text style={[styles.msSeqText, { color: s.dotText }]}>
                              {m.sequence}
                            </Text>
                          )}
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text style={styles.msEyebrow}>MILESTONE {m.sequence}</Text>
                          <Text style={styles.msTitle} numberOfLines={2}>
                            {m.title}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={styles.msMenuBtn}
                          onPress={() => setMenuMilestone(m)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <MoreHorizontal size={18} color="#64748B" />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.msBadgesRow}>
                        <View
                          style={[
                            styles.msStatusPill,
                            { backgroundColor: s.badgeBg, borderColor: s.badgeBorder },
                          ]}
                        >
                          <IconComp size={11} color={s.badgeText} />
                          <Text style={[styles.msStatusText, { color: s.badgeText }]}>
                            {m.status}
                          </Text>
                        </View>
                        {m.is_custom ? (
                          <View style={styles.msCustomPill}>
                            <Text style={styles.msCustomPillText}>Custom</Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.msDueRow}>
                        <CalendarDays size={13} color={due.color} />
                        <Text style={[styles.msDueText, { color: due.color }]} numberOfLines={1}>
                          {due.label}
                        </Text>
                      </View>

                      <View style={{ marginTop: 10 }}>
                        <View style={styles.msProgressLabelRow}>
                          <Text style={styles.msTaskCountText}>
                            {tCount} task{tCount === 1 ? '' : 's'}
                          </Text>
                          <Text style={styles.msPctText}>{pct}%</Text>
                        </View>
                        <View style={styles.msBarBg}>
                          <View
                            style={[
                              styles.msBarFill,
                              { width: `${pct}%`, backgroundColor: s.barColor },
                            ]}
                          />
                        </View>
                      </View>

                      {nextStatus && (
                        <TouchableOpacity
                          style={[
                            styles.msQuickBtn,
                            nextStatus === 'Completed'
                              ? styles.msQuickBtnComplete
                              : styles.msQuickBtnStart,
                          ]}
                          onPress={() => handleQuickMilestoneStatus(m, nextStatus)}
                          activeOpacity={0.75}
                        >
                          {nextStatus === 'Completed' ? (
                            <CheckCircle2 size={14} color="#065F46" />
                          ) : (
                            <PlayCircle size={14} color="#0F0FBD" />
                          )}
                          <Text
                            style={[
                              styles.msQuickBtnText,
                              { color: nextStatus === 'Completed' ? '#065F46' : '#0F0FBD' },
                            ]}
                          >
                            {nextStatus === 'Completed' ? 'Mark completed' : 'Start milestone'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Task Board Section */}
            <View>
              <View style={styles.boardHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Task Board</Text>
                  {selectedMilestone ? (
                    <TouchableOpacity
                      style={styles.activeFilterPill}
                      onPress={() => setFilter(null)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.activeFilterText} numberOfLines={1}>
                        M{selectedMilestone.sequence} · {selectedMilestone.title}
                      </Text>
                      <X size={13} color="#0F0FBD" />
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.sectionHint}>
                      All milestones · {tasks.length} tasks
                    </Text>
                  )}
                </View>

                {/* Board / List View Toggle */}
                <View style={styles.viewToggleGroup}>
                  <TouchableOpacity
                    style={[styles.viewToggleBtn, !listView && styles.viewToggleBtnActive]}
                    onPress={() => toggleListView(false)}
                    activeOpacity={0.75}
                  >
                    <Columns3 size={14} color={!listView ? '#0F172A' : '#64748B'} />
                    <Text
                      style={[
                        styles.viewToggleText,
                        !listView && styles.viewToggleTextActive,
                      ]}
                    >
                      Board
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.viewToggleBtn, listView && styles.viewToggleBtnActive]}
                    onPress={() => toggleListView(true)}
                    activeOpacity={0.75}
                  >
                    <List size={14} color={listView ? '#0F172A' : '#64748B'} />
                    <Text
                      style={[
                        styles.viewToggleText,
                        listView && styles.viewToggleTextActive,
                      ]}
                    >
                      List
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Empty Board Callout */}
              {shownTasks.length === 0 && (
                <View style={styles.emptyBoardCard}>
                  <View style={styles.emptyBoardIcon}>
                    <Inbox size={20} color="#64748B" />
                  </View>
                  <Text style={styles.emptyBoardTitle}>
                    {selectedMilestone
                      ? `No tasks in “${selectedMilestone.title}” yet`
                      : 'No tasks yet'}
                  </Text>
                  <Text style={styles.emptyBoardSub}>
                    Break your milestones into small, doable tasks and move them across the board as
                    you go.
                  </Text>
                  <TouchableOpacity
                    style={styles.emptyBoardBtn}
                    onPress={() => setTaskForm({ open: true, status: 'To Do' })}
                    activeOpacity={0.8}
                  >
                    <Plus size={14} color="#FFFFFF" />
                    <Text style={styles.emptyBoardBtnText}>Add a task</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* List View vs Kanban Board View */}
              {listView ? (
                shownTasks.length > 0 && (
                  <View style={{ gap: 12 }}>
                    {columns.map(({ status, items }) => (
                      <View key={status} style={styles.listSectionCard}>
                        <View style={styles.listSectionHeader}>
                          <View
                            style={[styles.statusDot, { backgroundColor: STATUS_TONE[status].dot }]}
                          />
                          <Text
                            style={[
                              styles.listSectionTitle,
                              { color: STATUS_TONE[status].head },
                            ]}
                          >
                            {status}
                          </Text>
                          <View style={styles.countPill}>
                            <Text style={styles.countPillText}>{items.length}</Text>
                          </View>
                          <TouchableOpacity
                            style={styles.listAddBtn}
                            onPress={() => setTaskForm({ open: true, status })}
                          >
                            <Plus size={13} color="#0F0FBD" />
                            <Text style={styles.listAddBtnText}>Add</Text>
                          </TouchableOpacity>
                        </View>

                        {items.length === 0 ? (
                          <Text style={styles.listEmptyText}>No tasks</Text>
                        ) : (
                          items.map((t, idx) => {
                            const done = t.status === 'Done';
                            const due = dueInfo(t.due_date, done);
                            const pTone = PRIORITY_TONE[t.priority];
                            const ms =
                              !selectedMilestone && t.milestone
                                ? milestonesByName[t.milestone]
                                : undefined;
                            const chkDone = t.checklist.filter((c) => c.is_completed).length;

                            return (
                              <TouchableOpacity
                                key={t.name}
                                style={[
                                  styles.listRow,
                                  idx === items.length - 1 && { borderBottomWidth: 0 },
                                ]}
                                onPress={() => setOpenTaskId(t.name)}
                                activeOpacity={0.75}
                              >
                                <View
                                  style={[
                                    styles.listRowDot,
                                    { backgroundColor: STATUS_TONE[t.status].dot },
                                  ]}
                                />
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={[
                                      styles.listRowTitle,
                                      done && styles.taskTitleDone,
                                    ]}
                                    numberOfLines={2}
                                  >
                                    {t.title}
                                  </Text>
                                  <View style={styles.taskMetaRow}>
                                    <View
                                      style={[
                                        styles.priorityBadge,
                                        { backgroundColor: pTone.bg, borderColor: pTone.border },
                                      ]}
                                    >
                                      <Text style={[styles.priorityBadgeText, { color: pTone.text }]}>
                                        {t.priority}
                                      </Text>
                                    </View>
                                    {ms && (
                                      <Text style={styles.listMsText} numberOfLines={1}>
                                        M{ms.sequence} · {ms.title}
                                      </Text>
                                    )}
                                    {t.due_date ? (
                                      <Text style={[styles.taskMetaText, { color: due.color }]}>
                                        {due.label}
                                      </Text>
                                    ) : null}
                                    {t.checklist.length > 0 && (
                                      <View
                                        style={[
                                          styles.checklistPill,
                                          chkDone === t.checklist.length && styles.checklistPillDone,
                                        ]}
                                      >
                                        <CheckSquare
                                          size={10}
                                          color={
                                            chkDone === t.checklist.length ? '#047857' : '#475569'
                                          }
                                        />
                                        <Text
                                          style={[
                                            styles.checklistPillText,
                                            chkDone === t.checklist.length && { color: '#047857' },
                                          ]}
                                        >
                                          {chkDone}/{t.checklist.length}
                                        </Text>
                                      </View>
                                    )}
                                  </View>
                                </View>
                                <TouchableOpacity
                                  style={styles.moveIconBtn}
                                  onPress={() => setMovingTask(t)}
                                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                >
                                  <ArrowRightLeft size={15} color="#64748B" />
                                </TouchableOpacity>
                              </TouchableOpacity>
                            );
                          })
                        )}
                      </View>
                    ))}
                  </View>
                )
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.kanbanScroll}
                >
                  {columns.map(({ status, items }) => (
                    <View key={status} style={styles.kanbanCol}>
                      <View style={styles.kanbanColHeader}>
                        <View
                          style={[styles.statusDot, { backgroundColor: STATUS_TONE[status].dot }]}
                        />
                        <Text
                          style={[
                            styles.kanbanColTitle,
                            { color: STATUS_TONE[status].head },
                          ]}
                        >
                          {status}
                        </Text>
                        <View style={styles.countPill}>
                          <Text style={styles.countPillText}>{items.length}</Text>
                        </View>
                      </View>

                      {items.length === 0 ? (
                        <View style={styles.kanbanEmptyDrop}>
                          <Text style={styles.kanbanEmptyText}>Nothing here</Text>
                        </View>
                      ) : (
                        <View style={{ gap: 8 }}>
                          {items.map((t) => {
                            const done = t.status === 'Done';
                            const due = dueInfo(t.due_date, done);
                            const pTone = PRIORITY_TONE[t.priority];
                            const ms =
                              !selectedMilestone && t.milestone
                                ? milestonesByName[t.milestone]
                                : undefined;
                            const chkDone = t.checklist.filter((c) => c.is_completed).length;

                            return (
                              <TouchableOpacity
                                key={t.name}
                                style={[styles.taskCard, done && styles.taskCardDone]}
                                onPress={() => setOpenTaskId(t.name)}
                                activeOpacity={0.8}
                              >
                                <View style={styles.taskCardTopRow}>
                                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                    <View
                                      style={[
                                        styles.priorityBadge,
                                        { backgroundColor: pTone.bg, borderColor: pTone.border },
                                      ]}
                                    >
                                      <Text style={[styles.priorityBadgeText, { color: pTone.text }]}>
                                        {t.priority}
                                      </Text>
                                    </View>
                                    {!t.is_custom && (
                                      <View style={styles.templateBadge}>
                                        <Text style={styles.templateBadgeText}>Template</Text>
                                      </View>
                                    )}
                                  </View>

                                  <TouchableOpacity
                                    style={styles.moveIconBtn}
                                    onPress={() => setMovingTask(t)}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                  >
                                    <ArrowRightLeft size={14} color="#64748B" />
                                  </TouchableOpacity>
                                </View>

                                <Text
                                  style={[styles.taskCardTitle, done && styles.taskTitleDone]}
                                  numberOfLines={2}
                                >
                                  {t.title}
                                </Text>

                                {ms && (
                                  <View style={styles.taskMilestoneBadge}>
                                    <Flag size={10} color="#475569" />
                                    <Text style={styles.taskMilestoneText} numberOfLines={1}>
                                      M{ms.sequence} · {ms.title}
                                    </Text>
                                  </View>
                                )}

                                {(t.due_date || t.checklist.length > 0) && (
                                  <View style={styles.taskCardFooter}>
                                    {t.due_date ? (
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <CalendarDays size={11} color={due.color} />
                                        <Text style={[styles.taskMetaText, { color: due.color }]}>
                                          {due.label}
                                        </Text>
                                      </View>
                                    ) : null}
                                    {t.checklist.length > 0 && (
                                      <View
                                        style={[
                                          styles.checklistPill,
                                          chkDone === t.checklist.length && styles.checklistPillDone,
                                        ]}
                                      >
                                        <CheckSquare
                                          size={10}
                                          color={
                                            chkDone === t.checklist.length ? '#047857' : '#475569'
                                          }
                                        />
                                        <Text
                                          style={[
                                            styles.checklistPillText,
                                            chkDone === t.checklist.length && { color: '#047857' },
                                          ]}
                                        >
                                          {chkDone}/{t.checklist.length}
                                        </Text>
                                      </View>
                                    )}
                                  </View>
                                )}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}

                      <TouchableOpacity
                        style={styles.kanbanAddBtn}
                        onPress={() => setTaskForm({ open: true, status })}
                        activeOpacity={0.75}
                      >
                        <Plus size={14} color="#64748B" />
                        <Text style={styles.kanbanAddText}>Add</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ---------------- Modals matching Web ---------------- */}

      <MilestoneFormModal
        open={!!milestoneForm}
        milestone={milestoneForm?.milestone}
        nextSequence={nextSequence}
        onClose={() => setMilestoneForm(null)}
        onSubmit={handleSubmitMilestone}
      />

      <TaskFormModal
        open={!!taskForm?.open}
        milestones={milestones}
        defaultMilestone={filter}
        defaultStatus={taskForm?.status}
        onClose={() => setTaskForm(null)}
        onSubmit={handleCreateTask}
      />

      {detailTask && (
        <TaskDetailModal
          task={detailTask}
          milestone={detailTask.milestone ? milestonesByName[detailTask.milestone] : undefined}
          onClose={() => setOpenTaskId(null)}
          actions={{
            onUpdate: (patch) => handleUpdateTask(detailTask, patch),
            onAddItem: (text) => handleAddChecklistItem(detailTask, text),
            onUpdateItem: (row, patch) => handleUpdateChecklistItem(detailTask, row, patch),
            onDeleteItem: (row) => handleDeleteChecklistItem(detailTask, row),
            onDelete: () => handleDeleteTask(detailTask),
          }}
        />
      )}

      {/* Template Picker Modal (from top "Apply Template" button) */}
      <Modal
        visible={pickerOpen && !applying}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setPickerOpen(false)}
          />
          <View style={styles.pickerModalCard}>
            <View style={styles.pickerModalHeader}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.pickerModalTitle}>Apply a roadmap template</Text>
                <Text style={styles.pickerModalSub}>
                  Templates add milestones and tasks to your roadmap. A venture can use one
                  template.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setPickerOpen(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
              <TemplatePickerView
                status={templates.status}
                templates={templates.list}
                error={templates.error}
                onRetry={loadTemplates}
                onPick={setApplying}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <TemplateConfirmModal
        template={applying}
        ventureName={activeVenture?.venture_name || activeVenture?.name || 'Venture'}
        busy={applyBusy}
        onClose={() => setApplying(null)}
        onConfirm={confirmApplyTemplate}
      />

      <DeleteMilestoneModal
        milestone={deletingMilestone}
        taskCount={deletingMilestone ? taskCountsByMilestone[deletingMilestone.name] ?? 0 : 0}
        busy={deleteMilestoneBusy}
        onClose={() => setDeletingMilestone(null)}
        onConfirm={confirmDeleteMilestone}
      />

      <MilestoneActionModal
        milestone={menuMilestone}
        onClose={() => setMenuMilestone(null)}
        onStatus={handleQuickMilestoneStatus}
        onEdit={(m) => setMilestoneForm({ milestone: m })}
        onDelete={setDeletingMilestone}
      />

      <MoveTaskModal
        task={movingTask}
        onClose={() => setMovingTask(null)}
        onMove={handleMoveTask}
      />

      <VentureSwitcherModal
        visible={showVenturePicker}
        anchor={dropdownAnchor}
        ventures={ventures.map((v) => ({
          id: v.name,
          name: v.venture_name || v.name,
          stage: v.stage,
          sector: v.industry_sector,
          archived: v.status === 'Archived',
          raw: v,
        }))}
        activeVentureId={activeVenture?.name}
        onClose={() => setShowVenturePicker(false)}
        onSelect={(item) => {
          if (item.raw) handleSelectVenture(item.raw);
        }}
        onCreateNew={() => setShowCreateVenture(true)}
      />

      <QuickCreateVentureModal
        visible={showCreateVenture}
        onClose={() => setShowCreateVenture(false)}
        onCreated={async (created) => {
          setVentures((prev) => [created, ...prev]);
          const parent = navigation.getParent();
          if (parent) {
            parent.navigate('ModuleTabs', {
              screen: 'Discovery',
              params: { ventureId: created.name, ventureName: created.venture_name },
            });
          } else {
            navigation.navigate('Discovery', {
              ventureId: created.name,
              ventureName: created.venture_name,
            });
          }
        }}
      />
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
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 13.5,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
  },
  errorSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  retryBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  heroTop: {
    padding: 16,
  },
  heroTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  heroTagText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#0F0FBD',
  },
  venturePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  ventureTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: typography.fontFamily.display,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  stageBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 99,
  },
  stageBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  ventureTagline: {
    fontSize: 13,
    color: '#475569',
    marginTop: 6,
    lineHeight: 18,
  },
  inlineVentureDropdown: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    marginTop: 10,
    paddingVertical: 4,
    elevation: 4,
  },
  dropdownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  dropdownHeaderText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  pickerItemSelected: {
    backgroundColor: '#EEF2FF',
  },
  pickerItemText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  pickerItemSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  outlineActionBtn: {
    flex: 1,
    minWidth: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  outlineActionBtnDisabled: {
    backgroundColor: '#F8FAFC',
    opacity: 0.75,
  },
  outlineActionBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  newTaskBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F0FBD',
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  newTaskBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  metricCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 13,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  metricHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metricIconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: {
    flex: 1,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: '#64748B',
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 8,
  },
  metricValueMuted: {
    color: '#94A3B8',
  },
  metricSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  metricBarTrack: {
    height: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    marginTop: 10,
    overflow: 'hidden',
  },
  metricBarFill: {
    height: '100%',
    backgroundColor: '#0F0FBD',
    borderRadius: 99,
  },
  inlineLoading: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineErrorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 24,
    alignItems: 'center',
  },
  onboardCard: {
    backgroundColor: '#EEF2FF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    padding: 16,
    gap: 12,
  },
  onboardIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  onboardSub: {
    fontSize: 12.5,
    color: '#475569',
    marginTop: 3,
    lineHeight: 18,
  },
  onboardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 10,
  },
  onboardBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionHint: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  milestoneScroll: {
    gap: 12,
    paddingBottom: 4,
  },
  allMilestonesCard: {
    width: 146,
    borderRadius: 16,
    padding: 14,
    justifyContent: 'space-between',
    minHeight: 196,
  },
  allMilestonesActive: {
    backgroundColor: '#0F0FBD',
  },
  allMilestonesIdle: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
  },
  allMilestonesTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  allMilestonesSub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  milestoneCard: {
    width: 264,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  milestoneCardSelected: {
    borderColor: '#0F0FBD',
    borderWidth: 2,
  },
  msCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  msSeqCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msSeqText: {
    fontSize: 13,
    fontWeight: '800',
  },
  msEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.4,
  },
  msTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 1,
    lineHeight: 18,
  },
  msMenuBtn: {
    padding: 4,
    marginRight: -4,
    marginTop: -4,
  },
  msBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  msStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
  },
  msStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  msCustomPill: {
    backgroundColor: '#FFF7ED',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  msCustomPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C2410C',
  },
  msDueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  msDueText: {
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  msProgressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  msTaskCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  msPctText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  msBarBg: {
    height: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    overflow: 'hidden',
  },
  msBarFill: {
    height: '100%',
    borderRadius: 99,
  },
  msQuickBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    paddingVertical: 8,
  },
  msQuickBtnStart: {
    backgroundColor: '#EEF2FF',
  },
  msQuickBtnComplete: {
    backgroundColor: '#ECFDF5',
  },
  msQuickBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  boardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  activeFilterPill: {
    marginTop: 4,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 210,
  },
  activeFilterText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F0FBD',
    flexShrink: 1,
  },
  viewToggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 11,
    padding: 3,
  },
  viewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewToggleBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  viewToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  viewToggleTextActive: {
    color: '#0F172A',
  },
  emptyBoardCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    padding: 20,
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyBoardIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBoardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 8,
    textAlign: 'center',
  },
  emptyBoardSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 17,
  },
  emptyBoardBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F0FBD',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  emptyBoardBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  kanbanScroll: {
    gap: 12,
    paddingBottom: 8,
  },
  kanbanCol: {
    width: 276,
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  kanbanColHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 4,
    paddingBottom: 10,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  kanbanColTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    flex: 1,
  },
  countPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  kanbanEmptyDrop: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 22,
    alignItems: 'center',
  },
  kanbanEmptyText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  kanbanAddBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 10,
  },
  kanbanAddText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 11,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  taskCardDone: {
    borderColor: '#A7F3D0',
  },
  taskCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priorityBadge: {
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  priorityBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  templateBadge: {
    backgroundColor: '#EEF2FF',
    borderRadius: 99,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  templateBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4338CA',
  },
  moveIconBtn: {
    padding: 5,
    borderRadius: 7,
    backgroundColor: '#F8FAFC',
  },
  taskCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 6,
    lineHeight: 18,
  },
  taskTitleDone: {
    color: '#64748B',
    textDecorationLine: 'line-through',
  },
  taskMilestoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  taskMilestoneText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
    maxWidth: 210,
  },
  taskCardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  taskMetaText: {
    fontSize: 11,
    fontWeight: '600',
  },
  checklistPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  checklistPillDone: {
    backgroundColor: '#ECFDF5',
  },
  checklistPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  listSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  listSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  listSectionTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  listAddBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  listAddBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F0FBD',
  },
  listEmptyText: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  listRowDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    marginTop: 5,
  },
  listRowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 18,
  },
  taskMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  listMsText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    maxWidth: 150,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 16,
  },
  pickerModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    maxHeight: '85%',
  },
  pickerModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  pickerModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  pickerModalSub: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 3,
    lineHeight: 17,
  },
});
