import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  Info,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { SkillEnrollment } from '@/api/student.services';
import {
  isAssessmentReady,
  isEnrollmentVerified,
  isPointDone,
} from '@/hooks/useSkillEnrollments';
import { clampPercent } from './ActiveSkillsSection';

interface SkillLearningModalProps {
  enrollment: SkillEnrollment | null;
  visible: boolean;
  onClose: () => void;
  pendingPoints: Record<string, boolean>;
  startingAssessment: boolean;
  needsVerificationRetry: boolean;
  loadDetail: (name: string) => Promise<unknown>;
  onTogglePoint: (enrollmentName: string, pointName: string, completed: boolean) => void;
  onTakeAssessment: (enrollment: SkillEnrollment) => void;
  onRetryVerification: (enrollment: SkillEnrollment) => Promise<unknown>;
  onResume: (enrollment: SkillEnrollment) => Promise<unknown>;
}

export const SkillLearningModal: React.FC<SkillLearningModalProps> = ({
  enrollment: e,
  visible,
  onClose,
  pendingPoints,
  startingAssessment,
  needsVerificationRetry,
  loadDetail,
  onTogglePoint,
  onTakeAssessment,
  onRetryVerification,
  onResume,
}) => {
  const insets = useSafeAreaInsets();
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  const enrollmentId = e?.name;

  useEffect(() => {
    if (!visible || !enrollmentId) return;
    let cancelled = false;
    setLoadState('loading');
    loadDetail(enrollmentId)
      .then(() => {
        if (!cancelled) setLoadState('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Failed to load skill enrollment:', err);
        setLoadState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [visible, enrollmentId, attempt, loadDetail]);

  if (!e) return null;

  const verified = isEnrollmentVerified(e);
  const paused = e.status === 'Paused';
  const ready = isAssessmentReady(e);
  const pct = verified ? 100 : clampPercent(e.completion_percent);
  const points = [...(e.learning_points ?? [])].sort((a, b) => a.idx - b.idx);

  const runAction = async (fn: (enrollment: SkillEnrollment) => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View
          style={[
            styles.header,
            Platform.OS === 'ios' && { paddingTop: Math.max(insets.top, 16) },
          ]}
        >
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleBlock}>
              <View style={styles.titleBadgeRow}>
                <Text style={styles.title}>{e.skill}</Text>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelBadgeText}>{e.target_level}</Text>
                </View>
              </View>
              {e.source_career_path ? (
                <Text style={styles.sourcePathText}>From {e.source_career_path}</Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${pct}%`, backgroundColor: pct === 100 ? '#10B981' : '#2563EB' },
              ]}
            />
          </View>
          <View style={styles.progressMetaRow}>
            <Text style={styles.progressMetaText}>
              {e.completed_points} / {e.total_points} topics completed
            </Text>
            <Text style={styles.progressMetaText}>{pct}%</Text>
          </View>
        </View>

        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          {points.length > 0 ? (
            <View style={styles.pointsList}>
              {points.map((p) => {
                const done = isPointDone(p.status);
                const saving = p.name in pendingPoints;
                const disabled = saving || verified || paused;
                return (
                  <TouchableOpacity
                    key={p.name}
                    activeOpacity={0.75}
                    disabled={disabled}
                    onPress={() => onTogglePoint(e.name, p.name, !done)}
                    style={[
                      styles.pointRow,
                      done ? styles.pointRowDone : styles.pointRowPending,
                      disabled && styles.pointRowDisabled,
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        done ? styles.checkboxDone : styles.checkboxEmpty,
                      ]}
                    >
                      {saving ? (
                        <ActivityIndicator size="small" color={done ? '#FFFFFF' : '#2563EB'} />
                      ) : done ? (
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      ) : null}
                    </View>
                    <Text style={[styles.pointTitle, done && styles.pointTitleDone]}>
                      {p.point_title}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : loadState === 'loading' ? (
            <View style={styles.skeletonList}>
              {[0, 1, 2, 3, 4].map((i) => (
                <View key={i} style={styles.skeletonRow} />
              ))}
            </View>
          ) : loadState === 'error' ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>Topics could not be loaded.</Text>
              <TouchableOpacity
                onPress={() => {
                  setLoadState('loading');
                  setAttempt((n) => n + 1);
                }}
                style={styles.retryBtn}
              >
                <RefreshCw size={14} color="#334155" />
                <Text style={styles.retryBtnText}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.infoBox}>
              <Info size={16} color="#2563EB" />
              <Text style={styles.infoBoxText}>
                No syllabus topics listed — assessment is ready to take.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {verified ? (
            <View style={styles.verifiedBanner}>
              <ShieldCheck size={18} color="#059669" />
              <Text style={styles.verifiedBannerText}>
                Passed! {e.skill} has been verified and added to your Skill Ledger.
              </Text>
            </View>
          ) : needsVerificationRetry ? (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={busy}
                onPress={() => runAction(onRetryVerification)}
                style={[styles.footerPrimaryBtn, { backgroundColor: '#059669' }, busy && styles.disabledBtn]}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <RefreshCw size={16} color="#FFFFFF" />
                )}
                <Text style={styles.footerPrimaryBtnText}>Retry verification</Text>
              </TouchableOpacity>
              <Text style={styles.footerHint}>
                You passed the assessment. Only saving it to your Skill Ledger failed.
              </Text>
            </>
          ) : paused ? (
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={busy}
              onPress={() => runAction(onResume)}
              style={[styles.footerPrimaryBtn, { backgroundColor: '#1E293B' }, busy && styles.disabledBtn]}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Play size={16} color="#FFFFFF" />
              )}
              <Text style={styles.footerPrimaryBtnText}>Resume learning</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!ready || startingAssessment}
                onPress={() => onTakeAssessment(e)}
                style={[
                  styles.footerPrimaryBtn,
                  ready ? styles.assessBtnReady : styles.assessBtnLocked,
                  ready && startingAssessment && styles.disabledBtn,
                ]}
              >
                {startingAssessment ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : ready ? (
                  <ShieldCheck size={16} color="#FFFFFF" />
                ) : (
                  <Lock size={16} color="#94A3B8" />
                )}
                <Text
                  style={[
                    styles.footerPrimaryBtnText,
                    !ready && styles.assessBtnLockedText,
                  ]}
                >
                  {startingAssessment ? 'Loading test...' : 'Take Skill Assessment'}
                </Text>
              </TouchableOpacity>
              {!ready ? (
                <Text style={styles.footerHint}>
                  Complete all topics (100%) to unlock the skill assessment.
                </Text>
              ) : null}
            </>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitleBlock: {
    flex: 1,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E293B',
  },
  levelBadge: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  levelBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  sourcePathText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 4,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    marginTop: 16,
    width: '100%',
    height: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressMetaRow: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  bodyScroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  bodyContent: {
    padding: 20,
  },
  pointsList: {
    gap: 10,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 13,
  },
  pointRowDone: {
    backgroundColor: '#F8FAFC',
    borderColor: '#F1F5F9',
  },
  pointRowPending: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  pointRowDisabled: {
    opacity: 0.85,
  },
  checkbox: {
    marginTop: 1,
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  checkboxEmpty: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
  },
  pointTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    lineHeight: 20,
  },
  pointTitleDone: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  skeletonList: {
    gap: 10,
  },
  skeletonRow: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  errorBox: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#EFF6FF',
    padding: 13,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#1E3A8A',
    lineHeight: 19,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
  verifiedBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    backgroundColor: '#ECFDF5',
    padding: 13,
  },
  verifiedBannerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#065F46',
    lineHeight: 19,
  },
  footerPrimaryBtn: {
    width: '100%',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  assessBtnReady: {
    backgroundColor: '#059669',
  },
  assessBtnLocked: {
    backgroundColor: '#F1F5F9',
  },
  assessBtnLockedText: {
    color: '#94A3B8',
  },
  footerPrimaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  footerHint: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  disabledBtn: {
    opacity: 0.6,
  },
});
