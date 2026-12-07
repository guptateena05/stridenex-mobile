import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowRightLeft,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronDown,
  Flag,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
  type VentureMilestone,
  type VentureTask,
} from '@/api/execution.services';
import { dueInfo, PRIORITY_TONE, STATUS_TONE, type TaskGate } from './executionHelpers';
import { DateRangePill } from './DateRangePill';
import { GateBadge } from './GateBadge';

type TypeFilter = '' | 'template' | 'custom';
type ActiveDropdown = 'milestone' | 'status' | 'priority' | 'type' | null;

interface FilterOption {
  value: string;
  label: string;
  dotColor?: string;
}

/**
 * Unified filterable List View matching Web `TaskList` in `TaskKanbanBoard.tsx`.
 */
export const TaskListView = ({
  tasks,
  milestones,
  milestonesByName,
  milestoneFilter,
  onMilestoneFilter,
  onOpen,
  onMove,
  onAdd,
  gateOf,
  readOnly = false,
  assigneeLabels,
}: {
  tasks: VentureTask[];
  milestones: VentureMilestone[];
  milestonesByName: Record<string, VentureMilestone>;
  milestoneFilter: string;
  onMilestoneFilter: (name: string | null) => void;
  onOpen: (t: VentureTask) => void;
  onMove: (t: VentureTask) => void;
  onAdd: (s: TaskStatus) => void;
  gateOf?: (t: VentureTask) => TaskGate;
  readOnly?: boolean;
  assigneeLabels?: Record<string, string>;
}) => {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [priority, setPriority] = useState<TaskPriority | ''>('');
  const [type, setType] = useState<TypeFilter>('');
  const [openDropdown, setOpenDropdown] = useState<ActiveDropdown>(null);

  const q = query.trim().toLowerCase();
  const rows = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            (!status || t.status === status) &&
            (!priority || t.priority === priority) &&
            (!type || (type === 'template' ? !t.is_custom : !!t.is_custom)) &&
            (!q ||
              t.title.toLowerCase().includes(q) ||
              (t.description ?? '').toLowerCase().includes(q))
        )
        .sort(
          (a, b) =>
            TASK_STATUSES.indexOf(a.status) - TASK_STATUSES.indexOf(b.status) ||
            a.order_in_column - b.order_in_column
        ),
    [tasks, status, priority, type, q]
  );

  const activeFiltersCount = [milestoneFilter, status, priority, type, q].filter(Boolean).length;
  const showMilestone = !milestoneFilter;

  const clearAll = () => {
    setQuery('');
    setStatus('');
    setPriority('');
    setType('');
    onMilestoneFilter(null);
  };

  const milestoneLabel = useMemo(() => {
    if (!milestoneFilter) return 'All milestones';
    const m = milestonesByName[milestoneFilter];
    return m ? `M${m.sequence} · ${m.title}` : 'Milestone';
  }, [milestoneFilter, milestonesByName]);

  const typeLabel =
    type === 'template' ? 'Template tasks' : type === 'custom' ? 'My tasks' : 'All types';

  const dropdownConfig: {
    title: string;
    selectedValue: string;
    options: FilterOption[];
    onSelect: (val: string) => void;
  } | null = useMemo(() => {
    if (openDropdown === 'milestone') {
      return {
        title: 'Filter by Milestone',
        selectedValue: milestoneFilter,
        options: [
          { value: '', label: 'All milestones' },
          ...milestones.map((m) => ({
            value: m.name,
            label: `M${m.sequence} · ${m.title}`,
          })),
        ],
        onSelect: (v) => onMilestoneFilter(v || null),
      };
    }
    if (openDropdown === 'status') {
      return {
        title: 'Filter by Status',
        selectedValue: status,
        options: [
          { value: '', label: 'All statuses' },
          ...TASK_STATUSES.map((s) => ({
            value: s,
            label: `${s} (${tasks.filter((t) => t.status === s).length})`,
            dotColor: STATUS_TONE[s].dot,
          })),
        ],
        onSelect: (v) => setStatus(v as TaskStatus | ''),
      };
    }
    if (openDropdown === 'priority') {
      return {
        title: 'Filter by Priority',
        selectedValue: priority,
        options: [
          { value: '', label: 'All priorities' },
          ...TASK_PRIORITIES.map((p) => ({
            value: p,
            label: p,
          })),
        ],
        onSelect: (v) => setPriority(v as TaskPriority | ''),
      };
    }
    if (openDropdown === 'type') {
      return {
        title: 'Filter by Task Type',
        selectedValue: type,
        options: [
          { value: '', label: 'All types' },
          { value: 'template', label: 'Template tasks' },
          { value: 'custom', label: 'My tasks' },
        ],
        onSelect: (v) => setType(v as TypeFilter),
      };
    }
    return null;
  }, [openDropdown, milestoneFilter, milestones, status, tasks, priority, type, onMilestoneFilter]);

  return (
    <View style={styles.container}>
      {/* Filter Bar */}
      <View style={styles.filterBar}>
        {/* Search Input */}
        <View style={[styles.searchBox, !!q && styles.searchBoxActive]}>
          <Search size={15} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search tasks…"
            placeholderTextColor="#94A3B8"
          />
          {!!query && (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={15} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* 2x2 Filter Selects Grid */}
        <View style={styles.selectGrid}>
          <TouchableOpacity
            style={[styles.selectChip, !!milestoneFilter && styles.selectChipActive]}
            onPress={() => setOpenDropdown('milestone')}
            activeOpacity={0.75}
          >
            <Text
              style={[styles.selectChipText, !!milestoneFilter && styles.selectChipTextActive]}
              numberOfLines={1}
            >
              {milestoneLabel}
            </Text>
            <ChevronDown size={14} color={milestoneFilter ? '#0F0FBD' : '#94A3B8'} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectChip, !!status && styles.selectChipActive]}
            onPress={() => setOpenDropdown('status')}
            activeOpacity={0.75}
          >
            <Text
              style={[styles.selectChipText, !!status && styles.selectChipTextActive]}
              numberOfLines={1}
            >
              {status ? `${status} (${tasks.filter((t) => t.status === status).length})` : 'All statuses'}
            </Text>
            <ChevronDown size={14} color={status ? '#0F0FBD' : '#94A3B8'} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectChip, !!priority && styles.selectChipActive]}
            onPress={() => setOpenDropdown('priority')}
            activeOpacity={0.75}
          >
            <Text
              style={[styles.selectChipText, !!priority && styles.selectChipTextActive]}
              numberOfLines={1}
            >
              {priority || 'All priorities'}
            </Text>
            <ChevronDown size={14} color={priority ? '#0F0FBD' : '#94A3B8'} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectChip, !!type && styles.selectChipActive]}
            onPress={() => setOpenDropdown('type')}
            activeOpacity={0.75}
          >
            <Text
              style={[styles.selectChipText, !!type && styles.selectChipTextActive]}
              numberOfLines={1}
            >
              {typeLabel}
            </Text>
            <ChevronDown size={14} color={type ? '#0F0FBD' : '#94A3B8'} />
          </TouchableOpacity>
        </View>

        {/* Summary & Quick Add Row */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryLeft}>
            <SlidersHorizontal size={13} color="#64748B" />
            <Text style={styles.summaryText}>
              {activeFiltersCount
                ? `Showing ${rows.length} of ${tasks.length} tasks`
                : `${tasks.length} tasks`}
            </Text>
            {activeFiltersCount > 0 && (
              <TouchableOpacity style={styles.clearBtn} onPress={clearAll}>
                <X size={13} color="#0F0FBD" />
                <Text style={styles.clearBtnText}>Clear filters</Text>
              </TouchableOpacity>
            )}
          </View>

          {!readOnly && (
            <TouchableOpacity
              style={styles.addTaskLink}
              onPress={() => onAdd(status || 'To Do')}
              activeOpacity={0.75}
            >
              <Plus size={14} color="#0F0FBD" />
              <Text style={styles.addTaskLinkText}>Add task</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Rows or Empty State */}
      {rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <View style={styles.emptyIconCircle}>
            <Search size={20} color="#64748B" />
          </View>
          <Text style={styles.emptyTitle}>
            {tasks.length ? 'No tasks match these filters' : 'No tasks in this milestone yet'}
          </Text>
          {activeFiltersCount > 0 ? (
            <TouchableOpacity style={styles.emptyOutlineBtn} onPress={clearAll}>
              <Text style={styles.emptyOutlineBtnText}>Clear filters</Text>
            </TouchableOpacity>
          ) : !readOnly ? (
            <TouchableOpacity style={styles.emptyPrimaryBtn} onPress={() => onAdd('To Do')}>
              <Plus size={14} color="#FFFFFF" />
              <Text style={styles.emptyPrimaryBtnText}>Add a task</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <View>
          {rows.map((t, idx) => {
            const done = t.status === 'Done';
            const due = dueInfo(t.due_date, done);
            const pTone = PRIORITY_TONE[t.priority];
            const ms = showMilestone && t.milestone ? milestonesByName[t.milestone] : undefined;
            const chkDone = t.checklist.filter((c) => c.is_completed).length;
            const assigneeName = t.assigned_to
              ? assigneeLabels?.[t.assigned_to] || t.assigned_to_name || t.assigned_to
              : null;
            const assigneeInitials = assigneeName
              ? assigneeName
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? '')
                  .join('') || '?'
              : '';

            return (
              <TouchableOpacity
                key={t.name}
                style={[styles.row, idx === rows.length - 1 && { borderBottomWidth: 0 }]}
                onPress={() => onOpen(t)}
                activeOpacity={0.75}
              >
                {/* Status Mark */}
                {done ? (
                  <View style={styles.statusMarkDone}>
                    <Check size={11} color="#FFFFFF" strokeWidth={3} />
                  </View>
                ) : (
                  <View style={styles.statusMarkRing}>
                    <View
                      style={[styles.statusMarkDot, { backgroundColor: STATUS_TONE[t.status].dot }]}
                    />
                  </View>
                )}

                {/* Task Body */}
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text
                      style={[styles.rowTitle, done && styles.rowTitleDone]}
                      numberOfLines={2}
                    >
                      {t.title}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    {/* Status Pill */}
                    <View style={styles.statusPill}>
                      <View
                        style={[styles.pillDot, { backgroundColor: STATUS_TONE[t.status].dot }]}
                      />
                      <Text style={styles.statusPillText}>{t.status}</Text>
                    </View>

                    {/* Priority Pill */}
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

                    <GateBadge t={t} gate={gateOf?.(t)} />

                    {ms && (
                      <View style={styles.msChip}>
                        <Flag size={10} color="#475569" />
                        <Text style={styles.msChipText} numberOfLines={1}>
                          M{ms.sequence} · {ms.title}
                        </Text>
                      </View>
                    )}

                    {t.due_date ? (
                      <View style={styles.dueChip}>
                        <CalendarDays size={11} color={due.color} />
                        <Text style={[styles.dueText, { color: due.color }]}>{due.label}</Text>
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
                          color={chkDone === t.checklist.length ? '#047857' : '#475569'}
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

                    {assigneeName && (
                      <View style={styles.assigneeChip}>
                        <View style={styles.assigneeAvatar}>
                          <Text style={styles.assigneeAvatarText}>{assigneeInitials}</Text>
                        </View>
                        <Text style={styles.assigneeChipText} numberOfLines={1}>
                          {assigneeName}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                {/* Move Action */}
                {!readOnly && (
                  <TouchableOpacity
                    style={styles.moveIconBtn}
                    onPress={() => onMove(t)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <ArrowRightLeft size={15} color="#64748B" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Filter Option Picker Modal */}
      <Modal
        visible={!!dropdownConfig}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setOpenDropdown(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpenDropdown(null)} />
          {dropdownConfig && (
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{dropdownConfig.title}</Text>
                <TouchableOpacity onPress={() => setOpenDropdown(null)}>
                  <X size={18} color="#64748B" />
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 320 }}>
                {dropdownConfig.options.map((opt) => {
                  const selected = opt.value === dropdownConfig.selectedValue;
                  return (
                    <TouchableOpacity
                      key={opt.value || '__all__'}
                      style={[styles.modalRow, selected && styles.modalRowActive]}
                      onPress={() => {
                        dropdownConfig.onSelect(opt.value);
                        setOpenDropdown(null);
                      }}
                    >
                      {opt.dotColor ? (
                        <View style={[styles.optionDot, { backgroundColor: opt.dotColor }]} />
                      ) : null}
                      <Text
                        style={[
                          styles.modalRowText,
                          selected && { color: '#0F0FBD', fontWeight: '700' },
                        ]}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Text>
                      {selected && <Check size={16} color="#0F0FBD" strokeWidth={2.5} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  filterBar: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    paddingHorizontal: 11,
    height: 40,
  },
  searchBoxActive: {
    borderColor: 'rgba(15, 15, 189, 0.5)',
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  selectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectChip: {
    flex: 1,
    minWidth: '47%',
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  selectChipActive: {
    borderColor: 'rgba(15, 15, 189, 0.45)',
    backgroundColor: '#EEF2FF',
  },
  selectChipText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  selectChipTextActive: {
    color: '#0F0FBD',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  summaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F0FBD',
  },
  addTaskLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  addTaskLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F0FBD',
  },
  emptyBox: {
    paddingVertical: 34,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptyOutlineBtn: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  emptyOutlineBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptyPrimaryBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#0F0FBD',
  },
  emptyPrimaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  statusMarkDone: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  statusMarkRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  statusMarkDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 19,
  },
  rowTitleDone: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 7,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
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
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  templateBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4338CA',
  },
  msChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    maxWidth: 180,
  },
  msChipText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
    flexShrink: 1,
  },
  dueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dueText: {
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
  moveIconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  modalRowActive: {
    backgroundColor: '#EEF2FF',
  },
  optionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  modalRowText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1E293B',
  },
});
