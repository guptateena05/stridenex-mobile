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
  ArrowRight,
  ArrowRightLeft,
  CalendarDays,
  ChartGantt,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Columns3,
  Flag,
  Inbox,
  Layers,
  LayoutGrid,
  Link2,
  List,
  ListChecks,
  ListPlus,
  Lock,
  Map as MapIcon,
  MoreHorizontal,
  PlayCircle,
  Plus,
  Rocket,
  Sparkles,
  Target,
  User,
  X,
} from 'lucide-react-native';
import { typography } from '@/theme/typography';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getVentureDetails, getVentures, type ApiVenture } from '@/api/venture.services';
import {
  teamService,
  toPermission,
  type AssignableMember,
  type VenturePermission,
} from '@/api/team.services';
import {
  executionService,
  TASK_STATUSES,
  type MilestoneStatus,
  type NewTaskPayload,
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
  taskGate,
  type TaskGate,
} from '@/components/venturelab/execution/executionHelpers';
import { DateRangePill } from '@/components/venturelab/execution/DateRangePill';
import { GateBadge } from '@/components/venturelab/execution/GateBadge';
import { TaskGanttChart } from '@/components/venturelab/execution/TaskGanttChart';
import { TaskListView } from '@/components/venturelab/execution/TaskListView';
import {
  DeleteMilestoneModal,
  MilestoneActionModal,
  MilestoneFormModal,
  MoveTaskModal,
  TaskDetailModal,
  TaskFormModal,
  type MilestoneFormValues,
  type TaskFormValues,
} from '@/components/venturelab/execution/ExecutionModals';
import {
  bmcShortName,
  BUSINESS_LEVERS,
} from '@/components/venturelab/shared/bmcConstants';
import {
  PendingInvitesBanner,
  ReadOnlyAccessBanner,
  SharedVentureBadge,
} from '@/components/venturelab/shared/VentureBanners';
import {
  buildAssigneeOptions,
  recomputeMilestone,
} from '@/components/venturelab/shared/ventureProgress';
import {
  QuickCreateVentureModal,
  VentureSwitcherModal,
  type DropdownAnchor,
} from '@/components/venturelab/shared/VentureSwitcherModal';
import { VentureEmptyState } from '@/components/venturelab/shared/VentureEmptyState';

const TASKS_VIEW_KEY = 'stridenex:venturelab:tasks-view';
const LEGACY_TASKS_VIEW_KEY = 'stridenex:venturelab:tasks-list-view';
const TASK_VIEWS = ['board', 'list', 'gantt'] as const;
type TaskView = (typeof TASK_VIEWS)[number];

const initialsOf = (label: string): string =>
  label
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '?';

export const ExecutionHubScreen = () => {
  const insets = useSafeAreaInsets();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { userName } = useAuth();
  const { showToast } = useToast();

  // Venture state
  const [ventures, setVentures] = useState<ApiVenture[]>([]);
  const [activeVenture, setActiveVenture] = useState<ApiVenture | null>(null);
  const [userEmail, setUserEmail] = useState<string>('');
  const [currentPermission, setCurrentPermission] = useState<VenturePermission | null>(null);
  const [assignableMembers, setAssignableMembers] = useState<AssignableMember[]>([]);
  const [invitationsCount, setInvitationsCount] = useState(0);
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

  const effectivePerm: VenturePermission =
    currentPermission ?? toPermission(activeVenture?.my_permission) ?? 'Owner';
  const canEdit = effectivePerm !== 'Viewer';
  const isReadOnly = !canEdit;

  // UI state matching Web ExecutionView
  const [filter, setFilter] = useState<string | null>(null);
  const [assigneeFilter, setAssigneeFilter] = useState<string>('');
  const [assigneePickerOpen, setAssigneePickerOpen] = useState(false);
  const [taskView, setTaskView] = useState<TaskView>('board');

  // Modals
  const [milestoneForm, setMilestoneForm] = useState<{ milestone?: VentureMilestone } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [applyBusy, setApplyBusy] = useState(false);
  const [deletingMilestone, setDeletingMilestone] = useState<VentureMilestone | null>(null);
  const [deleteMilestoneBusy, setDeleteMilestoneBusy] = useState(false);
  const [menuMilestone, setMenuMilestone] = useState<VentureMilestone | null>(null);

  const [taskForm, setTaskForm] = useState<{ open: boolean; status?: TaskStatus } | null>(null);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [movingTask, setMovingTask] = useState<VentureTask | null>(null);

  const isFetchingRef = useRef(false);
  const activeVentureIdRef = useRef<string>('');
  const taskQueuesRef = useRef(new Map<string, Promise<unknown>>());

  const inOrder = <T,>(taskName: string, run: () => Promise<T>): Promise<T> => {
    const prev = taskQueuesRef.current.get(taskName) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(run);
    taskQueuesRef.current.set(taskName, next);
    void next
      .finally(() => {
        if (taskQueuesRef.current.get(taskName) === next) {
          taskQueuesRef.current.delete(taskName);
        }
      })
      .catch(() => undefined);
    return next;
  };

  // Load persisted Board | List | Gantt preference matching Web useLocalChoice
  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(TASKS_VIEW_KEY),
      AsyncStorage.getItem(LEGACY_TASKS_VIEW_KEY),
    ])
      .then(([val, legacy]) => {
        if (route?.params?.tab === 'project') {
          setTaskView('board');
          return;
        }
        if (val && (TASK_VIEWS as readonly string[]).includes(val)) {
          setTaskView(val as TaskView);
        } else if (val === null && (legacy === '1' || legacy === 'true')) {
          setTaskView('list');
        }
      })
      .catch(() => {});
  }, [route?.params?.tab]);

  const handleChangeView = useCallback((nextView: TaskView) => {
    setTaskView(nextView);
    AsyncStorage.setItem(TASKS_VIEW_KEY, nextView).catch(() => {});
  }, []);

  // Load milestones, tasks, permissions & invitations for a venture (APIs 3 & 7 + team)
  const loadExecutionForVenture = useCallback(async (ventureId: string, isPull = false) => {
    if (!ventureId) return;
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [msList, tasksRes, teamRes, invites] = await Promise.all([
        executionService.getMilestones(ventureId),
        executionService.getTasks({ venture: ventureId }),
        teamService.getTeamMembers(ventureId).catch(() => null),
        teamService.getMyInvitations().catch(() => []),
      ]);
      if (activeVentureIdRef.current !== ventureId) return;
      setMilestones(msList);
      setTasks(tasksRes.tasks);
      if (teamRes) {
        setCurrentPermission(teamRes.my_permission);
        setAssignableMembers(teamRes.assignable_members ?? []);
      } else {
        setAssignableMembers([]);
      }
      setInvitationsCount(Array.isArray(invites) ? invites.length : 0);
    } catch (e) {
      if (activeVentureIdRef.current !== ventureId) return;
      setError(errMsg(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const syncMilestones = useCallback((ventureId: string) => {
    executionService
      .getMilestones(ventureId)
      .then((ms) => {
        if (activeVentureIdRef.current === ventureId) setMilestones(ms);
      })
      .catch(() => {});
  }, []);

  const syncStage = useCallback((ventureId?: string) => {
    const id = ventureId || activeVentureIdRef.current;
    if (!id) return;
    getVentureDetails(id)
      .then((details) => {
        if (!details || !details.name) return;
        if (activeVentureIdRef.current === details.name) {
          setActiveVenture((prev) => (prev ? { ...prev, ...details } : details));
        }
        setVentures((prev) =>
          prev.map((v) => (v.name === details.name ? { ...v, ...details } : v))
        );
      })
      .catch(() => {});
  }, []);

  const initialize = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const [resp, storedEmail] = await Promise.all([
        getVentures(),
        AsyncStorage.getItem('userEmail').catch(() => null),
      ]);
      if (storedEmail) setUserEmail(storedEmail);
      const targetId = route?.params?.ventureId || (await AsyncStorage.getItem('activeVentureId'));

      if (Array.isArray(resp) && resp.length > 0) {
        setVentures(resp);
        const matched = resp.find((v) => v.name === targetId) || resp[0];
        const prevId = activeVentureIdRef.current;
        activeVentureIdRef.current = matched.name;
        setActiveVenture(matched);
        setCurrentPermission(toPermission(matched.my_permission));
        await AsyncStorage.setItem('activeVentureId', matched.name);
        await AsyncStorage.setItem('activeVentureName', matched.venture_name || matched.name);
        if (prevId !== matched.name) {
          setFilter(null);
          setAssigneeFilter('');
        }
        await loadExecutionForVenture(matched.name);
      } else {
        setVentures([]);
        activeVentureIdRef.current = '';
        setActiveVenture(null);
        setCurrentPermission(null);
        setAssignableMembers([]);
        setMilestones([]);
        setTasks([]);
        setLoading(false);
        const invites = await teamService.getMyInvitations().catch(() => []);
        setInvitationsCount(Array.isArray(invites) ? invites.length : 0);
        await AsyncStorage.multiRemove(['activeVentureId', 'activeVentureName']).catch(() => {});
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
    setCurrentPermission(toPermission(ven.my_permission));
    setAssignableMembers([]);
    setFilter(null);
    setAssigneeFilter('');
    setOpenTaskId(null);
    setPickerOpen(false);
    setMilestoneForm(null);
    setTaskForm(null);
    setDeletingMilestone(null);
    setMenuMilestone(null);
    setMovingTask(null);
    await AsyncStorage.setItem('activeVentureId', ven.name);
    await AsyncStorage.setItem('activeVentureName', ven.venture_name || ven.name);
    showToast(`Active venture: "${ven.venture_name || ven.name}"`, 'info');
    await loadExecutionForVenture(ven.name);
  };

  // API 2: Start Execution Process (standard 6-business-lever template linked to BMC blocks)
  const startExecution = async () => {
    if (applyBusy || !activeVenture) return;
    setApplyBusy(true);
    try {
      const res = await executionService.applyRoadmapTemplate(activeVenture.name);
      const [msList, tasksRes] = await Promise.all([
        executionService.getMilestones(activeVenture.name),
        executionService.getTasks({ venture: activeVenture.name }),
      ]);
      if (activeVentureIdRef.current === activeVenture.name) {
        setMilestones(msList);
        setTasks(tasksRes.tasks);
      }
      const totalMilestones = res.total_milestones || msList.length;
      const totalTasks = res.total_tasks || tasksRes.tasks.filter((t) => !t.is_custom).length;
      showToast(
        `6-lever roadmap ready: ${totalMilestones} milestones, ${totalTasks} tasks`,
        'success'
      );
      setPickerOpen(false);
      setFilter(null);
      syncStage(activeVenture.name);
    } catch (e) {
      showToast(`Couldn’t start the execution process: ${errMsg(e)}`, 'error');
    } finally {
      setApplyBusy(false);
    }
  };

  // API 4 & 5: Create / Update Milestone
  const handleSubmitMilestone = async (v: MilestoneFormValues) => {
    if (!activeVenture || !canEdit) return;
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
        ...(v.linked_bmc_blocks ? { linked_bmc_blocks: v.linked_bmc_blocks } : {}),
      });
      if (created.name && v.linked_bmc_blocks && !created.linked_bmc_blocks) {
        created.linked_bmc_blocks = v.linked_bmc_blocks;
      }
      if (created.name) {
        setMilestones((prev) =>
          [...prev, created].sort((a, b) => a.sequence - b.sequence)
        );
      } else {
        await loadExecutionForVenture(activeVenture.name);
      }
      syncStage(activeVenture.name);
      showToast('Milestone added', 'success');
    }
    setMilestoneForm(null);
  };

  const handleUpdateMilestone = async (
    m: VentureMilestone,
    patch: {
      title?: string;
      target_date?: string;
      status?: MilestoneStatus;
      completion_percent?: number;
      linked_bmc_blocks?: string[];
    }
  ) => {
    if (!canEdit) return;
    const body = { ...patch };
    const hasTasks = tasks.some((t) => t.milestone === m.name) || (m.total_tasks ?? 0) > 0;
    if (hasTasks) {
      // Backend derives progress % from tasks when tasks exist.
      delete body.completion_percent;
    } else if (patch.status && patch.completion_percent === undefined) {
      const pct = percentForMilestoneStatus(patch.status, m.completion_percent);
      if (pct !== undefined) body.completion_percent = pct;
    }

    const put = (next: Partial<VentureMilestone>) =>
      setMilestones((prev) => prev.map((x) => (x.name === m.name ? { ...x, ...next } : x)));

    put(body);
    try {
      const saved = await executionService.updateMilestone({ name: m.name, ...body });
      if (saved) {
        put({
          ...saved,
          linked_bmc_blocks:
            saved.linked_bmc_blocks ?? body.linked_bmc_blocks ?? m.linked_bmc_blocks,
        });
      }
      syncStage(m.venture);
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
      // Surface exact backend guard messages (e.g. incomplete tasks).
      .catch((e) => showToast(errMsg(e), 'error'));
  };

  // API 6: Delete Milestone
  const confirmDeleteMilestone = async () => {
    if (!deletingMilestone || !activeVenture || !canEdit) return;
    setDeleteMilestoneBusy(true);
    try {
      await executionService.deleteMilestone(deletingMilestone.name);
      setMilestones((prev) => prev.filter((x) => x.name !== deletingMilestone.name));
      if (filter === deletingMilestone.name) setFilter(null);
      showToast('Milestone deleted', 'success');
      setDeletingMilestone(null);
      syncStage(activeVenture.name);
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

  const afterRevert = (why: string) => {
    if (activeVenture) {
      void loadExecutionForVenture(activeVenture.name, true);
    }
    syncStage();
    showToast(why, 'info');
  };

  const tasksByName = useMemo(() => new Map(tasks.map((t) => [t.name, t])), [tasks]);
  const gateOf = useCallback(
    (t: VentureTask): TaskGate => taskGate(t, tasksByName, milestones),
    [tasksByName, milestones]
  );

  // API 8: Create Task
  const handleCreateTask = async (v: TaskFormValues) => {
    if (!activeVenture || !canEdit) return;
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
    let hydrated: VentureTask = created;
    if (created.name) {
      const assignedLabel = created.assigned_to
        ? assigneeOptions.find((a) => a.student === created.assigned_to)?.label ??
          created.assigned_to_name ??
          created.assigned_to
        : null;
      hydrated = {
        ...created,
        ...(assignedLabel ? { assigned_to_name: assignedLabel } : {}),
        dependencies:
          !created.dependencies.length && payload.dependencies?.length
            ? payload.dependencies.map((d) => ({ ...d }))
            : created.dependencies,
      };
      const nextTasks = [...tasks, hydrated];
      setTasks(nextTasks);
      const msId = hydrated.milestone || v.milestone;
      if (msId) {
        setMilestones((ms) => recomputeMilestone(msId, nextTasks, ms));
      }
      syncMilestones(activeVenture.name);
      syncStage(activeVenture.name);
    } else {
      await loadExecutionForVenture(activeVenture.name);
    }
    setTaskForm(null);
    if (hydrated.assigned_to) {
      showAssignmentToast(hydrated, hydrated.assigned_to);
    } else {
      showToast(`Task “${created.title || v.title}” created`, 'success');
    }
  };

  // API 9: Update Task (optimistic unless completion guard likely refuses, with cascade reload)
  const setTaskRow = (name: string, fn: (t: VentureTask) => VentureTask) =>
    setTasks((prev) => prev.map((t) => (t.name === name ? fn(t) : t)));

  const handleUpdateTask = async (task: VentureTask, patch: TaskPatch) => {
    if (!canEdit) return;
    const before = tasks.find((t) => t.name === task.name) ?? task;
    const statusChanged = patch.status !== undefined && patch.status !== before.status;
    const gate = gateOf(before);
    const likelyRefused =
      patch.status === 'Done' &&
      statusChanged &&
      (gate.blockers.length > 0 || gate.openSubtasks > 0);
    const milestonesBefore = milestones;

    const local: Partial<VentureTask> = { ...patch, dependencies: undefined };
    if (patch.dependencies) {
      local.dependencies = patch.dependencies.map((d) => {
        const dep = tasksByName.get(d.depends_on_task);
        return {
          ...d,
          depends_on_title: dep?.title,
          depends_on_status: dep?.status,
          depends_on_milestone: dep?.milestone ?? undefined,
        };
      });
    } else {
      delete local.dependencies;
    }

    const applyLocal = () => {
      const nextTasks = tasks.map((t) => (t.name === task.name ? { ...t, ...local } : t));
      setTasks(nextTasks);
      if (statusChanged && before.milestone) {
        setMilestones((ms) => recomputeMilestone(before.milestone, nextTasks, ms));
      }
    };

    if (!likelyRefused) applyLocal();
    try {
      const { reverted_dependents, ...saved } = await inOrder(task.name, () =>
        executionService.updateTask(task.name, patch)
      );
      if (likelyRefused) applyLocal();
      setTaskRow(task.name, (t) => ({
        ...t,
        ...saved,
        assigned_to_name:
          'assigned_to' in saved
            ? saved.assigned_to
              ? saved.assigned_to_name ?? t.assigned_to_name
              : null
            : t.assigned_to_name,
        checklist: t.checklist,
      }));
      if (reverted_dependents.length > 0) {
        const n = reverted_dependents.length;
        afterRevert(
          `${n} dependent task${n === 1 ? '' : 's'} moved back to In Progress because “${before.title}” was reopened`
        );
      } else if (statusChanged) {
        syncMilestones(task.venture);
        syncStage(task.venture);
      }
      if (patch.dependencies) {
        executionService
          .getTasks({ venture: task.venture })
          .then(({ tasks: freshTasks }) => {
            if (activeVentureIdRef.current === task.venture) setTasks(freshTasks);
          })
          .catch(() => {});
      }
    } catch (e) {
      if (!likelyRefused) {
        const rolledBack = tasks.map((t) =>
          t.name === task.name
            ? {
                ...t,
                ...Object.fromEntries(
                  Object.keys(local).map((k) => [k, before[k as keyof VentureTask]])
                ),
              }
            : t
        );
        setTasks(rolledBack);
        if (statusChanged && before.milestone) {
          const oldMs = milestonesBefore.find((m) => m.name === before.milestone);
          if (oldMs) {
            setMilestones((ms) => ms.map((m) => (m.name === oldMs.name ? oldMs : m)));
          }
        }
      }
      throw e;
    }
  };

  const handleAssignTask = async (task: VentureTask, student: string | null) => {
    if (!canEdit) return;
    const label = student
      ? assigneeOptions.find((a) => a.student === student)?.label ?? student
      : null;
    await handleUpdateTask(task, { assigned_to: student });
    setTaskRow(task.name, (t) => ({ ...t, assigned_to: student, assigned_to_name: label }));
    if (student) {
      showAssignmentToast(task, student);
    }
  };

  const handleMoveTask = (task: VentureTask, nextStatus: TaskStatus) => {
    if (!canEdit || task.status === nextStatus) return;
    const order = tasks
      .filter((t) => t.status === nextStatus && t.name !== task.name)
      .reduce((max, t) => Math.max(max, t.order_in_column + 1), 0);

    handleUpdateTask(task, { status: nextStatus, order_in_column: order })
      .then(() => {
        if (nextStatus === 'Done') {
          showToast(`“${task.title}” done ✓`, 'success');
        }
      })
      .catch((e) => showToast(errMsg(e), 'error'));
  };

  // API 10: Delete Task
  const handleDeleteTask = async (task: VentureTask) => {
    if (!canEdit) return;
    await inOrder(task.name, () => executionService.deleteTask(task.name));
    const nextTasks = tasks
      .filter((t) => t.name !== task.name)
      .map((t) => ({
        ...t,
        dependencies: t.dependencies.filter((d) => d.depends_on_task !== task.name),
        blocked_by: t.blocked_by?.filter((b) => b.name !== task.name),
      }));
    setTasks(nextTasks);
    if (task.milestone) {
      setMilestones((ms) => recomputeMilestone(task.milestone, nextTasks, ms));
    }
    syncMilestones(task.venture);
    syncStage(task.venture);
  };

  // APIs 11, 12, 13: Checklist CRUD
  const setChecklistRows = (
    taskName: string,
    fn: (rows: VentureTaskChecklist[]) => VentureTaskChecklist[]
  ) => setTaskRow(taskName, (t) => ({ ...t, checklist: fn(t.checklist) }));

  const handleAddChecklistItem = async (task: VentureTask, text: string) => {
    const clean = text.trim();
    if (!clean || !activeVenture) return;
    const wasDone = (tasksByName.get(task.name) ?? task).status === 'Done';
    const rows = await inOrder(task.name, () => executionService.addChecklistItem(task.name, clean));
    if (rows.length > 0) {
      setChecklistRows(task.name, () => rows);
    } else {
      await loadExecutionForVenture(activeVenture.name);
    }
    if (wasDone) {
      afterRevert(`“${task.title}” moved back to In Progress — it has a new open subtask`);
    }
  };

  const handleUpdateChecklistItem = async (
    task: VentureTask,
    row: VentureTaskChecklist,
    patch: { checklist_item?: string; is_completed?: 0 | 1 }
  ) => {
    const reopens =
      patch.is_completed === 0 &&
      !!row.is_completed &&
      (tasksByName.get(task.name) ?? task).status === 'Done';
    const put = (next: Partial<VentureTaskChecklist>) =>
      setChecklistRows(task.name, (rows) =>
        rows.map((r) => (r.name === row.name ? { ...r, ...next } : r))
      );
    put(patch);
    try {
      await inOrder(task.name, () =>
        executionService.updateChecklistItem({
          task: task.name,
          checklist_id: row.name,
          ...patch,
        })
      );
    } catch (e) {
      put({ checklist_item: row.checklist_item, is_completed: row.is_completed });
      throw e;
    }
    if (reopens) {
      afterRevert(`“${task.title}” moved back to In Progress — a subtask was unticked`);
    }
  };

  const handleDeleteChecklistItem = async (task: VentureTask, row: VentureTaskChecklist) => {
    const currentRows = tasks.find((t) => t.name === task.name)?.checklist ?? [];
    const index = currentRows.findIndex((r) => r.name === row.name);
    setChecklistRows(task.name, (rows) => rows.filter((r) => r.name !== row.name));
    try {
      await inOrder(task.name, () => executionService.deleteChecklistItem(task.name, row.name));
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

  const assigneeOptions = useMemo(
    () => buildAssigneeOptions(assignableMembers, tasks),
    [assignableMembers, tasks]
  );

  const assigneeLabels = useMemo(
    () => Object.fromEntries(assigneeOptions.map((o) => [o.student, o.label])),
    [assigneeOptions]
  );

  const myAssigneeIds = useMemo(() => {
    const ids = new Set<string>();
    const lowerEmail = userEmail.trim().toLowerCase();
    for (const m of assignableMembers) {
      if (
        (lowerEmail && m.student_email?.toLowerCase() === lowerEmail) ||
        (userName && (m.student === userName || m.student_name === userName))
      ) {
        ids.add(m.student);
      }
    }
    return ids;
  }, [assignableMembers, userEmail, userName]);

  const showAssignmentToast = useCallback(
    (task: VentureTask, student: string) => {
      const assignee = assignableMembers.find((member) => member.student === student);
      const assignedToSelf =
        myAssigneeIds.has(student) ||
        (!!userEmail &&
          assignee?.student_email?.toLowerCase() === userEmail.trim().toLowerCase());
      showToast(
        `“${task.title}” assigned to ${assignedToSelf ? 'you' : assignee?.student_name ?? student}`,
        'success'
      );
    },
    [assignableMembers, myAssigneeIds, userEmail, showToast]
  );

  const hasRoadmap = milestones.length > 0;
  const selectedMilestone = filter ? milestones.find((m) => m.name === filter) ?? null : null;
  const milestoneTasks = useMemo(
    () => (selectedMilestone ? tasks.filter((t) => t.milestone === selectedMilestone.name) : tasks),
    [selectedMilestone, tasks]
  );
  const shownTasks = useMemo(() => {
    if (!assigneeFilter) return milestoneTasks;
    if (assigneeFilter === '__me__') {
      return milestoneTasks.filter(
        (t) =>
          (!!t.assigned_to && myAssigneeIds.has(t.assigned_to)) ||
          (!!userName && (t.assigned_to === userName || t.assigned_to_name === userName))
      );
    }
    if (assigneeFilter === '__unassigned__') {
      return milestoneTasks.filter((t) => !t.assigned_to);
    }
    return milestoneTasks.filter((t) => t.assigned_to === assigneeFilter);
  }, [milestoneTasks, assigneeFilter, myAssigneeIds, userName]);

  const assigneeFilterLabel = useMemo(() => {
    if (!assigneeFilter) return 'All assignees';
    if (assigneeFilter === '__me__') return 'Assigned to me';
    if (assigneeFilter === '__unassigned__') return 'Unassigned';
    return assigneeLabels[assigneeFilter] || assigneeFilter;
  }, [assigneeFilter, assigneeLabels]);

  const showAssigneeFilter =
    assigneeOptions.length > 0 || tasks.some((t) => Boolean(t.assigned_to));

  const taskCountsByMilestone = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const t of tasks) {
      if (t.milestone) {
        acc[t.milestone] = (acc[t.milestone] ?? 0) + 1;
      }
    }
    return acc;
  }, [tasks]);

  const doneCountsByMilestone = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const t of tasks) {
      if (t.milestone && t.status === 'Done') {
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
        <VentureEmptyState mode="loading" />
      </SafeAreaView>
    );
  }

  if (!activeVenture && !loading && !error) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        {invitationsCount > 0 && (
          <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
            <PendingInvitesBanner
              count={invitationsCount}
              onPressView={() => {
                const parent = navigation.getParent();
                if (parent) parent.navigate('ModuleTabs', { screen: 'Team' });
                else navigation.navigate('Team');
              }}
            />
          </View>
        )}
        <VentureEmptyState mode="empty" onCreate={() => setShowCreateVenture(true)} />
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
  }

  if (error && !activeVenture) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <VentureEmptyState mode="error" error={error} onRetry={initialize} />
      </SafeAreaView>
    );
  }

  /* ---------------- Main UI ---------------- */

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => activeVenture && loadExecutionForVenture(activeVenture.name, true)}
            tintColor="#0F0FBD"
            colors={['#0F0FBD']}
          />
        }
      >
        {/* Banners matching Web */}
        <PendingInvitesBanner
          count={invitationsCount}
          onPressView={() => {
            const parent = navigation.getParent();
            if (parent) parent.navigate('ModuleTabs', { screen: 'Team' });
            else navigation.navigate('Team');
          }}
        />
        {isReadOnly && <ReadOnlyAccessBanner />}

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
              {activeVenture?.is_shared ? (
                <SharedVentureBadge
                  myPermission={effectivePerm}
                  isShared={activeVenture?.is_shared}
                />
              ) : null}
            </View>

            {activeVenture?.tagline ? (
              <Text style={styles.ventureTagline}>{activeVenture.tagline}</Text>
            ) : null}

            {/* Action Buttons matching Web ExecutionView */}
            {canEdit && (
              <View style={styles.actionsGrid}>
                {hasRoadmap && (
                  <TouchableOpacity
                    style={[
                      styles.outlineActionBtn,
                      stats.templateApplied && styles.outlineActionBtnDisabled,
                    ]}
                    onPress={() => setPickerOpen(true)}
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
                      {stats.templateApplied ? 'Roadmap generated' : 'Generate Roadmap'}
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.outlineActionBtn, !hasRoadmap && { flex: 0, width: '100%' }]}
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
            )}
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
              Milestone {stats.activeMilestone.sequence} ·{' '}
              {Math.round(stats.activeMilestone.completion_percent)}% done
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
          isReadOnly ? (
            <View style={styles.emptyBoardCard}>
              <View style={styles.emptyBoardIcon}>
                <Lock size={20} color="#64748B" />
              </View>
              <Text style={styles.emptyBoardTitle}>No execution roadmap yet</Text>
              <Text style={styles.emptyBoardSub}>
                {activeVenture?.venture_name || activeVenture?.name || 'This venture'} doesn’t have
                any milestones yet. You have read-only access, so only the venture owner or an
                editor can initialize a roadmap or create milestones.
              </Text>
            </View>
          ) : (
          /* State A: No Roadmap Yet -> 1-Click 6-Lever Execution Roadmap Onboarding */
          <View style={styles.onboardSection}>
            <View style={styles.onboardCard}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={styles.onboardIcon}>
                  <Sparkles size={20} color="#0F0FBD" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.onboardEyebrow}>START YOUR EXECUTION ROADMAP</Text>
                  <Text style={styles.onboardTitle}>
                    Launch Your 6-Lever Execution Roadmap
                  </Text>
                  <Text style={styles.onboardSub}>
                    Initialize your venture’s execution across the 6 core business levers,
                    automatically linked to your Business Model Canvas.
                  </Text>
                </View>
              </View>

              <View style={styles.leverListWrap}>
                {BUSINESS_LEVERS.map((lever, i) => (
                  <View key={lever} style={styles.leverPill}>
                    <View style={styles.leverNumCircle}>
                      <Text style={styles.leverNumText}>{i + 1}</Text>
                    </View>
                    <Text style={styles.leverPillText}>{lever}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.leverHintRow}>
                <Link2 size={13} color="#64748B" style={{ marginTop: 2 }} />
                <Text style={styles.leverHintText}>
                  Each lever moves the canvas blocks it’s linked to. Starter tasks depend on each
                  other across levers.
                </Text>
              </View>

              <View style={styles.onboardActionsCol}>
                <TouchableOpacity
                  style={[styles.startExecPrimaryBtn, applyBusy && { opacity: 0.7 }]}
                  onPress={startExecution}
                  disabled={applyBusy}
                  activeOpacity={0.85}
                >
                  {applyBusy ? (
                    <>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.startExecPrimaryText}>Initializing roadmap…</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.startExecPrimaryText}>Start Execution Process</Text>
                      <ArrowRight size={15} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.onboardBtn}
                  onPress={() => setMilestoneForm({})}
                  disabled={applyBusy}
                  activeOpacity={0.75}
                >
                  <Plus size={14} color="#0F172A" style={{ marginRight: 6 }} />
                  <Text style={styles.onboardBtnText}>Start from scratch instead</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
          )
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
                  const pct = m.status === 'Completed' ? 100 : Math.round(m.completion_percent);
                  const isSelected = filter === m.name;
                  const tCount = taskCountsByMilestone[m.name] ?? m.total_tasks ?? 0;
                  const dCount =
                    doneCountsByMilestone[m.name] ??
                    (taskCountsByMilestone[m.name] === undefined ? m.done_tasks ?? 0 : 0);
                  const linkedBlocks = m.linked_bmc_blocks ?? [];
                  const shownBlocks = linkedBlocks.slice(0, 3);
                  const extraBlocks = linkedBlocks.length - shownBlocks.length;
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

                        {canEdit && (
                          <TouchableOpacity
                            style={styles.msMenuBtn}
                            onPress={() => setMenuMilestone(m)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <MoreHorizontal size={18} color="#64748B" />
                          </TouchableOpacity>
                        )}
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

                      {linkedBlocks.length > 0 && (
                        <View style={styles.msBlocksRow}>
                          <LayoutGrid size={11} color="#94A3B8" style={{ marginTop: 2 }} />
                          <View style={styles.msBlocksWrap}>
                            {shownBlocks.map((b) => (
                              <View key={b} style={styles.msBlockPill}>
                                <Text style={styles.msBlockPillText} numberOfLines={1}>
                                  {bmcShortName(b)}
                                </Text>
                              </View>
                            ))}
                            {extraBlocks > 0 && (
                              <View style={styles.msBlockMorePill}>
                                <Text style={styles.msBlockMoreText}>+{extraBlocks} more</Text>
                              </View>
                            )}
                          </View>
                        </View>
                      )}

                      <View style={styles.msDueRow}>
                        <CalendarDays size={13} color={due.color} />
                        <Text style={[styles.msDueText, { color: due.color }]} numberOfLines={1}>
                          {due.label}
                        </Text>
                      </View>

                      <View style={{ marginTop: 10 }}>
                        <View style={styles.msProgressLabelRow}>
                          <Text style={styles.msTaskCountText}>
                            {tCount ? `${dCount}/${tCount} tasks` : 'No tasks'}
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

                      {canEdit && nextStatus && (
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
                <View style={{ flex: 1, minWidth: 140 }}>
                  <Text style={styles.sectionTitle}>Task Board</Text>
                  {taskView === 'list' ? null : selectedMilestone ? (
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

                {/* Board / List / Gantt View Toggle */}
                <View style={styles.viewToggleGroup}>
                  {(
                    [
                      ['board', 'Board', Columns3],
                      ['list', 'List', List],
                      ['gantt', 'Gantt', ChartGantt],
                    ] as const
                  ).map(([v, lbl, Icon]) => {
                    const active = taskView === v;
                    return (
                      <TouchableOpacity
                        key={v}
                        style={[styles.viewToggleBtn, active && styles.viewToggleBtnActive]}
                        onPress={() => handleChangeView(v)}
                        activeOpacity={0.75}
                      >
                        <Icon size={13} color={active ? '#0F172A' : '#64748B'} />
                        <Text
                          style={[
                            styles.viewToggleText,
                            active && styles.viewToggleTextActive,
                          ]}
                        >
                          {lbl}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {showAssigneeFilter && (
                <View style={styles.assigneeFilterRow}>
                  <TouchableOpacity
                    style={[
                      styles.assigneeFilterBtn,
                      !!assigneeFilter && styles.assigneeFilterBtnActive,
                    ]}
                    onPress={() => setAssigneePickerOpen(true)}
                    activeOpacity={0.75}
                  >
                    <User size={13} color={assigneeFilter ? '#0F0FBD' : '#64748B'} />
                    <Text
                      style={[
                        styles.assigneeFilterText,
                        !!assigneeFilter && styles.assigneeFilterTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {assigneeFilterLabel}
                    </Text>
                    <ChevronDown size={13} color={assigneeFilter ? '#0F0FBD' : '#94A3B8'} />
                  </TouchableOpacity>
                  {!!assigneeFilter && (
                    <TouchableOpacity
                      style={styles.assigneeClearBtn}
                      onPress={() => setAssigneeFilter('')}
                    >
                      <X size={12} color="#64748B" />
                      <Text style={styles.assigneeClearText}>Reset</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Empty Board Callout (Board view only — List/Gantt views render their own empty states) */}
              {taskView === 'board' && shownTasks.length === 0 && (
                <View style={styles.emptyBoardCard}>
                  <View style={styles.emptyBoardIcon}>
                    <Inbox size={20} color="#64748B" />
                  </View>
                  <Text style={styles.emptyBoardTitle}>
                    {assigneeFilter && milestoneTasks.length > 0
                      ? 'No tasks match this assignee filter'
                      : selectedMilestone
                      ? `No tasks in “${selectedMilestone.title}” yet`
                      : 'No tasks yet'}
                  </Text>
                  <Text style={styles.emptyBoardSub}>
                    {assigneeFilter && milestoneTasks.length > 0
                      ? 'Reset the assignee filter to view all tasks on the board.'
                      : 'Break your milestones into small, doable tasks and move them across the board as you go.'}
                  </Text>
                  {assigneeFilter && milestoneTasks.length > 0 ? (
                    <TouchableOpacity
                      style={styles.emptyBoardBtn}
                      onPress={() => setAssigneeFilter('')}
                      activeOpacity={0.8}
                    >
                      <X size={14} color="#FFFFFF" />
                      <Text style={styles.emptyBoardBtnText}>Reset filter</Text>
                    </TouchableOpacity>
                  ) : canEdit ? (
                    <TouchableOpacity
                      style={styles.emptyBoardBtn}
                      onPress={() => setTaskForm({ open: true, status: 'To Do' })}
                      activeOpacity={0.8}
                    >
                      <Plus size={14} color="#FFFFFF" />
                      <Text style={styles.emptyBoardBtnText}>Add a task</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}

              {/* Gantt View vs List View vs Kanban Board View */}
              {taskView === 'gantt' ? (
                <TaskGanttChart
                  tasks={shownTasks}
                  milestones={milestones}
                  ventureCreatedAt={activeVenture?.creation}
                  onOpen={(t) => setOpenTaskId(t.name)}
                  gateOf={gateOf}
                  assigneeLabels={assigneeLabels}
                />
              ) : taskView === 'list' ? (
                <TaskListView
                  key={activeVenture?.name || 'none'}
                  tasks={shownTasks}
                  milestones={milestones}
                  milestonesByName={milestonesByName}
                  milestoneFilter={selectedMilestone?.name ?? ''}
                  onMilestoneFilter={setFilter}
                  onOpen={(t) => setOpenTaskId(t.name)}
                  onMove={(t) => setMovingTask(t)}
                  onAdd={(s) => setTaskForm({ open: true, status: s })}
                  gateOf={gateOf}
                  readOnly={isReadOnly}
                  assigneeLabels={assigneeLabels}
                />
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

                                  {canEdit && (
                                    <TouchableOpacity
                                      style={styles.moveIconBtn}
                                      onPress={() => setMovingTask(t)}
                                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                    >
                                      <ArrowRightLeft size={14} color="#64748B" />
                                    </TouchableOpacity>
                                  )}
                                </View>

                                <Text
                                  style={[styles.taskCardTitle, done && styles.taskTitleDone]}
                                  numberOfLines={2}
                                >
                                  {t.title}
                                </Text>

                                <GateBadge t={t} gate={gateOf(t)} style={{ marginTop: 7 }} />

                                {ms && (
                                  <View style={styles.taskMilestoneBadge}>
                                    <Flag size={10} color="#475569" />
                                    <Text style={styles.taskMilestoneText} numberOfLines={1}>
                                      M{ms.sequence} · {ms.title}
                                    </Text>
                                  </View>
                                )}

                                {(t.due_date || t.start_date || t.end_date || t.checklist.length > 0 || t.assigned_to) && (
                                  <View style={styles.taskCardFooter}>
                                    {t.due_date ? (
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <CalendarDays size={11} color={due.color} />
                                        <Text style={[styles.taskMetaText, { color: due.color }]}>
                                          {due.label}
                                        </Text>
                                      </View>
                                    ) : null}
                                    <DateRangePill t={t} />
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
                                    {t.assigned_to && (() => {
                                      const aName =
                                        assigneeLabels[t.assigned_to] ||
                                        t.assigned_to_name ||
                                        t.assigned_to;
                                      return (
                                        <View style={styles.assigneeChip}>
                                          <View style={styles.assigneeAvatar}>
                                            <Text style={styles.assigneeAvatarText}>
                                              {initialsOf(aName)}
                                            </Text>
                                          </View>
                                          <Text style={styles.assigneeChipText} numberOfLines={1}>
                                            {aName}
                                          </Text>
                                        </View>
                                      );
                                    })()}
                                  </View>
                                )}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}

                      {canEdit && (
                        <TouchableOpacity
                          style={styles.kanbanAddBtn}
                          onPress={() => setTaskForm({ open: true, status })}
                          activeOpacity={0.75}
                        >
                          <Plus size={14} color="#64748B" />
                          <Text style={styles.kanbanAddText}>Add</Text>
                        </TouchableOpacity>
                      )}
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
        taskCount={
          milestoneForm?.milestone
            ? taskCountsByMilestone[milestoneForm.milestone.name] ??
              milestoneForm.milestone.total_tasks ??
              0
            : 0
        }
        onClose={() => setMilestoneForm(null)}
        onSubmit={handleSubmitMilestone}
      />

      <TaskFormModal
        open={!!taskForm?.open && canEdit}
        milestones={milestones}
        assignable={assignableMembers}
        allTasks={tasks}
        defaultMilestone={filter}
        defaultStatus={taskForm?.status}
        onClose={() => setTaskForm(null)}
        onSubmit={handleCreateTask}
      />

      {detailTask && (
        <TaskDetailModal
          key={detailTask.name}
          task={detailTask}
          milestone={detailTask.milestone ? milestonesByName[detailTask.milestone] : undefined}
          assignees={assigneeOptions}
          allTasks={tasks}
          milestones={milestones}
          gate={gateOf(detailTask)}
          onOpenTask={(name) => setOpenTaskId(name)}
          readOnly={isReadOnly}
          onClose={() => setOpenTaskId(null)}
          actions={{
            onUpdate: (patch) => handleUpdateTask(detailTask, patch),
            onAssign: (student) => handleAssignTask(detailTask, student),
            onAddItem: (text) => handleAddChecklistItem(detailTask, text),
            onUpdateItem: (row, patch) => handleUpdateChecklistItem(detailTask, row, patch),
            onDeleteItem: (row) => handleDeleteChecklistItem(detailTask, row),
            onDelete: () => handleDeleteTask(detailTask),
          }}
        />
      )}

      {/* Launch 6-Lever Roadmap Modal (from top "Generate Roadmap" button when custom milestones already exist) */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => !applyBusy && setPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => !applyBusy && setPickerOpen(false)}
          />
          <View style={styles.pickerModalCard}>
            <View style={styles.pickerModalHeader}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.pickerModalTitle}>
                  Launch Your 6-Lever Execution Roadmap
                </Text>
                <Text style={styles.pickerModalSub}>
                  Adds the 6 business-lever milestones (linked to your canvas) and their starter
                  tasks to {activeVenture?.venture_name || activeVenture?.name || 'your venture'},
                  next to your own milestones. This can be done once.
                </Text>
              </View>
              <TouchableOpacity onPress={() => !applyBusy && setPickerOpen(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <View style={styles.leverListWrap}>
                {BUSINESS_LEVERS.map((lever, i) => (
                  <View key={lever} style={styles.leverPill}>
                    <View style={styles.leverNumCircle}>
                      <Text style={styles.leverNumText}>{i + 1}</Text>
                    </View>
                    <Text style={styles.leverPillText}>{lever}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
            <View style={styles.pickerFooterRow}>
              <TouchableOpacity
                style={styles.pickerCancelBtn}
                onPress={() => setPickerOpen(false)}
                disabled={applyBusy}
              >
                <Text style={styles.pickerCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.startExecPrimaryBtn, { flex: 1 }, applyBusy && { opacity: 0.7 }]}
                onPress={startExecution}
                disabled={applyBusy}
                activeOpacity={0.85}
              >
                {applyBusy ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.startExecPrimaryText}>Initializing roadmap…</Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.startExecPrimaryText}>Start Execution Process</Text>
                    <ArrowRight size={15} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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

      {/* Assignee Filter Modal */}
      <Modal
        visible={assigneePickerOpen}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setAssigneePickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setAssigneePickerOpen(false)}
          />
          <View style={styles.assigneeModalCard}>
            <View style={styles.assigneeModalHeader}>
              <Text style={styles.assigneeModalTitle}>Filter by Assignee</Text>
              <TouchableOpacity onPress={() => setAssigneePickerOpen(false)}>
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 320 }}>
              {[
                { value: '', label: 'All assignees' },
                { value: '__me__', label: 'Assigned to me' },
                { value: '__unassigned__', label: 'Unassigned' },
                ...assigneeOptions.map((o) => ({
                  value: o.student,
                  label: o.assignable ? o.label : `${o.label} (no longer an editor)`,
                })),
              ].map((opt) => {
                const selected = assigneeFilter === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value || '__all__'}
                    style={[styles.assigneeModalRow, selected && styles.assigneeModalRowActive]}
                    onPress={() => {
                      setAssigneeFilter(opt.value);
                      setAssigneePickerOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.assigneeModalRowText,
                        selected && { color: '#0F0FBD', fontWeight: '700' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {selected && <Check size={16} color="#0F0FBD" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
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
  onboardSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E0E7FF',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  onboardCard: {
    backgroundColor: '#EEF2FF',
    padding: 16,
    gap: 12,
  },
  onboardBody: {
    borderTopWidth: 1,
    borderTopColor: '#E0E7FF',
    padding: 16,
    backgroundColor: '#FFFFFF',
  },
  sectorChipBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginTop: 8,
  },
  sectorChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4338CA',
    maxWidth: 220,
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
    flexWrap: 'wrap',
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
  assigneeFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  assigneeFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    maxWidth: 240,
  },
  assigneeFilterBtnActive: {
    borderColor: '#0F0FBD',
    backgroundColor: '#EEF2FF',
  },
  assigneeFilterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    flexShrink: 1,
  },
  assigneeFilterTextActive: {
    color: '#0F0FBD',
    fontWeight: '700',
  },
  assigneeClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  assigneeClearText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  assigneeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 99,
    paddingLeft: 3,
    paddingRight: 7,
    paddingVertical: 2,
    maxWidth: 140,
  },
  assigneeAvatar: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assigneeAvatarText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  assigneeChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#1E40AF',
    flexShrink: 1,
  },
  assigneeModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 10,
  },
  assigneeModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  assigneeModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  assigneeModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  assigneeModalRowActive: {
    backgroundColor: '#EEF2FF',
  },
  assigneeModalRowText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
  },
  onboardEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#0F0FBD',
    marginBottom: 2,
  },
  leverListWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  leverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E7FF',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  leverNumCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leverNumText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  leverPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  leverHintRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 12,
  },
  leverHintText: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  onboardActionsCol: {
    marginTop: 14,
    gap: 8,
  },
  startExecPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F0FBD',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  startExecPrimaryText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  msBlocksRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 8,
  },
  msBlocksWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  msBlockPill: {
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#EDE9FE',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  msBlockPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6D28D9',
  },
  msBlockMorePill: {
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  msBlockMoreText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  pickerFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  pickerCancelBtn: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  pickerCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
});
