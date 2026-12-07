import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRightLeft,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronDown,
  Flag,
  Hourglass,
  Lock,
  Minus,
  Pencil,
  Plus,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react-native';
import {
  MILESTONE_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type DependencyInput,
  type MilestoneStatus,
  type NewTaskPayload,
  type TaskPatch,
  type TaskPriority,
  type TaskStatus,
  type VentureMilestone,
  type VentureTask,
  type VentureTaskChecklist,
} from '@/api/execution.services';
import type { AssignableMember } from '@/api/team.services';
import {
  BMC_BACKEND_BLOCKS,
  bmcBlockIdByName,
} from '@/components/venturelab/shared/bmcConstants';
import type { AssigneeOption } from '@/components/venturelab/shared/ventureProgress';
import { useToast } from '@/context/ToastContext';
import {
  dueInfo,
  errMsg,
  fmtDay,
  isBadRange,
  MILESTONE_STATUS_META,
  parseDay,
  PRIORITY_TONE,
  RANGE_ERROR,
  STATUS_TONE,
  toIsoYmd,
  type TaskGate,
} from './executionHelpers';
import { PrerequisitesField } from './PrerequisitesField';

/**
 * In-modal date picker using native Android dialog on Android and an inline
 * spinner sheet inside the active Modal on iOS (prevents UIKit double-Modal drop).
 */
const InModalDatePicker = ({
  visible,
  title = 'Select Date',
  value,
  minimumDate,
  maximumDate,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title?: string;
  value: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  onConfirm: (date: Date) => void;
  onCancel: () => void;
}) => {
  const [draft, setDraft] = useState<Date>(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  if (!visible) return null;

  if (Platform.OS === 'android') {
    return (
      <DateTimePicker
        value={value}
        mode="date"
        display="default"
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        onChange={(event, selected) => {
          if (event.type === 'set' && selected) {
            onConfirm(selected);
          } else {
            onCancel();
          }
        }}
      />
    );
  }

  return (
    <View style={styles.innerModalOverlay}>
      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onCancel} />
      <View style={styles.iosDateCard}>
        <View style={styles.iosDateHeader}>
          <TouchableOpacity onPress={onCancel} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.iosDateCancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.iosDateTitle}>{title}</Text>
          <TouchableOpacity
            onPress={() => onConfirm(draft)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.iosDateDoneText}>Done</Text>
          </TouchableOpacity>
        </View>
        <DateTimePicker
          value={draft}
          mode="date"
          display="spinner"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          themeVariant="light"
          textColor="#0F172A"
          onChange={(_event, selected) => {
            if (selected) setDraft(selected);
          }}
          style={{ width: '100%', height: 210 }}
        />
      </View>
    </View>
  );
};

/* ========================================================================== */
/* 1. Milestone Form Modal (Create / Edit)                                    */
/* ========================================================================== */

export interface MilestoneFormValues {
  title: string;
  target_date: string;
  status?: MilestoneStatus;
  completion_percent?: number;
  /** Backend block names. */
  linked_bmc_blocks?: string[];
}

export const MilestoneFormModal = ({
  open,
  milestone,
  nextSequence,
  taskCount = 0,
  onClose,
  onSubmit,
}: {
  open: boolean;
  milestone?: VentureMilestone;
  nextSequence: number;
  taskCount?: number;
  onClose: () => void;
  onSubmit: (v: MilestoneFormValues) => Promise<void>;
}) => {
  const editing = !!milestone;
  const [title, setTitle] = useState(milestone?.title ?? '');
  const [date, setDate] = useState(milestone?.target_date?.slice(0, 10) ?? '');
  const [status, setStatus] = useState<MilestoneStatus>(milestone?.status ?? 'Pending');
  const [pct, setPct] = useState(Math.round(milestone?.completion_percent ?? 0));
  const [blocks, setBlocks] = useState<string[]>(milestone?.linked_bmc_blocks ?? []);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(milestone?.title ?? '');
      setDate(milestone?.target_date?.slice(0, 10) ?? '');
      setStatus(milestone?.status ?? 'Pending');
      setPct(Math.round(milestone?.completion_percent ?? 0));
      setBlocks(milestone?.linked_bmc_blocks ?? []);
      setError(null);
      setBusy(false);
    }
  }, [open, milestone]);

  const selectedBlockIds = new Set<string>(
    blocks.map((b) => bmcBlockIdByName(b) ?? b)
  );
  const toggleBlock = (name: string, id: string) => {
    setBlocks(
      selectedBlockIds.has(id)
        ? blocks.filter((b) => bmcBlockIdByName(b) !== id)
        : [...blocks, name]
    );
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setError('Give the milestone a title.');
      return;
    }
    if (!date) {
      setError('Pick a target date.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(
        editing
          ? {
              title: title.trim(),
              target_date: date,
              status,
              ...(taskCount > 0 ? {} : { completion_percent: status === 'Completed' ? 100 : pct }),
              linked_bmc_blocks: blocks,
            }
          : { title: title.trim(), target_date: date, linked_bmc_blocks: blocks }
      );
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const displayPct = status === 'Completed' ? 100 : pct;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => !busy && onClose()}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.overlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => !busy && onClose()}
          />
          <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.title}>
                {editing ? 'Edit milestone' : 'Add a custom milestone'}
              </Text>
              <Text style={styles.subtitle}>
                {editing
                  ? `Milestone ${milestone?.sequence}`
                  : `It will be added as milestone ${nextSequence} on your roadmap.`}
              </Text>
            </View>
            <TouchableOpacity onPress={() => !busy && onClose()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              maxLength={140}
              placeholder="e.g. Pilot with 10 paying users"
              placeholderTextColor="#94A3B8"
              autoFocus={!editing}
            />

            <Text style={styles.label}>Target date</Text>
            <TouchableOpacity
              style={styles.dateBtn}
              onPress={() => setDatePickerOpen(true)}
              activeOpacity={0.75}
            >
              <CalendarDays size={16} color="#64748B" />
              <Text style={[styles.dateBtnText, !date && { color: '#94A3B8' }]}>
                {date ? fmtDay(date) : 'Select target date'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.label}>Linked BMC Blocks</Text>
            <Text style={styles.blockPickerHint}>
              A block counts as completed only when every milestone linked to it is completed.
            </Text>
            <View style={styles.blockPickerWrap}>
              {BMC_BACKEND_BLOCKS.map(({ id, name }) => {
                const checked = selectedBlockIds.has(id);
                return (
                  <TouchableOpacity
                    key={id}
                    style={[
                      styles.blockChip,
                      checked ? styles.blockChipActive : styles.blockChipIdle,
                    ]}
                    onPress={() => toggleBlock(name, id)}
                    activeOpacity={0.75}
                  >
                    {checked && <Check size={12} color="#FFFFFF" />}
                    <Text
                      style={[
                        styles.blockChipText,
                        checked && styles.blockChipTextActive,
                      ]}
                    >
                      {name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {editing && (
              <>
                <Text style={styles.label}>Status</Text>
                <View style={styles.chipGrid}>
                  {MILESTONE_STATUSES.map((s) => {
                    const active = status === s;
                    const meta = MILESTONE_STATUS_META[s];
                    return (
                      <TouchableOpacity
                        key={s}
                        style={[
                          styles.statusChoiceChip,
                          active && {
                            backgroundColor: meta.badgeBg,
                            borderColor: meta.badgeText,
                          },
                        ]}
                        onPress={() => {
                          setStatus(s);
                          if (s === 'Completed') setPct(100);
                          if (s === 'Pending') setPct(0);
                        }}
                      >
                        <Text
                          style={[
                            styles.statusChoiceText,
                            active && { color: meta.badgeText, fontWeight: '800' },
                          ]}
                        >
                          {s}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {taskCount > 0 ? (
                  <View style={styles.pctFromTasksBox}>
                    <Text style={styles.pctFromTasksText}>
                      Progress{' '}
                      <Text style={{ fontWeight: '800', color: '#0F172A' }}>
                        {Math.round(milestone!.completion_percent)}%
                      </Text>{' '}
                      is worked out from its {taskCount} task{taskCount === 1 ? '' : 's'}.
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.progressHeaderRow}>
                      <Text style={styles.label}>Progress</Text>
                      <Text style={styles.progressPctLabel}>{displayPct}%</Text>
                    </View>
                    <View style={styles.progressStepperRow}>
                      <TouchableOpacity
                        style={[
                          styles.stepBtn,
                          (status === 'Completed' || displayPct <= 0) && { opacity: 0.4 },
                        ]}
                        disabled={status === 'Completed' || displayPct <= 0}
                        onPress={() => setPct((v) => Math.max(0, v - 5))}
                      >
                        <Minus size={16} color="#0F172A" />
                      </TouchableOpacity>
                      <View style={styles.progressBarTrack}>
                        <View style={[styles.progressBarFill, { width: `${displayPct}%` }]} />
                      </View>
                      <TouchableOpacity
                        style={[
                          styles.stepBtn,
                          (status === 'Completed' || displayPct >= 100) && { opacity: 0.4 },
                        ]}
                        disabled={status === 'Completed' || displayPct >= 100}
                        onPress={() => setPct((v) => Math.min(100, v + 5))}
                      >
                        <Plus size={16} color="#0F172A" />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.presetPctRow}>
                      {[0, 25, 50, 75, 100].map((v) => (
                        <TouchableOpacity
                          key={v}
                          disabled={status === 'Completed'}
                          style={[
                            styles.presetPctChip,
                            displayPct === v && styles.presetPctChipActive,
                            status === 'Completed' && { opacity: 0.5 },
                          ]}
                          onPress={() => setPct(v)}
                        >
                          <Text
                            style={[
                              styles.presetPctText,
                              displayPct === v && styles.presetPctTextActive,
                            ]}
                          >
                            {v}%
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}
              </>
            )}

            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.outlineBtn} onPress={onClose} disabled={busy}>
              <Text style={styles.outlineBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, busy && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={busy}
            >
              {busy && <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />}
              <Text style={styles.primaryBtnText}>
                {editing ? 'Save changes' : 'Add milestone'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <InModalDatePicker
          visible={datePickerOpen}
          value={parseDay(date) ?? new Date()}
          onConfirm={(selected) => {
            setDate(toIsoYmd(selected));
            setDatePickerOpen(false);
          }}
          onCancel={() => setDatePickerOpen(false)}
        />
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/* ========================================================================== */
/* 2. Task Form Modal (Create New Task)                                       */
/* ========================================================================== */

export type TaskFormValues = Omit<NewTaskPayload, 'venture'>;

export const TaskFormModal = ({
  open,
  milestones,
  assignable = [],
  allTasks = [],
  defaultMilestone,
  defaultStatus,
  onClose,
  onSubmit,
}: {
  open: boolean;
  milestones: VentureMilestone[];
  assignable?: AssignableMember[];
  allTasks?: VentureTask[];
  defaultMilestone?: string | null;
  defaultStatus?: TaskStatus;
  onClose: () => void;
  onSubmit: (v: TaskFormValues) => Promise<void>;
}) => {
  const [title, setTitle] = useState('');
  const [milestone, setMilestone] = useState(
    defaultMilestone ??
      milestones.find((m) => m.status === 'In Progress')?.name ??
      milestones[0]?.name ??
      ''
  );
  const [status, setStatus] = useState<TaskStatus>(defaultStatus ?? 'To Do');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [assignee, setAssignee] = useState<string>('');
  const [assigneeDropdownOpen, setAssigneeDropdownOpen] = useState(false);
  const [due, setDue] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const badRange = isBadRange(startDate, endDate);
  const [description, setDescription] = useState('');
  const [items, setItems] = useState<string[]>([]);
  const [deps, setDeps] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [milestoneDropdownOpen, setMilestoneDropdownOpen] = useState(false);
  const [activePicker, setActivePicker] = useState<'due' | 'start' | 'end' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle('');
      setMilestone(
        defaultMilestone ??
          milestones.find((m) => m.status === 'In Progress')?.name ??
          milestones[0]?.name ??
          ''
      );
      setStatus(defaultStatus ?? 'To Do');
      setPriority('Medium');
      setAssignee('');
      setAssigneeDropdownOpen(false);
      setDue('');
      setStartDate('');
      setEndDate('');
      setActivePicker(null);
      setDescription('');
      setItems([]);
      setDeps([]);
      setDraft('');
      setMilestoneDropdownOpen(false);
      setError(null);
      setBusy(false);
    }
  }, [open, defaultMilestone, defaultStatus, milestones]);

  const addItem = () => {
    const clean = draft.trim();
    if (!clean) return;
    setItems((xs) => [...xs, clean]);
    setDraft('');
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      setError('Give the task a title.');
      return;
    }
    if (!milestone) {
      setError('Pick the milestone this task belongs to.');
      return;
    }
    if (badRange) {
      setError(RANGE_ERROR);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const pending = draft.trim() ? [...items, draft.trim()] : items;
      await onSubmit({
        title: title.trim(),
        milestone,
        status,
        priority,
        assigned_to: assignee || null,
        due_date: due || null,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        description: description.trim() || null,
        checklist: pending.length
          ? pending.map((checklist_item) => ({ checklist_item, is_completed: 0 }))
          : undefined,
        dependencies: deps.length
          ? deps.map((depends_on_task) => ({
              depends_on_task,
              dependency_type: 'Finish to Start' as const,
            }))
          : undefined,
      });
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  const selectedMs = milestones.find((m) => m.name === milestone);
  const selectedAssignee = assignable.find((m) => m.student === assignee);

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => !busy && onClose()}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.overlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => !busy && onClose()}
          />
          <View style={[styles.card, { maxHeight: '90%' }]}>
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.title}>New task</Text>
              <Text style={styles.subtitle}>
                Small, specific tasks are easier to finish. You can add subtasks too.
              </Text>
            </View>
            <TouchableOpacity onPress={() => !busy && onClose()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Task title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              maxLength={140}
              placeholder="e.g. Interview 5 students about late-night rides"
              placeholderTextColor="#94A3B8"
              autoFocus
            />

            <Text style={styles.label}>Milestone</Text>
            <TouchableOpacity
              style={styles.selectBtn}
              onPress={() => setMilestoneDropdownOpen((v) => !v)}
              activeOpacity={0.75}
            >
              <Text style={styles.selectBtnText} numberOfLines={1}>
                {selectedMs ? `M${selectedMs.sequence} · ${selectedMs.title}` : 'Select milestone'}
              </Text>
              <ChevronDown size={16} color="#64748B" />
            </TouchableOpacity>

            {milestoneDropdownOpen && (
              <View style={styles.inlineDropdown}>
                <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                  {milestones.map((m) => (
                    <TouchableOpacity
                      key={m.name}
                      style={[
                        styles.inlineDropdownItem,
                        m.name === milestone && styles.inlineDropdownItemActive,
                      ]}
                      onPress={() => {
                        setMilestone(m.name);
                        setMilestoneDropdownOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.inlineDropdownText,
                          m.name === milestone && { color: '#0F0FBD', fontWeight: '700' },
                        ]}
                      >
                        M{m.sequence} · {m.title}
                      </Text>
                      {m.name === milestone && <Check size={14} color="#0F0FBD" />}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={styles.label}>Status</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {TASK_STATUSES.map((s) => {
                  const active = status === s;
                  return (
                    <TouchableOpacity
                      key={s}
                      style={[
                        styles.statusChoiceChip,
                        active && { backgroundColor: '#EEF2FF', borderColor: '#0F0FBD' },
                      ]}
                      onPress={() => setStatus(s)}
                    >
                      <View style={[styles.statusDotSmall, { backgroundColor: STATUS_TONE[s].dot }]} />
                      <Text
                        style={[
                          styles.statusChoiceText,
                          active && { color: '#0F0FBD', fontWeight: '800' },
                        ]}
                      >
                        {s}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={styles.label}>Assign to (optional)</Text>
            <TouchableOpacity
              style={styles.selectBtn}
              onPress={() => {
                setAssigneeDropdownOpen((v) => !v);
                setMilestoneDropdownOpen(false);
              }}
              activeOpacity={0.75}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <User size={15} color="#64748B" />
                <Text
                  style={[styles.selectBtnText, !selectedAssignee && { color: '#64748B' }]}
                  numberOfLines={1}
                >
                  {selectedAssignee
                    ? `${selectedAssignee.student_name}${selectedAssignee.permission_level === 'Owner' ? ' (Owner)' : ''}`
                    : 'Unassigned'}
                </Text>
              </View>
              <ChevronDown size={16} color="#64748B" />
            </TouchableOpacity>
            {assignable.length > 0 && (
              <Text style={styles.assigneeHint}>
                Only the owner and editors can be assigned tasks.
              </Text>
            )}

            {assigneeDropdownOpen && (
              <View style={styles.inlineDropdown}>
                <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                  <TouchableOpacity
                    style={[styles.inlineDropdownItem, !assignee && styles.inlineDropdownItemActive]}
                    onPress={() => {
                      setAssignee('');
                      setAssigneeDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.inlineDropdownText,
                        !assignee && { color: '#0F0FBD', fontWeight: '700' },
                      ]}
                    >
                      Unassigned
                    </Text>
                    {!assignee && <Check size={14} color="#0F0FBD" />}
                  </TouchableOpacity>
                  {assignable.map((m) => (
                    <TouchableOpacity
                      key={m.student}
                      style={[
                        styles.inlineDropdownItem,
                        m.student === assignee && styles.inlineDropdownItemActive,
                      ]}
                      onPress={() => {
                        setAssignee(m.student);
                        setAssigneeDropdownOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.inlineDropdownText,
                          m.student === assignee && { color: '#0F0FBD', fontWeight: '700' },
                        ]}
                      >
                        {m.student_name}
                        {m.permission_level ? ` · ${m.permission_level}` : ''}
                      </Text>
                      {m.student === assignee && <Check size={14} color="#0F0FBD" />}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={styles.label}>Due date (optional)</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TouchableOpacity
                style={[styles.dateBtn, { flex: 1 }]}
                onPress={() => setActivePicker('due')}
                activeOpacity={0.75}
              >
                <CalendarDays size={16} color="#64748B" />
                <Text style={[styles.dateBtnText, !due && { color: '#94A3B8' }]}>
                  {due ? fmtDay(due) : 'Pick due date'}
                </Text>
              </TouchableOpacity>
              {due ? (
                <TouchableOpacity style={styles.clearIconBtn} onPress={() => setDue('')}>
                  <X size={16} color="#64748B" />
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.dateRangeGrid}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.label}>Start date (optional)</Text>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <TouchableOpacity
                    style={[styles.dateBtn, { flex: 1, paddingHorizontal: 10 }]}
                    onPress={() => setActivePicker('start')}
                    activeOpacity={0.75}
                  >
                    <CalendarDays size={15} color="#64748B" />
                    <Text
                      style={[styles.dateBtnText, !startDate && { color: '#94A3B8' }]}
                      numberOfLines={1}
                    >
                      {startDate ? fmtDay(startDate) : 'Start date'}
                    </Text>
                  </TouchableOpacity>
                  {startDate ? (
                    <TouchableOpacity style={styles.clearIconBtn} onPress={() => setStartDate('')}>
                      <X size={15} color="#64748B" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.label}>End date (optional)</Text>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <TouchableOpacity
                    style={[
                      styles.dateBtn,
                      { flex: 1, paddingHorizontal: 10 },
                      badRange && { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
                    ]}
                    onPress={() => setActivePicker('end')}
                    activeOpacity={0.75}
                  >
                    <CalendarDays size={15} color={badRange ? '#DC2626' : '#64748B'} />
                    <Text
                      style={[styles.dateBtnText, !endDate && { color: '#94A3B8' }]}
                      numberOfLines={1}
                    >
                      {endDate ? fmtDay(endDate) : 'End date'}
                    </Text>
                  </TouchableOpacity>
                  {endDate ? (
                    <TouchableOpacity style={styles.clearIconBtn} onPress={() => setEndDate('')}>
                      <X size={15} color="#64748B" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </View>
            {badRange && <Text style={styles.rangeErrorText}>{RANGE_ERROR}</Text>}

            <Text style={styles.label}>Priority</Text>
            <View style={styles.priorityGrid}>
              {TASK_PRIORITIES.map((p) => {
                const active = priority === p;
                const tone = PRIORITY_TONE[p];
                return (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.priorityChip,
                      active
                        ? { backgroundColor: tone.bg, borderColor: tone.text, borderWidth: 1.5 }
                        : { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
                    ]}
                    onPress={() => setPriority(p)}
                  >
                    <Text
                      style={[
                        styles.priorityChipText,
                        { color: active ? tone.text : '#64748B' },
                      ]}
                    >
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {allTasks.length > 0 && (
              <PrerequisitesField
                compact
                deps={deps.map((depends_on_task) => ({ depends_on_task }))}
                allTasks={allTasks}
                milestones={milestones}
                onAdd={(t) => setDeps((xs) => [...xs, t])}
                onRemove={(t) => setDeps((xs) => xs.filter((x) => x !== t))}
                busy={busy}
              />
            )}

            <Text style={styles.label}>Description (optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              maxLength={2000}
              multiline
              textAlignVertical="top"
              placeholder="What does done look like?"
              placeholderTextColor="#94A3B8"
            />

            <Text style={styles.label}>Subtasks (optional)</Text>
            {items.map((it, i) => (
              <View key={`${it}-${i}`} style={styles.draftSubtaskRow}>
                <Square size={14} color="#CBD5E1" />
                <Text style={styles.draftSubtaskText}>{it}</Text>
                <TouchableOpacity
                  onPress={() => setItems((xs) => xs.filter((_, k) => k !== i))}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <X size={15} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <TextInput
                style={[styles.input, { flex: 1, marginTop: 0 }]}
                value={draft}
                onChangeText={setDraft}
                maxLength={200}
                placeholder="Add a subtask..."
                placeholderTextColor="#94A3B8"
                onSubmitEditing={addItem}
                returnKeyType="done"
              />
              <TouchableOpacity
                style={[styles.addSubtaskBtn, !draft.trim() && { opacity: 0.45 }]}
                onPress={addItem}
                disabled={!draft.trim()}
              >
                <Text style={styles.addSubtaskBtnText}>Add</Text>
              </TouchableOpacity>
            </View>

            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.outlineBtn} onPress={onClose} disabled={busy}>
              <Text style={styles.outlineBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, (busy || badRange) && { opacity: 0.65 }]}
              onPress={handleCreate}
              disabled={busy || badRange}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
              ) : (
                <Plus size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
              )}
              <Text style={styles.primaryBtnText}>{busy ? 'Creating…' : 'Create task'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <InModalDatePicker
          visible={activePicker !== null}
          title={
            activePicker === 'start'
              ? 'Select Start Date'
              : activePicker === 'end'
              ? 'Select End Date'
              : 'Select Due Date'
          }
          value={
            (activePicker === 'start'
              ? parseDay(startDate)
              : activePicker === 'end'
              ? parseDay(endDate)
              : parseDay(due)) ?? new Date()
          }
          minimumDate={activePicker === 'end' ? parseDay(startDate) ?? undefined : undefined}
          maximumDate={activePicker === 'start' ? parseDay(endDate) ?? undefined : undefined}
          onConfirm={(selected) => {
            const iso = toIsoYmd(selected);
            if (activePicker === 'start') setStartDate(iso);
            else if (activePicker === 'end') setEndDate(iso);
            else setDue(iso);
            setActivePicker(null);
          }}
          onCancel={() => setActivePicker(null)}
        />
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/* ========================================================================== */
/* 3. Task Detail Modal / Sheet matching Web TaskDetailModal.tsx              */
/* ========================================================================== */

export interface TaskDetailActions {
  onUpdate: (patch: TaskPatch) => Promise<void>;
  onAssign?: (student: string | null) => Promise<void>;
  onAddItem: (text: string) => Promise<void>;
  onUpdateItem: (
    row: VentureTaskChecklist,
    patch: { checklist_item?: string; is_completed?: 0 | 1 }
  ) => Promise<void>;
  onDeleteItem: (row: VentureTaskChecklist) => Promise<void>;
  onDelete: () => Promise<void>;
}

const ChecklistRow = ({
  row,
  readOnly = false,
  onUpdate,
  onDelete,
}: {
  row: VentureTaskChecklist;
  readOnly?: boolean;
  onUpdate: TaskDetailActions['onUpdateItem'];
  onDelete: TaskDetailActions['onDeleteItem'];
}) => {
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(row.checklist_item);
  const done = !!row.is_completed;

  useEffect(() => {
    setText(row.checklist_item);
  }, [row.checklist_item]);

  const save = () => {
    if (readOnly) {
      setEditing(false);
      return;
    }
    const clean = text.trim();
    setEditing(false);
    if (!clean || clean === row.checklist_item) {
      setText(row.checklist_item);
      return;
    }
    onUpdate(row, { checklist_item: clean }).catch((e) => {
      setText(row.checklist_item);
      showToast(`Couldn’t rename the subtask: ${errMsg(e)}`, 'error');
    });
  };

  return (
    <View style={styles.checklistRow}>
      <TouchableOpacity
        disabled={readOnly}
        onPress={() =>
          !readOnly &&
          onUpdate(row, { is_completed: done ? 0 : 1 }).catch((e) =>
            showToast(`Couldn’t update the subtask: ${errMsg(e)}`, 'error')
          )
        }
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      >
        {done ? (
          <CheckSquare size={18} color="#059669" />
        ) : (
          <Square size={18} color="#94A3B8" />
        )}
      </TouchableOpacity>

      {editing && !readOnly ? (
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TextInput
            style={[styles.input, { flex: 1, marginTop: 0, paddingVertical: 6 }]}
            value={text}
            onChangeText={setText}
            maxLength={200}
            autoFocus
            onSubmitEditing={save}
            returnKeyType="done"
          />
          <TouchableOpacity style={styles.smallIconBtn} onPress={save}>
            <Check size={15} color="#0F0FBD" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.smallIconBtn}
            onPress={() => {
              setText(row.checklist_item);
              setEditing(false);
            }}
          >
            <X size={15} color="#64748B" />
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <TouchableOpacity
            style={{ flex: 1 }}
            disabled={readOnly}
            onPress={() => !readOnly && setEditing(true)}
            activeOpacity={readOnly ? 1 : 0.7}
          >
            <Text style={[styles.checklistText, done && styles.checklistTextDone]}>
              {row.checklist_item}
            </Text>
          </TouchableOpacity>
          {!readOnly && (
            <>
              <TouchableOpacity
                style={styles.smallIconBtn}
                onPress={() => setEditing(true)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Pencil size={13} color="#94A3B8" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.smallIconBtn}
                onPress={() =>
                  onDelete(row).catch((e) =>
                    showToast(`Couldn’t delete the subtask: ${errMsg(e)}`, 'error')
                  )
                }
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Trash2 size={13} color="#EF4444" />
              </TouchableOpacity>
            </>
          )}
        </>
      )}
    </View>
  );
};

export const TaskDetailModal = ({
  task,
  milestone,
  assignees = [],
  allTasks = [],
  milestones = [],
  gate,
  onOpenTask,
  readOnly = false,
  onClose,
  actions,
}: {
  task: VentureTask;
  milestone?: VentureMilestone;
  assignees?: AssigneeOption[];
  allTasks?: VentureTask[];
  milestones?: VentureMilestone[];
  gate?: TaskGate;
  onOpenTask?: (name: string) => void;
  readOnly?: boolean;
  onClose: () => void;
  actions: TaskDetailActions;
}) => {
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState(task.title);
  const [desc, setDesc] = useState(task.description ?? '');
  const [descSaving, setDescSaving] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activePicker, setActivePicker] = useState<'due' | 'start' | 'end' | null>(null);
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [assigneeBusy, setAssigneeBusy] = useState(false);
  const [depsBusy, setDepsBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setTitle(task.title);
    setDesc(task.description ?? '');
    setAssigneeOpen(false);
    setAssigneeBusy(false);
    setDepsBusy(false);
    setActionError(null);
  }, [task.name, task.title, task.description]);

  const done = task.checklist.filter((c) => c.is_completed).length;
  const total = task.checklist.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const due = dueInfo(task.due_date, task.status === 'Done');
  const descDirty = desc.trim() !== (task.description ?? '').trim();
  const currentAssigneeLabel = task.assigned_to
    ? assignees.find((a) => a.student === task.assigned_to)?.label ??
      task.assigned_to_name ??
      task.assigned_to
    : 'Unassigned';

  const handleAssign = async (student: string | null) => {
    if (readOnly || assigneeBusy) return;
    setAssigneeOpen(false);
    if ((task.assigned_to ?? null) === student) return;
    setAssigneeBusy(true);
    setActionError(null);
    try {
      if (actions.onAssign) {
        await actions.onAssign(student);
      } else {
        await actions.onUpdate({ assigned_to: student });
      }
    } catch (e) {
      const msg = `Couldn’t reassign the task: ${errMsg(e)}`;
      setActionError(msg);
      showToast(msg, 'error');
    } finally {
      setAssigneeBusy(false);
    }
  };

  const update = (patch: TaskPatch, what: string) => {
    setActionError(null);
    return actions.onUpdate(patch).catch((e) => {
      const msg = `Couldn’t update the ${what}: ${errMsg(e)}`;
      setActionError(msg);
      showToast(msg, 'error');
    });
  };

  /** Start / end save on change with end-before-start check matching Web TaskDetailModal.tsx */
  const setDate = (field: 'start_date' | 'end_date', value: string | null) => {
    const start = field === 'start_date' ? value : task.start_date;
    const end = field === 'end_date' ? value : task.end_date;
    if (isBadRange(start, end)) {
      setActionError(RANGE_ERROR);
      showToast(RANGE_ERROR, 'error');
      return;
    }
    setActionError(null);
    return actions.onUpdate({ [field]: value }).catch((e) => {
      const msg = errMsg(e);
      setActionError(msg);
      showToast(msg, 'error');
    });
  };

  const setStatus = (status: TaskStatus) => {
    setActionError(null);
    return actions.onUpdate({ status }).catch((e) => {
      const msg = errMsg(e);
      setActionError(msg);
      showToast(msg, 'error');
    });
  };

  const currentDeps = (): DependencyInput[] =>
    task.dependencies.map((d) => ({
      depends_on_task: d.depends_on_task,
      ...(d.dependency_type ? { dependency_type: d.dependency_type } : {}),
    }));

  const saveDeps = async (next: DependencyInput[]) => {
    if (readOnly || depsBusy) return;
    setDepsBusy(true);
    setActionError(null);
    try {
      await actions.onUpdate({ dependencies: next });
    } catch (e) {
      const msg = errMsg(e);
      setActionError(msg);
      showToast(msg, 'error');
    } finally {
      setDepsBusy(false);
    }
  };

  const saveTitle = () => {
    const clean = title.trim();
    if (!clean) {
      setTitle(task.title);
      return;
    }
    if (clean === task.title) return;
    actions.onUpdate({ title: clean }).catch((e) => {
      setTitle(task.title);
      showToast(`Couldn’t rename the task: ${errMsg(e)}`, 'error');
    });
  };

  const saveDesc = async () => {
    setDescSaving(true);
    try {
      await actions.onUpdate({ description: desc.trim() || null });
      showToast('Description saved', 'success');
    } catch (e) {
      showToast(`Couldn’t save the description: ${errMsg(e)}`, 'error');
    } finally {
      setDescSaving(false);
    }
  };

  const addItem = async () => {
    const clean = newItem.trim();
    if (!clean || adding) return;
    setAdding(true);
    try {
      await actions.onAddItem(clean);
      setNewItem('');
    } catch (err) {
      showToast(`Couldn’t add the subtask: ${errMsg(err)}`, 'error');
    } finally {
      setAdding(false);
    }
  };

  const removeTask = async () => {
    setDeleting(true);
    try {
      await actions.onDelete();
      showToast(`Deleted “${task.title}”`, 'success');
      setConfirmDelete(false);
      onClose();
    } catch (e) {
      showToast(`Couldn’t delete the task: ${errMsg(e)}`, 'error');
      setDeleting(false);
    }
  };

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (confirmDelete && !deleting) {
          setConfirmDelete(false);
          return;
        }
        onClose();
      }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.detailOverlay}>
          <View style={styles.detailSheet}>
          {/* Header */}
          <View style={styles.detailHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={[styles.statusDotSmall, { backgroundColor: STATUS_TONE[task.status].dot }]} />
              <Text style={styles.detailHeaderStatus}>{task.status}</Text>
              {task.is_custom ? (
                <View style={styles.customPill}>
                  <Text style={styles.customPillText}>Custom</Text>
                </View>
              ) : (
                <View style={styles.templatePill}>
                  <Text style={styles.templatePillText}>Template</Text>
                </View>
              )}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.smallIconBtn}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {actionError && (
            <View style={[styles.errorBox, { marginHorizontal: 18, marginTop: 10, marginBottom: 0, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }]}>
              <Text style={[styles.errorText, { flex: 1 }]}>{actionError}</Text>
              <TouchableOpacity
                onPress={() => setActionError(null)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <X size={14} color="#B91C1C" />
              </TouchableOpacity>
            </View>
          )}

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 18, paddingBottom: 28 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Title */}
            <TextInput
              style={styles.detailTitleInput}
              value={title}
              editable={!readOnly}
              onChangeText={(v) => setTitle(v.replace(/\n/g, ' '))}
              maxLength={140}
              multiline
              onBlur={saveTitle}
              onSubmitEditing={saveTitle}
              returnKeyType="done"
            />

            {milestone && (
              <View style={styles.detailMilestoneChip}>
                <Flag size={13} color="#64748B" />
                <Text style={styles.detailMilestoneText}>
                  M{milestone.sequence} · {milestone.title}
                </Text>
              </View>
            )}

            {/* Status */}
            <Text style={[styles.sectionLabel, { marginTop: 18 }]}>STATUS</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {TASK_STATUSES.map((s) => {
                  const active = task.status === s;
                  return (
                    <TouchableOpacity
                      key={s}
                      disabled={readOnly}
                      style={[
                        styles.statusChoiceChip,
                        active && { backgroundColor: '#EEF2FF', borderColor: '#0F0FBD' },
                        readOnly && !active && { opacity: 0.55 },
                      ]}
                      onPress={() => !readOnly && s !== task.status && setStatus(s)}
                    >
                      <View style={[styles.statusDotSmall, { backgroundColor: STATUS_TONE[s].dot }]} />
                      <Text
                        style={[
                          styles.statusChoiceText,
                          active && { color: '#0F0FBD', fontWeight: '800' },
                        ]}
                      >
                        {s}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
            {task.status !== 'Done' && gate && (gate.blockers.length > 0 || gate.openSubtasks > 0) && (
              <View style={styles.gateHintRow}>
                {gate.blockers.length > 0 ? (
                  <Lock size={12} color="#92400E" style={{ marginTop: 2 }} />
                ) : (
                  <Hourglass size={12} color="#92400E" style={{ marginTop: 2 }} />
                )}
                <Text style={styles.gateHintText}>
                  Can’t be Done yet:
                  {gate.blockers.length > 0
                    ? ` ${gate.blockers.length} prerequisite${gate.blockers.length === 1 ? '' : 's'} open`
                    : ''}
                  {gate.blockers.length > 0 && gate.openSubtasks > 0 ? ' ·' : ''}
                  {gate.openSubtasks > 0
                    ? ` ${gate.openSubtasks} subtask${gate.openSubtasks === 1 ? '' : 's'} left`
                    : ''}
                </Text>
              </View>
            )}

            {/* Assignee */}
            <Text style={[styles.sectionLabel, { marginTop: 16 }]}>ASSIGNEE</Text>
            {readOnly ? (
              <View style={[styles.dateBtn, { marginTop: 6 }]}>
                <User size={15} color="#64748B" />
                <Text style={[styles.dateBtnText, !task.assigned_to && { color: '#94A3B8' }]}>
                  {currentAssigneeLabel}
                </Text>
              </View>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.selectBtn, { marginTop: 6 }]}
                  disabled={assigneeBusy}
                  onPress={() => setAssigneeOpen((v) => !v)}
                  activeOpacity={0.75}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <User size={15} color="#64748B" />
                    <Text
                      style={[styles.selectBtnText, !task.assigned_to && { color: '#64748B' }]}
                      numberOfLines={1}
                    >
                      {assigneeBusy ? 'Updating…' : currentAssigneeLabel}
                    </Text>
                  </View>
                  <ChevronDown size={16} color="#64748B" />
                </TouchableOpacity>
                {assigneeOpen && (
                  <View style={styles.inlineDropdown}>
                    <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                      <TouchableOpacity
                        style={[
                          styles.inlineDropdownItem,
                          !task.assigned_to && styles.inlineDropdownItemActive,
                        ]}
                        onPress={() => handleAssign(null)}
                      >
                        <Text
                          style={[
                            styles.inlineDropdownText,
                            !task.assigned_to && { color: '#0F0FBD', fontWeight: '700' },
                          ]}
                        >
                          Unassigned
                        </Text>
                        {!task.assigned_to && <Check size={14} color="#0F0FBD" />}
                      </TouchableOpacity>
                      {assignees.map((opt) => {
                        const selected = task.assigned_to === opt.student;
                        return (
                          <TouchableOpacity
                            key={opt.student}
                            style={[
                              styles.inlineDropdownItem,
                              selected && styles.inlineDropdownItemActive,
                            ]}
                            onPress={() => handleAssign(opt.student)}
                          >
                            <Text
                              style={[
                                styles.inlineDropdownText,
                                selected && { color: '#0F0FBD', fontWeight: '700' },
                              ]}
                            >
                              {opt.label}
                              {!opt.assignable ? ' · no longer an editor' : ''}
                            </Text>
                            {selected && <Check size={14} color="#0F0FBD" />}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </>
            )}

            {/* Due date */}
            <Text style={[styles.sectionLabel, { marginTop: 16 }]}>DUE DATE</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 }}>
              <TouchableOpacity
                style={[styles.dateBtn, { flex: 1, marginTop: 0 }]}
                disabled={readOnly}
                onPress={() => !readOnly && setActivePicker('due')}
                activeOpacity={readOnly ? 1 : 0.75}
              >
                <CalendarDays size={16} color="#64748B" />
                <Text style={[styles.dateBtnText, !task.due_date && { color: '#94A3B8' }]}>
                  {task.due_date ? fmtDay(task.due_date) : 'No due date'}
                </Text>
              </TouchableOpacity>
              {!readOnly && task.due_date ? (
                <TouchableOpacity
                  style={styles.clearIconBtn}
                  onPress={() => update({ due_date: null }, 'due date')}
                >
                  <X size={16} color="#64748B" />
                </TouchableOpacity>
              ) : null}
            </View>
            {task.due_date ? (
              <Text style={[styles.dueSubtext, { color: due.color }]}>
                {due.overdue ? `Overdue · ${due.label}` : due.label}
              </Text>
            ) : null}

            {/* Start & End dates */}
            <View style={[styles.dateRangeGrid, { marginTop: 14 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.sectionLabel}>START DATE</Text>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 6 }}>
                  <TouchableOpacity
                    style={[styles.dateBtn, { flex: 1, marginTop: 0, paddingHorizontal: 10 }]}
                    disabled={readOnly}
                    onPress={() => !readOnly && setActivePicker('start')}
                    activeOpacity={readOnly ? 1 : 0.75}
                  >
                    <CalendarDays size={15} color="#64748B" />
                    <Text
                      style={[styles.dateBtnText, !task.start_date && { color: '#94A3B8' }]}
                      numberOfLines={1}
                    >
                      {task.start_date ? fmtDay(task.start_date) : '—'}
                    </Text>
                  </TouchableOpacity>
                  {!readOnly && task.start_date ? (
                    <TouchableOpacity
                      style={styles.clearIconBtn}
                      onPress={() => void setDate('start_date', null)}
                    >
                      <X size={15} color="#64748B" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.sectionLabel}>END DATE</Text>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 6 }}>
                  <TouchableOpacity
                    style={[styles.dateBtn, { flex: 1, marginTop: 0, paddingHorizontal: 10 }]}
                    disabled={readOnly}
                    onPress={() => !readOnly && setActivePicker('end')}
                    activeOpacity={readOnly ? 1 : 0.75}
                  >
                    <CalendarDays size={15} color="#64748B" />
                    <Text
                      style={[styles.dateBtnText, !task.end_date && { color: '#94A3B8' }]}
                      numberOfLines={1}
                    >
                      {task.end_date ? fmtDay(task.end_date) : '—'}
                    </Text>
                  </TouchableOpacity>
                  {!readOnly && task.end_date ? (
                    <TouchableOpacity
                      style={styles.clearIconBtn}
                      onPress={() => void setDate('end_date', null)}
                    >
                      <X size={15} color="#64748B" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Priority */}
            <Text style={[styles.sectionLabel, { marginTop: 16 }]}>PRIORITY</Text>
            <View style={[styles.priorityGrid, { marginTop: 6 }]}>
              {TASK_PRIORITIES.map((p) => {
                const active = task.priority === p;
                const tone = PRIORITY_TONE[p];
                return (
                  <TouchableOpacity
                    key={p}
                    disabled={readOnly}
                    style={[
                      styles.priorityChip,
                      active
                        ? { backgroundColor: tone.bg, borderColor: tone.text, borderWidth: 1.5 }
                        : { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
                      readOnly && !active && { opacity: 0.55 },
                    ]}
                    onPress={() => !readOnly && task.priority !== p && update({ priority: p }, 'priority')}
                  >
                    <Text
                      style={[
                        styles.priorityChipText,
                        { color: active ? tone.text : '#64748B' },
                      ]}
                    >
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Prerequisites */}
            <PrerequisitesField
              self={task.name}
              deps={task.dependencies}
              allTasks={allTasks}
              milestones={milestones}
              onAdd={(name) =>
                void saveDeps([
                  ...currentDeps(),
                  { depends_on_task: name, dependency_type: 'Finish to Start' },
                ])
              }
              onRemove={(name) =>
                void saveDeps(currentDeps().filter((d) => d.depends_on_task !== name))
              }
              onOpen={onOpenTask}
              readOnly={readOnly}
              busy={depsBusy}
            />

            {/* Description */}
            <Text style={[styles.sectionLabel, { marginTop: 18 }]}>DESCRIPTION</Text>
            <TextInput
              style={[styles.input, styles.textArea, { minHeight: 96, marginTop: 6 }]}
              value={desc}
              editable={!readOnly}
              onChangeText={setDesc}
              maxLength={2000}
              multiline
              textAlignVertical="top"
              placeholder={readOnly ? 'No description.' : 'Add details, links or what “done” looks like…'}
              placeholderTextColor="#94A3B8"
            />
            {!readOnly && descDirty && (
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  style={styles.outlineBtnSmall}
                  onPress={() => setDesc(task.description ?? '')}
                  disabled={descSaving}
                >
                  <Text style={styles.outlineBtnSmallText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.primaryBtnSmall}
                  onPress={saveDesc}
                  disabled={descSaving}
                >
                  {descSaving && (
                    <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
                  )}
                  <Text style={styles.primaryBtnSmallText}>Save description</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Subtasks Checklist */}
            <View style={[styles.progressHeaderRow, { marginTop: 20 }]}>
              <Text style={styles.sectionLabel}>SUBTASKS</Text>
              <Text style={styles.subtaskProgressText}>
                {total ? `${done} of ${total} completed (${pct}%)` : 'No subtasks yet'}
              </Text>
            </View>
            <View style={[styles.progressBarTrack, { marginTop: 6, width: '100%' }]}>
              <View
                style={[styles.progressBarFill, { width: `${pct}%`, backgroundColor: '#10B981' }]}
              />
            </View>

            {total > 0 && (
              <View style={{ marginTop: 8 }}>
                {task.checklist.map((row) => (
                  <ChecklistRow
                    key={row.name}
                    row={row}
                    readOnly={readOnly}
                    onUpdate={actions.onUpdateItem}
                    onDelete={actions.onDeleteItem}
                  />
                ))}
              </View>
            )}

            {!readOnly && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TextInput
                  style={[styles.input, { flex: 1, marginTop: 0 }]}
                  value={newItem}
                  onChangeText={setNewItem}
                  maxLength={200}
                  placeholder="Add a subtask…"
                  placeholderTextColor="#94A3B8"
                  onSubmitEditing={addItem}
                  returnKeyType="done"
                />
                <TouchableOpacity
                  style={[styles.addSubtaskBtn, (!newItem.trim() || adding) && { opacity: 0.45 }]}
                  onPress={addItem}
                  disabled={!newItem.trim() || adding}
                >
                  {adding ? (
                    <ActivityIndicator size="small" color="#0F0FBD" />
                  ) : (
                    <Text style={styles.addSubtaskBtnText}>+ Add</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>

          {/* Footer */}
          <View style={[styles.detailFooter, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {readOnly ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <Lock size={13} color="#64748B" />
                <Text style={styles.lockedText} numberOfLines={2}>
                  View only
                </Text>
              </View>
            ) : task.is_custom ? (
              <TouchableOpacity
                style={styles.deleteOutlineBtn}
                onPress={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} color="#B91C1C" style={{ marginRight: 6 }} />
                <Text style={styles.deleteOutlineBtnText}>Delete Task</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <Lock size={13} color="#64748B" />
                <Text style={styles.lockedText} numberOfLines={2}>
                  Template tasks cannot be deleted
                </Text>
              </View>
            )}
            <TouchableOpacity style={styles.primaryBtn} onPress={onClose}>
              <Check size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.primaryBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>

        {!readOnly && (
          <InModalDatePicker
            visible={activePicker !== null}
            title={
              activePicker === 'start'
                ? 'Select Start Date'
                : activePicker === 'end'
                ? 'Select End Date'
                : 'Select Due Date'
            }
            value={
              (activePicker === 'start'
                ? parseDay(task.start_date)
                : activePicker === 'end'
                ? parseDay(task.end_date)
                : parseDay(task.due_date)) ?? new Date()
            }
            minimumDate={activePicker === 'end' ? parseDay(task.start_date) ?? undefined : undefined}
            maximumDate={activePicker === 'start' ? parseDay(task.end_date) ?? undefined : undefined}
            onConfirm={(selected) => {
              const picker = activePicker;
              setActivePicker(null);
              const iso = toIsoYmd(selected);
              if (picker === 'start') void setDate('start_date', iso);
              else if (picker === 'end') void setDate('end_date', iso);
              else void update({ due_date: iso }, 'due date');
            }}
            onCancel={() => setActivePicker(null)}
          />
        )}

        {/* Delete Task Confirmation (rendered inside same Modal for iOS UIKit compatibility) */}
        {confirmDelete && (
          <View style={styles.innerModalOverlay}>
            <View style={styles.card}>
              <Text style={styles.title}>Delete this task?</Text>
              <Text style={[styles.subtitle, { marginTop: 6 }]}>
                “{task.title}”
                {total ? ` and its ${total} subtask${total === 1 ? '' : 's'}` : ''} will be removed.
                This can’t be undone.
              </Text>
              <Text style={{ fontSize: 12.5, color: '#64748B', marginTop: 8 }}>
                Custom tasks can be deleted; template tasks stay on the roadmap.
              </Text>
              <View style={styles.footer}>
                <TouchableOpacity
                  style={styles.outlineBtn}
                  onPress={() => setConfirmDelete(false)}
                  disabled={deleting}
                >
                  <Text style={styles.outlineBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.dangerBtn, deleting && { opacity: 0.7 }]}
                  onPress={removeTask}
                  disabled={deleting}
                >
                  {deleting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
                  ) : (
                    <Trash2 size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                  )}
                  <Text style={styles.primaryBtnText}>{deleting ? 'Deleting…' : 'Delete'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/* ========================================================================== */
/* 4. Delete Milestone Confirmation Modal                                     */
/* ========================================================================== */

export const DeleteMilestoneModal = ({
  milestone,
  taskCount,
  busy,
  onClose,
  onConfirm,
}: {
  milestone: VentureMilestone | null;
  taskCount: number;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) => (
  <Modal
    visible={!!milestone}
    transparent
    animationType="fade"
    onRequestClose={() => !busy && onClose()}
  >
    <View style={styles.overlay}>
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={() => !busy && onClose()}
      />
      <View style={styles.card}>
        <Text style={styles.title}>Delete this milestone?</Text>
        <Text style={[styles.subtitle, { marginTop: 6 }]}>
          “{milestone?.title}” will be removed from your roadmap.
        </Text>
        <Text style={{ fontSize: 13, color: '#475569', marginTop: 10 }}>
          {taskCount > 0
            ? `Its ${taskCount} task(s) may be removed too. This can’t be undone.`
            : 'This can’t be undone.'}
        </Text>
        <View style={styles.footer}>
          <TouchableOpacity style={styles.outlineBtn} onPress={onClose} disabled={busy}>
            <Text style={styles.outlineBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dangerBtn, busy && { opacity: 0.7 }]}
            onPress={onConfirm}
            disabled={busy}
          >
            {busy && <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />}
            <Text style={styles.primaryBtnText}>{busy ? 'Deleting…' : 'Delete'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  </Modal>
);

/* ========================================================================== */
/* 6. Milestone Action Menu Modal (⋯)                                         */
/* ========================================================================== */

export const MilestoneActionModal = ({
  milestone,
  onClose,
  onStatus,
  onEdit,
  onDelete,
}: {
  milestone: VentureMilestone | null;
  onClose: () => void;
  onStatus: (m: VentureMilestone, s: MilestoneStatus) => void;
  onEdit: (m: VentureMilestone) => void;
  onDelete: (m: VentureMilestone) => void;
}) => (
  <Modal visible={!!milestone} transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
      {milestone && (
        <View style={styles.menuCard}>
          <View style={styles.menuHeader}>
            <Text style={styles.menuHeaderTitle} numberOfLines={1}>
              {milestone.title}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>
          <Text style={styles.menuSectionLabel}>SET STATUS</Text>
          {MILESTONE_STATUSES.map((st) => {
            const meta = MILESTONE_STATUS_META[st];
            const Icon = meta.icon;
            const current = milestone.status === st;
            return (
              <TouchableOpacity
                key={st}
                style={[styles.menuRow, current && { backgroundColor: '#F8FAFC' }]}
                onPress={() => {
                  onClose();
                  if (!current) onStatus(milestone, st);
                }}
              >
                <Icon size={16} color={meta.badgeText} />
                <Text style={styles.menuRowText}>{st}</Text>
                {current && <Text style={styles.currentLabel}>Current</Text>}
              </TouchableOpacity>
            );
          })}
          <View style={styles.menuDivider} />
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => {
              onClose();
              onEdit(milestone);
            }}
          >
            <Pencil size={16} color="#334155" />
            <Text style={styles.menuRowText}>Edit milestone</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => {
              onClose();
              onDelete(milestone);
            }}
          >
            <Trash2 size={16} color="#DC2626" />
            <Text style={[styles.menuRowText, { color: '#DC2626' }]}>Delete milestone</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  </Modal>
);

/* ========================================================================== */
/* 7. Move Task Modal (⇄)                                                     */
/* ========================================================================== */

export const MoveTaskModal = ({
  task,
  onClose,
  onMove,
}: {
  task: VentureTask | null;
  onClose: () => void;
  onMove: (t: VentureTask, s: TaskStatus) => void;
}) => (
  <Modal visible={!!task} transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
      {task && (
        <View style={styles.menuCard}>
          <View style={styles.menuHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <ArrowRightLeft size={16} color="#0F0FBD" />
              <Text style={styles.menuHeaderTitle} numberOfLines={1}>
                Move to
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>
          {TASK_STATUSES.map((s) => {
            const current = task.status === s;
            return (
              <TouchableOpacity
                key={s}
                style={[styles.menuRow, current && { backgroundColor: '#EEF2FF' }]}
                onPress={() => {
                  onClose();
                  if (!current) onMove(task, s);
                }}
              >
                <View style={[styles.statusDotSmall, { backgroundColor: STATUS_TONE[s].dot }]} />
                <Text
                  style={[
                    styles.menuRowText,
                    current && { color: '#0F0FBD', fontWeight: '700' },
                  ]}
                >
                  {s}
                </Text>
                {current && <Check size={16} color="#0F0FBD" style={{ marginLeft: 'auto' }} />}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  </Modal>
);

/* ========================================================================== */
/* Shared Modal Styles                                                        */
/* ========================================================================== */

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    width: '100%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 3,
    lineHeight: 18,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 12,
    marginBottom: 5,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#64748B',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    fontSize: 13.5,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    minHeight: 76,
    paddingTop: 10,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  dateBtnText: {
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '600',
  },
  clearIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  selectBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
    flex: 1,
    marginRight: 8,
  },
  inlineDropdown: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  inlineDropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  inlineDropdownItemActive: {
    backgroundColor: '#EEF2FF',
  },
  inlineDropdownText: {
    fontSize: 13,
    color: '#1E293B',
    flex: 1,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusChoiceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  statusChoiceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  statusDotSmall: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  progressPctLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  progressStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBarTrack: {
    flex: 1,
    height: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#0F0FBD',
    borderRadius: 99,
  },
  presetPctRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 8,
  },
  presetPctChip: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  presetPctChipActive: {
    borderColor: '#0F0FBD',
    backgroundColor: '#EEF2FF',
  },
  presetPctText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  presetPctTextActive: {
    color: '#0F0FBD',
  },
  priorityGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  draftSubtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  draftSubtaskText: {
    flex: 1,
    fontSize: 13,
    color: '#1E293B',
  },
  addSubtaskBtn: {
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSubtaskBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F0FBD',
  },
  errorBox: {
    marginTop: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  outlineBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F0FBD',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  outlineBtnSmall: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  outlineBtnSmallText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  primaryBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0FBD',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  primaryBtnSmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  detailSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    height: '92%',
    overflow: 'hidden',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailHeaderStatus: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  customPill: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  customPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#C2410C',
  },
  templatePill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  templatePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#4338CA',
  },
  detailTitleInput: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    paddingVertical: 4,
    lineHeight: 26,
  },
  detailMilestoneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  detailMilestoneText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  dueSubtext: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 4,
  },
  subtaskProgressText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  checklistText: {
    fontSize: 13.5,
    color: '#1E293B',
    lineHeight: 19,
  },
  checklistTextDone: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  smallIconBtn: {
    padding: 6,
    borderRadius: 8,
  },
  detailFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  deleteOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  deleteOutlineBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B91C1C',
  },
  lockedText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    flex: 1,
  },
  templatePreviewItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  templateSeqBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  templateSeqText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  templatePreviewTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  templatePreviewMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 8,
    width: '100%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 10,
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuHeaderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
    marginRight: 8,
  },
  menuSectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#94A3B8',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  menuRowText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
  },
  currentLabel: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  assigneeHint: {
    marginTop: 5,
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  blockPickerHint: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 8,
  },
  blockPickerWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  blockChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  blockChipIdle: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  blockChipActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
  blockChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  blockChipTextActive: {
    color: '#FFFFFF',
  },
  pctFromTasksBox: {
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  pctFromTasksText: {
    fontSize: 12,
    color: '#475569',
  },
  gateHintRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  gateHintText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#92400E',
  },
  innerModalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
    zIndex: 40,
  },
  iosDateCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 12,
  },
  iosDateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },
  iosDateTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  iosDateCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  iosDateDoneText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F0FBD',
  },
  dateRangeGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  rangeErrorText: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
  },
});
