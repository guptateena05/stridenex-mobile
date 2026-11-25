import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Gauge,
  ShieldCheck,
  CheckCircle2,
  Circle,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Award,
  Sparkles,
  BarChart3
} from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const VentureAssessmentScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const initialTab = route?.params?.tab || 'score';
  const [activeTab, setActiveTab] = useState<'score' | 'breakdown' | 'checklist'>(
    initialTab === 'breakdown' ? 'breakdown' : initialTab === 'checklist' ? 'checklist' : 'score'
  );

  const dimensions = [
    { name: 'Team & Founder-Market Fit', score: 85, weight: '20%', status: 'Strong', color: '#16A34A', note: 'Domain expertise in dairy engineering & agriculture' },
    { name: 'Problem & Market Demand', score: 72, weight: '25%', status: 'Solid', color: '#2563EB', note: '$4.2B TAM with confirmed $850M SAM cluster demand' },
    { name: 'Product & Technology Feasibility', score: 65, weight: '20%', status: 'Developing', color: '#EA580C', note: 'Working Peltier prototype; needs field durability validation' },
    { name: 'Customer Validation & Traction', score: 55, weight: '20%', status: 'Needs Evidence', color: '#DC2626', note: '18 interviews completed; target 30+ before institutional pilot' },
    { name: 'Business Model & Unit Economics', score: 62, weight: '15%', status: 'Developing', color: '#D97706', note: 'LTV/CAC 7.0x projected; needs pilot collection proof' },
  ];

  const dueDiligenceChecks = [
    { title: 'Verified problem interviews with recorded transcripts', passed: true, section: 'Discovery' },
    { title: 'Falsifiable hypotheses documented with metric gates', passed: true, section: 'Validation' },
    { title: '9-Block Lean Canvas versioned and up-to-date', passed: true, section: 'Strategy' },
    { title: 'Preliminary patentability search report attached', passed: true, section: 'IP' },
    { title: 'Cooperative Pilot MoU signed by union secretary', passed: false, section: 'Traction' },
    { title: 'Independent third-party milk quality MBRT lab assay', passed: true, section: 'Product' },
    { title: '18-month pro-forma cash flow & burn model', passed: true, section: 'Finance' },
    { title: 'Clean cap table with founder equity vesting schedule', passed: false, section: 'Governance' },
  ];

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {/* Top Sub-tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'score' && styles.tabBtnActive]}
          onPress={() => setActiveTab('score')}
        >
          <Gauge size={16} color={activeTab === 'score' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'score' && styles.tabTextActive]}>
            Readiness Score
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'breakdown' && styles.tabBtnActive]}
          onPress={() => setActiveTab('breakdown')}
        >
          <BarChart3 size={16} color={activeTab === 'breakdown' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'breakdown' && styles.tabTextActive]}>
            Score Breakdown
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'checklist' && styles.tabBtnActive]}
          onPress={() => setActiveTab('checklist')}
        >
          <ShieldCheck size={16} color={activeTab === 'checklist' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'checklist' && styles.tabTextActive]}>
            Investor Checklist
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* TAB 1: READINESS SCORE HERO */}
        {activeTab === 'score' && (
          <View>
            <View style={styles.scoreHeroCard}>
              <View style={styles.scoreHeroHeader}>
                <Text style={styles.scoreHeroTag}>VENTURE READINESS AUDIT</Text>
                <View style={styles.stagePill}>
                  <Text style={styles.stagePillText}>DEVELOPING VENTURE</Text>
                </View>
              </View>

              <View style={styles.scoreBigRow}>
                <Text style={styles.scoreBigVal}>68</Text>
                <Text style={styles.scoreBigMax}>/ 100</Text>
              </View>

              <Text style={styles.scoreHeroSub}>
                Current venture readiness based on available empirical evidence, not a probability of success.
              </Text>

              {/* Progress Bar */}
              <View style={styles.track}>
                <View style={[styles.fill, { width: '68%' }]} />
              </View>

              <View style={styles.oppBox}>
                <Sparkles size={16} color="#EA580C" />
                <Text style={styles.oppText}>
                  Biggest opportunity: <Text style={{ fontWeight: '700', color: '#0F172A' }}>strengthen customer validation</Text> by reaching 30+ farmer interviews before pilot scaling.
                </Text>
              </View>
            </View>

            {/* Quick Dimension Summary */}
            <View style={styles.card}>
              <Text style={styles.cardSectionTitle}>Assessment Summary</Text>
              {dimensions.map((dim, idx) => (
                <View key={idx} style={styles.quickDimRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.quickDimName}>{dim.name}</Text>
                    <Text style={styles.quickDimNote}>{dim.note}</Text>
                  </View>
                  <View style={[styles.quickDimBadge, { backgroundColor: dim.color + '15' }]}>
                    <Text style={[styles.quickDimScore, { color: dim.color }]}>{dim.score}/100</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 2: BREAKDOWN */}
        {activeTab === 'breakdown' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>5-Pillar Venture Health Diagnostic</Text>
              <Text style={styles.sectionSub}>Weighted algorithm grading evidence maturity</Text>
            </View>

            {dimensions.map((dim, idx) => (
              <View key={idx} style={styles.dimCard}>
                <View style={styles.dimCardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dimName}>{dim.name}</Text>
                    <Text style={styles.dimWeight}>Weight: {dim.weight} of composite audit</Text>
                  </View>
                  <View style={[styles.dimStatusBadge, { backgroundColor: dim.color + '15' }]}>
                    <Text style={[styles.dimStatusText, { color: dim.color }]}>{dim.status}</Text>
                  </View>
                </View>

                <View style={styles.dimProgressRow}>
                  <Text style={styles.dimScoreText}>{dim.score} / 100</Text>
                </View>

                <View style={styles.dimTrack}>
                  <View style={[styles.dimFill, { width: `${dim.score}%`, backgroundColor: dim.color }]} />
                </View>

                <Text style={styles.dimEvaluation}>{dim.note}</Text>
              </View>
            ))}
          </View>
        )}

        {/* TAB 3: INVESTOR CHECKLIST */}
        {activeTab === 'checklist' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Due Diligence Data Room Readiness</Text>
              <Text style={styles.sectionSub}>Required deliverables for Angel & Seed investor syndicates</Text>
            </View>

            {dueDiligenceChecks.map((item, idx) => (
              <View key={idx} style={styles.ddCard}>
                {item.passed ? (
                  <CheckCircle2 size={20} color="#16A34A" />
                ) : (
                  <Circle size={20} color="#CBD5E1" />
                )}
                <View style={styles.ddContent}>
                  <Text style={[styles.ddTitle, item.passed && { color: '#0F172A' }]}>
                    {item.title}
                  </Text>
                  <Text style={styles.ddSection}>{item.section} · {item.passed ? 'Verified' : 'Pending Verification'}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: '#EA580C',
    backgroundColor: '#FFF7ED',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#EA580C',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  scoreHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    marginBottom: 16,
  },
  scoreHeroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  scoreHeroTag: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  stagePill: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stagePillText: {
    color: '#EA580C',
    fontSize: 11,
    fontWeight: '800',
  },
  scoreBigRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginVertical: 6,
  },
  scoreBigVal: {
    fontSize: 44,
    fontWeight: '900',
    color: '#1E3A8A',
  },
  scoreBigMax: {
    fontSize: 20,
    fontWeight: '700',
    color: '#94A3B8',
  },
  scoreHeroSub: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 14,
  },
  track: {
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 14,
  },
  fill: {
    height: '100%',
    backgroundColor: '#1E3A8A',
    borderRadius: 5,
  },
  oppBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFF7ED',
    padding: 12,
    borderRadius: 10,
  },
  oppText: {
    fontSize: 12,
    color: '#9A3412',
    flex: 1,
    lineHeight: 17,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  cardSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  quickDimRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  quickDimName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  quickDimNote: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  quickDimBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  quickDimScore: {
    fontSize: 12,
    fontWeight: '800',
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  dimCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
  },
  dimCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  dimName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  dimWeight: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  dimStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  dimStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dimProgressRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  dimScoreText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  dimTrack: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  dimFill: {
    height: '100%',
    borderRadius: 3,
  },
  dimEvaluation: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  ddCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 10,
  },
  ddContent: {
    flex: 1,
  },
  ddTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    lineHeight: 18,
  },
  ddSection: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
});
