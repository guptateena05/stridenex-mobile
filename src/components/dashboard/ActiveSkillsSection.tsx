import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BookOpen,
  CheckCircle2,
  MoreVertical,
  Pause,
  Play,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { SkillEnrollment } from '@/api/student.services';
import { isAssessmentReady, isEnrollmentVerified } from '@/hooks/useSkillEnrollments';

const FILTERS = ['Active', 'Paused', 'Completed'] as const;
type Filter = (typeof FILTERS)[number];

export const clampPercent = (value: unknown) =>
  Math.max(0, Math.min(100, Math.round(Number(value) || 0)));

interface ActiveSkillsSectionProps {
  enrollments: SkillEnrollment[];
  loading: boolean;
  onOpen: (enrollment: SkillEnrollment) => void;
  onTakeAssessment: (enrollment: SkillEnrollment) => void;
  onChangeStatus: (
    enrollment: SkillEnrollment,
    status: 'active' | 'paused' | 'abandoned'
  ) => Promise<unknown>;
}

function ActiveSkillCard({
  enrollment: e,
  onOpen,
  onTakeAssessment,
  onChangeStatus,
}: { enrollment: SkillEnrollment } & Pick<
  ActiveSkillsSectionProps,
  'onOpen' | 'onTakeAssessment' | 'onChangeStatus'
>) {
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const verified = isEnrollmentVerified(e);
  const paused = e.status === 'Paused';
  const ready = !verified && isAssessmentReady(e);
  const pct = verified ? 100 : clampPercent(e.completion_percent);

  const handleStatusChange = (status: 'active' | 'paused' | 'abandoned') => {
    setMenuOpen(false);
    const execute = async () => {
      setBusy(true);
      try {
        await onChangeStatus(e, status);
      } finally {
        setBusy(false);
      }
    };

    if (status === 'abandoned') {
      Alert.alert(
        'Remove Skill',
        `Remove "${e.skill}" from your active skills?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Remove', style: 'destructive', onPress: () => void execute() },
        ]
      );
      return;
    }

    void execute();
  };

  const badge = verified
    ? { text: 'Verified', bg: '#ECFDF5', border: '#D1FAE5', color: '#047857' }
    : paused
      ? { text: 'Paused', bg: '#F1F5F9', border: '#E2E8F0', color: '#475569' }
      : ready
        ? { text: 'Ready for Assessment', bg: '#ECFDF5', border: '#D1FAE5', color: '#047857' }
        : { text: 'In Progress', bg: '#EFF6FF', border: '#DBEAFE', color: '#1D4ED8' };

  const action = verified
    ? { label: 'View Topics', icon: CheckCircle2, run: () => onOpen(e), bg: '#334155' }
    : paused
      ? { label: 'Resume', icon: Play, run: () => handleStatusChange('active'), bg: '#334155' }
      : ready
        ? {
            label: 'Take Assessment',
            icon: ShieldCheck,
            run: () => onTakeAssessment(e),
            bg: '#059669',
          }
        : { label: 'Continue Learning', icon: BookOpen, run: () => onOpen(e), bg: '#2563EB' };

  const ActionIcon = action.icon;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => onOpen(e)}
      style={styles.card}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle}>{e.skill}</Text>
          {e.source_career_path ? (
            <Text style={styles.sourcePath}>From {e.source_career_path}</Text>
          ) : null}
        </View>
        {!verified ? (
          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            disabled={busy}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.menuBtn}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#64748B" />
            ) : (
              <MoreVertical size={18} color="#64748B" />
            )}
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.pillsRow}>
        <View style={styles.levelPill}>
          <Text style={styles.levelPillText}>{e.target_level}</Text>
        </View>
        <View
          style={[
            styles.statusPill,
            { backgroundColor: badge.bg, borderColor: badge.border },
          ]}
        >
          <Text style={[styles.statusPillText, { color: badge.color }]}>{badge.text}</Text>
        </View>
      </View>

      <View style={styles.progressSection}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${pct}%`,
                backgroundColor: ready || verified ? '#10B981' : '#3B82F6',
              },
            ]}
          />
        </View>
        <View style={styles.progressMetaRow}>
          <Text style={styles.progressMetaText}>{pct}%</Text>
          <Text style={styles.progressMetaText}>
            {Number(e.total_points) > 0
              ? `${e.completed_points} / ${e.total_points} topics`
              : 'No topics listed'}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        disabled={busy}
        onPress={action.run}
        style={[styles.actionBtn, { backgroundColor: action.bg }, busy && styles.disabledBtn]}
      >
        <ActionIcon size={15} color="#FFFFFF" />
        <Text style={styles.actionBtnText}>{action.label}</Text>
      </TouchableOpacity>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <TouchableOpacity
          style={styles.menuBackdrop}
          activeOpacity={1}
          onPress={() => setMenuOpen(false)}
        >
          <View style={styles.menuSheet}>
            <Text style={styles.menuSheetTitle} numberOfLines={1}>
              {e.skill}
            </Text>
            {paused ? (
              <TouchableOpacity
                style={styles.menuRow}
                onPress={() => handleStatusChange('active')}
              >
                <Play size={16} color="#1E293B" />
                <Text style={styles.menuRowText}>Resume</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.menuRow}
                onPress={() => handleStatusChange('paused')}
              >
                <Pause size={16} color="#1E293B" />
                <Text style={styles.menuRowText}>Pause</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => handleStatusChange('abandoned')}
            >
              <Trash2 size={16} color="#E11D48" />
              <Text style={[styles.menuRowText, { color: '#E11D48' }]}>Remove</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </TouchableOpacity>
  );
}

/** Skills the student is learning on their own, next to the career path. Hidden when empty. */
export const ActiveSkillsSection: React.FC<ActiveSkillsSectionProps> = ({
  enrollments,
  loading,
  ...cardProps
}) => {
  const [filter, setFilter] = useState<Filter>('Active');

  const groups: Record<Filter, SkillEnrollment[]> = {
    Active: enrollments.filter((e) => e.status === 'Active' && !isEnrollmentVerified(e)),
    Paused: enrollments.filter((e) => e.status === 'Paused' && !isEnrollmentVerified(e)),
    Completed: enrollments.filter(isEnrollmentVerified),
  };

  const available = FILTERS.filter((f) => groups[f].length > 0);
  if (!loading && available.length === 0) return null;

  const current = groups[filter].length > 0 ? filter : available[0] ?? 'Active';

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconBox}>
            <BookOpen size={16} color="#2563EB" />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.sectionHeading}>Active Skills</Text>
            <Text style={styles.sectionSub}>Finish the topics, then pass the assessment</Text>
          </View>
        </View>
      </View>

      {!loading && available.length > 1 ? (
        <View style={styles.filterPillsRow}>
          {available.map((f) => {
            const active = f === current;
            return (
              <TouchableOpacity
                key={f}
                onPress={() => setFilter(f)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {f} ({groups[f].length})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {loading ? (
        <View style={styles.skeletonList}>
          {[0, 1].map((i) => (
            <View key={i} style={styles.skeletonCard}>
              <View style={styles.skeletonLineLg} />
              <View style={styles.skeletonLineSm} />
              <View style={styles.skeletonBar} />
              <View style={styles.skeletonBtn} />
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.cardsList}>
          {groups[current].map((e) => (
            <ActiveSkillCard key={e.name} enrollment={e} {...cardProps} />
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    flex: 1,
  },
  headerIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E293B',
  },
  sectionSub: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  filterPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  filterPillActive: {
    backgroundColor: '#1E293B',
    borderColor: '#1E293B',
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  cardsList: {
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E293B',
  },
  sourcePath: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  menuBtn: {
    padding: 4,
    borderRadius: 8,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  levelPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  levelPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  statusPill: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  progressSection: {
    gap: 6,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressMetaText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  actionBtn: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  menuSheet: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  menuSheetTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  menuRowText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  skeletonList: {
    gap: 12,
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  skeletonLineLg: {
    height: 14,
    width: '45%',
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
  },
  skeletonLineSm: {
    height: 12,
    width: '55%',
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
  },
  skeletonBar: {
    height: 6,
    width: '100%',
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
  },
  skeletonBtn: {
    height: 34,
    width: '100%',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
  },
});
