import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronDown, Flag, Link2, X } from 'lucide-react-native';
import type {
  TaskDependency,
  VentureMilestone,
  VentureTask,
} from '@/api/execution.services';

interface ResolvedDependency {
  name: string;
  title: string;
  status: string;
  milestoneTitle?: string;
}

function getStatusChipColors(status: string) {
  if (status === 'Done') {
    return { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' };
  }
  if (status === 'In Progress' || status === 'In Review') {
    return { bg: '#EEF2FF', border: '#C7D2FE', text: '#3730A3' };
  }
  return { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E' };
}

function resolveDependency(
  d: TaskDependency,
  byName: Map<string, VentureTask>,
  milestones: VentureMilestone[]
): ResolvedDependency {
  const live = byName.get(d.depends_on_task);
  const msName = live?.milestone ?? d.depends_on_milestone;
  return {
    name: d.depends_on_task,
    title: live?.title ?? d.depends_on_title ?? d.depends_on_task,
    status: live?.status ?? d.depends_on_status ?? '',
    milestoneTitle: milestones.find((m) => m.name === msName)?.title ?? d.depends_on_milestone_title,
  };
}

/**
 * "Prerequisites (Depends On)": chips grouped by milestone with live statuses,
 * tap-to-open navigation, remove action when editable, and grouped modal picker.
 */
export const PrerequisitesField = ({
  self,
  deps,
  allTasks,
  milestones,
  onAdd,
  onRemove,
  onOpen,
  readOnly = false,
  busy = false,
  compact = false,
}: {
  self?: string;
  deps: TaskDependency[];
  allTasks: VentureTask[];
  milestones: VentureMilestone[];
  onAdd: (task: string) => void;
  onRemove: (task: string) => void;
  onOpen?: (task: string) => void;
  readOnly?: boolean;
  busy?: boolean;
  compact?: boolean;
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);

  const byName = useMemo(() => new Map(allTasks.map((t) => [t.name, t])), [allTasks]);
  const taken = useMemo(() => new Set(deps.map((d) => d.depends_on_task)), [deps]);
  const candidates = useMemo(
    () => allTasks.filter((t) => t.name !== self && !taken.has(t.name)),
    [allTasks, self, taken]
  );

  const groups = useMemo(
    () =>
      [...milestones]
        .sort((a, b) => a.sequence - b.sequence)
        .map((m) => ({
          m,
          tasks: candidates.filter((t) => t.milestone === m.name),
        }))
        .filter((g) => g.tasks.length > 0),
    [milestones, candidates]
  );

  const loose = useMemo(
    () =>
      candidates.filter(
        (t) => !t.milestone || !milestones.some((m) => m.name === t.milestone)
      ),
    [candidates, milestones]
  );

  const resolvedDeps = useMemo(
    () => deps.map((d) => resolveDependency(d, byName, milestones)),
    [deps, byName, milestones]
  );

  const openCount = resolvedDeps.filter((r) => r.status !== 'Done').length;

  return (
    <View style={{ marginTop: compact ? 14 : 16 }}>
      <View style={styles.headerRow}>
        <Text style={compact ? styles.labelForm : styles.sectionLabel}>
          {compact ? 'Prerequisites (Depends On)' : 'PREREQUISITES (DEPENDS ON)'}
        </Text>
        {deps.length > 0 && (
          <Text style={[styles.countText, { color: openCount > 0 ? '#B45309' : '#047857' }]}>
            {openCount > 0 ? `${openCount} of ${deps.length} not done` : 'All done'}
          </Text>
        )}
      </View>

      {resolvedDeps.length > 0 ? (
        <View style={styles.chipList}>
          {resolvedDeps.map((r) => {
            const tone = getStatusChipColors(r.status);
            return (
              <View key={r.name} style={styles.depCard}>
                <TouchableOpacity
                  style={styles.depMainBtn}
                  disabled={!onOpen}
                  onPress={() => onOpen?.(r.name)}
                  activeOpacity={onOpen ? 0.7 : 1}
                >
                  {r.milestoneTitle ? (
                    <View style={styles.msMetaRow}>
                      <Flag size={10} color="#64748B" />
                      <Text style={styles.msMetaText} numberOfLines={1}>
                        {r.milestoneTitle}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={styles.depTitle}>{r.title}</Text>
                  <View
                    style={[
                      styles.depStatusPill,
                      { backgroundColor: tone.bg, borderColor: tone.border },
                    ]}
                  >
                    <Text style={[styles.depStatusText, { color: tone.text }]}>
                      {r.status || '—'}
                    </Text>
                  </View>
                </TouchableOpacity>

                {!readOnly && (
                  <TouchableOpacity
                    style={[styles.depRemoveBtn, busy && { opacity: 0.4 }]}
                    disabled={busy}
                    onPress={() => onRemove(r.name)}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <X size={14} color="#64748B" />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={styles.emptyHint}>
          {readOnly ? 'No prerequisites.' : 'None yet — this task can be finished on its own.'}
        </Text>
      )}

      {!readOnly && (
        <>
          <TouchableOpacity
            style={[styles.pickerBtn, (busy || candidates.length === 0) && { opacity: 0.55 }]}
            disabled={busy || candidates.length === 0}
            onPress={() => setPickerOpen(true)}
            activeOpacity={0.75}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Link2 size={15} color="#64748B" />
              <Text
                style={[styles.pickerBtnText, candidates.length === 0 && { color: '#94A3B8' }]}
                numberOfLines={1}
              >
                {candidates.length > 0
                  ? 'Add a task this depends on…'
                  : 'No other tasks to depend on'}
              </Text>
            </View>
            <ChevronDown size={15} color="#64748B" />
          </TouchableOpacity>
          <Text style={styles.ruleHint}>
            A task can’t be marked Done until all its prerequisites are Done.
          </Text>
        </>
      )}

      {/* Grouped Task Picker Modal */}
      <Modal
        visible={pickerOpen}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPickerOpen(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.modalTitle}>Add prerequisite task</Text>
                <Text style={styles.modalSub}>Select a task that must be Done first</Text>
              </View>
              <TouchableOpacity onPress={() => setPickerOpen(false)}>
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {groups.map(({ m, tasks: msTasks }) => (
                <View key={m.name}>
                  <View style={styles.groupHeader}>
                    <Flag size={11} color="#4338CA" />
                    <Text style={styles.groupHeaderText} numberOfLines={1}>
                      M{m.sequence} · {m.title}
                    </Text>
                  </View>
                  {msTasks.map((t) => {
                    const tone = getStatusChipColors(t.status);
                    return (
                      <TouchableOpacity
                        key={t.name}
                        style={styles.optionRow}
                        onPress={() => {
                          setPickerOpen(false);
                          onAdd(t.name);
                        }}
                      >
                        <Text style={styles.optionTitle} numberOfLines={2}>
                          {t.title}
                        </Text>
                        <View
                          style={[
                            styles.depStatusPill,
                            { backgroundColor: tone.bg, borderColor: tone.border },
                          ]}
                        >
                          <Text style={[styles.depStatusText, { color: tone.text }]}>
                            {t.status}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}

              {loose.length > 0 && (
                <View>
                  <View style={styles.groupHeader}>
                    <Text style={styles.groupHeaderText}>No milestone</Text>
                  </View>
                  {loose.map((t) => {
                    const tone = getStatusChipColors(t.status);
                    return (
                      <TouchableOpacity
                        key={t.name}
                        style={styles.optionRow}
                        onPress={() => {
                          setPickerOpen(false);
                          onAdd(t.name);
                        }}
                      >
                        <Text style={styles.optionTitle} numberOfLines={2}>
                          {t.title}
                        </Text>
                        <View
                          style={[
                            styles.depStatusPill,
                            { backgroundColor: tone.bg, borderColor: tone.border },
                          ]}
                        >
                          <Text style={[styles.depStatusText, { color: tone.text }]}>
                            {t.status}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#64748B',
  },
  labelForm: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  countText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  chipList: {
    gap: 8,
    marginTop: 8,
  },
  depCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  depMainBtn: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  msMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 150,
  },
  msMetaText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  depTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  depStatusPill: {
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  depStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  depRemoveBtn: {
    width: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
  },
  emptyHint: {
    marginTop: 6,
    fontSize: 12,
    color: '#64748B',
  },
  pickerBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pickerBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#334155',
    flexShrink: 1,
  },
  ruleHint: {
    marginTop: 5,
    fontSize: 11,
    color: '#64748B',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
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
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  groupHeaderText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4338CA',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    flex: 1,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  optionTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
});
