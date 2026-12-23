import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Plus,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react-native';
import {
  getRelatedSkillRecommendations,
  IndustryGapSkill,
  IndustrySkillGapResult,
  SkillEnrollment,
  SkillLevel,
} from '@/api/student.services';
import { isEnrollmentVerified } from '@/hooks/useSkillEnrollments';

const LIMIT = 6;
const HIGH_DEMAND = 50;
const LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const isAbortError = (err: unknown) => {
  const e = err as { name?: string; code?: string } | null;
  return e?.name === 'CanceledError' || e?.name === 'AbortError' || e?.code === 'ERR_CANCELED';
};

interface SkillActions {
  enrollmentsReady: boolean;
  findEnrollment: (skill: string) => SkillEnrollment | undefined;
  onActivate: (skill: string, level: SkillLevel) => Promise<unknown>;
  onOpen: (enrollment: SkillEnrollment) => void;
}

function SkillCardAction({ skill, actions }: { skill: string; actions: SkillActions }) {
  const [level, setLevel] = useState<SkillLevel>('Beginner');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activating, setActivating] = useState(false);

  if (!actions.enrollmentsReady) {
    return <View style={styles.actionPlaceholder} />;
  }

  const enrollment = actions.findEnrollment(skill);
  if (enrollment) {
    const verified = isEnrollmentVerified(enrollment);
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => actions.onOpen(enrollment)}
        style={[
          styles.enrolledBtn,
          verified ? styles.enrolledBtnVerified : styles.enrolledBtnActive,
        ]}
      >
        {verified ? <ShieldCheck size={14} color="#047857" /> : null}
        <Text
          style={[
            styles.enrolledBtnText,
            { color: verified ? '#047857' : '#1D4ED8' },
          ]}
        >
          {verified ? 'Verified ✓' : `${enrollment.status} · Continue`}
        </Text>
        {!verified ? <ArrowRight size={14} color="#1D4ED8" /> : null}
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.activateRow}>
      <TouchableOpacity
        activeOpacity={0.8}
        disabled={activating}
        onPress={() => setPickerOpen(true)}
        style={styles.levelBtn}
      >
        <Text style={styles.levelBtnText}>{level}</Text>
        <ChevronDown size={14} color="#475569" />
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.85}
        disabled={activating}
        onPress={async () => {
          setActivating(true);
          try {
            await actions.onActivate(skill, level);
          } finally {
            setActivating(false);
          }
        }}
        style={[styles.activateBtn, activating && styles.disabledBtn]}
      >
        {activating ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Plus size={14} color="#FFFFFF" />
        )}
        <Text style={styles.activateBtnText}>
          {activating ? 'Activating...' : 'Activate Skill'}
        </Text>
      </TouchableOpacity>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <TouchableOpacity
          style={styles.pickerBackdrop}
          activeOpacity={1}
          onPress={() => setPickerOpen(false)}
        >
          <View style={styles.pickerSheet}>
            <Text style={styles.pickerTitle}>Select Level for {skill}</Text>
            {LEVELS.map((l) => {
              const selected = l === level;
              return (
                <TouchableOpacity
                  key={l}
                  style={[styles.pickerOption, selected && styles.pickerOptionSelected]}
                  onPress={() => {
                    setLevel(l);
                    setPickerOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.pickerOptionText,
                      selected && styles.pickerOptionTextSelected,
                    ]}
                  >
                    {l}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

function SkillCard({ item, actions }: { item: IndustryGapSkill; actions: SkillActions }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(item.demand_percentage) || 0)));
  const isHigh = pct >= HIGH_DEMAND;
  const titles = Array.isArray(item.job_titles) ? item.job_titles.filter(Boolean) : [];
  const visibleTitles = titles.slice(0, 2);
  const hiddenCount = titles.length - visibleTitles.length;

  return (
    <View style={styles.card}>
      <View style={styles.cardTopRow}>
        <Text style={styles.skillName}>{item.skill}</Text>
        {isHigh ? (
          <View style={styles.highDemandBadge}>
            <TrendingUp size={11} color="#EA580C" />
            <Text style={styles.highDemandText}>HIGH DEMAND</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.progressWrap}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${pct}%`, backgroundColor: isHigh ? '#F97316' : '#3B82F6' },
            ]}
          />
        </View>
        <Text style={[styles.demandPctText, { color: isHigh ? '#EA580C' : '#475569' }]}>
          {pct}% of matching jobs
        </Text>
      </View>

      <Text style={styles.countsText}>
        {plural(Number(item.required_count) || 0, 'job', 'jobs')} ·{' '}
        {plural(Number(item.company_count) || 0, 'company', 'companies')}
      </Text>

      {visibleTitles.length > 0 ? (
        <View style={styles.titlesRow}>
          {visibleTitles.map((title) => (
            <View key={title} style={styles.jobTitleChip}>
              <Text style={styles.jobTitleChipText}>{title}</Text>
            </View>
          ))}
          {hiddenCount > 0 ? (
            <View style={styles.moreChip}>
              <Text style={styles.moreChipText}>+{hiddenCount} more</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.cardFooter}>
        <SkillCardAction skill={item.skill} actions={actions} />
      </View>
    </View>
  );
}

interface IndustrySkillGapSectionProps extends SkillActions {
  careerPath?: string | null;
  refreshKey?: number;
}

/** "Skills in Demand by Employers" for the student's active career path. */
export const IndustrySkillGapSection: React.FC<IndustrySkillGapSectionProps> = ({
  careerPath,
  refreshKey = 0,
  ...actions
}) => {
  const path = typeof careerPath === 'string' ? careerPath.trim() : '';
  const [result, setResult] = useState<{ path: string; data: IndustrySkillGapResult | null } | null>(
    null
  );

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    getRelatedSkillRecommendations(path, LIMIT, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, data });
      })
      .catch((err) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        console.error('Failed to fetch industry skill gap recommendations:', err);
        setResult((prev) => (prev?.path === path ? prev : { path, data: null }));
      });
    return () => controller.abort();
  }, [path, refreshKey]);

  if (!path) return null;

  const loading = result?.path !== path;
  const data = loading ? null : result?.data;

  if (!loading && (!data || data.total_matching_jobs <= 0)) return null;

  const skills = data?.recommended_skills ?? [];
  const totalJobs = data?.total_matching_jobs ?? 0;

  if (!loading && skills.length === 0) {
    return (
      <View style={styles.coveredBanner}>
        <CheckCircle2 size={18} color="#059669" />
        <Text style={styles.coveredBannerText}>
          <Text style={styles.coveredBannerBold}>Great job! </Text>
          Your current path and skills already cover all skills requested by{' '}
          {plural(totalJobs, 'matching open job', 'matching open jobs')}.
        </Text>
      </View>
    );
  }

  const totalGap = data?.total_gap_skills ?? 0;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconBox}>
            <Briefcase size={16} color="#EA580C" />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.sectionHeading}>Skills in Demand by Employers</Text>
            {loading ? (
              <View style={styles.loadingSubBar} />
            ) : (
              <Text style={styles.sectionSub}>
                Based on {plural(totalJobs, 'open role', 'open roles')} matching{' '}
                {data?.career_path || path}
              </Text>
            )}
          </View>
        </View>
        {!loading && totalGap > skills.length ? (
          <View style={styles.topCountBadge}>
            <Text style={styles.topCountText}>
              Top {skills.length} of {totalGap}
            </Text>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.cardsList}>
          {[0, 1].map((i) => (
            <View key={i} style={styles.skeletonCard}>
              <View style={styles.skeletonLineLg} />
              <View style={styles.skeletonBar} />
              <View style={styles.skeletonLineSm} />
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.cardsList}>
          {skills.map((item) => (
            <SkillCard key={item.skill} item={item} actions={actions} />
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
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
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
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
  loadingSubBar: {
    height: 12,
    width: 160,
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
    marginTop: 6,
  },
  topCountBadge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  topCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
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
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  skillName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#1E293B',
  },
  highDemandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  highDemandText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#EA580C',
  },
  progressWrap: {
    gap: 5,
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
  demandPctText: {
    fontSize: 12,
    fontWeight: '700',
  },
  countsText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64748B',
  },
  titlesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  jobTitleChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  jobTitleChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  moreChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  moreChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  cardFooter: {
    paddingTop: 2,
  },
  actionPlaceholder: {
    height: 34,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  enrolledBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 9,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  enrolledBtnVerified: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  enrolledBtnActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  enrolledBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  activateRow: {
    flexDirection: 'row',
    gap: 8,
  },
  levelBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  levelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  activateBtn: {
    flex: 1.3,
    height: 36,
    borderRadius: 9,
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  activateBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  pickerSheet: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  pickerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  pickerOption: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
  },
  pickerOptionSelected: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  pickerOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  pickerOptionTextSelected: {
    color: '#1D4ED8',
    fontWeight: '800',
  },
  coveredBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    backgroundColor: '#ECFDF5',
    padding: 14,
    marginBottom: 20,
  },
  coveredBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: '#065F46',
    lineHeight: 18,
  },
  coveredBannerBold: {
    fontWeight: '800',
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
    width: '42%',
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
  },
  skeletonBar: {
    height: 6,
    width: '100%',
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
  },
  skeletonLineSm: {
    height: 12,
    width: '60%',
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
  },
});
