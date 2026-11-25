import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { typography } from '@/theme/typography';
import {
  Users,
  BarChart2,
  TrendingUp,
  Lightbulb,
  Sparkles,
  Play,
  Check,
  Info,
  X
} from 'lucide-react-native';

export const MarketIntelligenceScreen = () => {
  const insets = useSafeAreaInsets();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showLessonModal, setShowLessonModal] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  const handleGenerateResearch = () => {
    showToast('Generating market research…');
  };

  const competitors = [
    {
      name: 'FarmLedger (demo)',
      offering: 'Farm accounting app',
      target: 'Large farms',
      strengths: 'Strong finance tools',
      gaps: 'No animal health tracking',
    },
    {
      name: 'HerdTrack (demo)',
      offering: 'Herd records software',
      target: 'Mid-size dairies',
      strengths: 'Detailed records',
      gaps: 'Expensive, English only',
    },
    {
      name: 'KisanDesk (demo)',
      offering: 'Advisory helpline',
      target: 'Smallholders',
      strengths: 'Trusted brand',
      gaps: 'No digital records',
    },
  ];

  const marketOpportunities = [
    { label: 'Customer pain points', val: 'Paper records, missed vaccines', type: 'rd' },
    { label: 'Market gaps', val: 'Few tools built for small herds', type: 'or' },
    { label: 'Emerging opportunities', val: 'Cooperative-led adoption', type: 'gr' },
    { label: 'Risks & challenges', val: 'Low digital literacy, price sensitivity', type: 'am' },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Section */}
        <View style={styles.header}>
          <Text style={styles.title}>Market Intelligence</Text>
          <Text style={styles.subtitle}>
            Understand your customers, competitors, industry, and market opportunities.
          </Text>

          {/* Action button */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleGenerateResearch}
              activeOpacity={0.8}
            >
              <Sparkles size={15} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
              <Text style={styles.primaryBtnText}>Generate Market Research</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Note banner matching HTML .note */}
        <View style={styles.noteBanner}>
          <Info size={15} color="#92400E" style={{ marginRight: 8, marginTop: 1, flexShrink: 0 }} />
          <Text style={styles.noteBannerText}>
            All figures below are illustrative demo values, not verified market research.
          </Text>
        </View>

        {/* Video Lesson Link matching HTML hl2 */}
        <TouchableOpacity
          style={styles.lessonLink}
          onPress={() => setShowLessonModal(true)}
          activeOpacity={0.7}
        >
          <Play size={14} color="#0F0FBD" fill="#0F0FBD" style={{ marginRight: 6 }} />
          <Text style={styles.lessonLinkText}>How to research customers and competitors</Text>
        </TouchableOpacity>

        {/* 4 Metric KPI Cards matching HTML .g4 */}
        <View style={styles.kpiGrid}>
          {/* 1. Target Market */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiIconBox}>
                <Users size={18} color="#0F0FBD" />
              </View>
              <View style={[styles.tag, { backgroundColor: '#EEF2FF' }]}>
                <Text style={[styles.tagText, { color: '#0F0FBD' }]}>Demo</Text>
              </View>
            </View>
            <Text style={styles.kpiValue}>Small dairy farms</Text>
            <Text style={styles.kpiLabel}>Target Market</Text>
          </View>

          {/* 2. Estimated Market Size */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiIconBox}>
                <BarChart2 size={18} color="#0F0FBD" />
              </View>
              <View style={[styles.tag, { backgroundColor: '#FFFBEB' }]}>
                <Text style={[styles.tagText, { color: '#B45309' }]}>Illustrative</Text>
              </View>
            </View>
            <Text style={styles.kpiValue}>₹1,200 Cr</Text>
            <Text style={styles.kpiLabel}>Estimated Market Size</Text>
          </View>

          {/* 3. Industry Growth */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiIconBox}>
                <TrendingUp size={18} color="#0F0FBD" />
              </View>
              <View style={[styles.tag, { backgroundColor: '#FFFBEB' }]}>
                <Text style={[styles.tagText, { color: '#B45309' }]}>Illustrative</Text>
              </View>
            </View>
            <Text style={styles.kpiValue}>~12% / yr</Text>
            <Text style={styles.kpiLabel}>Industry Growth</Text>
          </View>

          {/* 4. Market Opportunity */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <View style={styles.kpiIconBox}>
                <Lightbulb size={18} color="#0F0FBD" />
              </View>
              <View style={[styles.tag, { backgroundColor: '#ECFDF5' }]}>
                <Text style={[styles.tagText, { color: '#047857' }]}>Demo</Text>
              </View>
            </View>
            <Text style={styles.kpiValue}>High</Text>
            <Text style={styles.kpiLabel}>Market Opportunity</Text>
          </View>
        </View>

        {/* 2 Main Analysis Cards matching HTML .g2 */}
        <View style={styles.sectionCards}>
          {/* Target Customer Persona Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Target Customer Persona</Text>

            <View style={styles.personaRow}>
              <View style={styles.personaAvatar}>
                <Text style={styles.personaAvatarText}>SF</Text>
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.personaName}>Small Dairy Farmer</Text>
                <Text style={styles.personaSub}>Age 30–50 · Small dairy operation</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Text style={styles.sectionFieldLabel}>Main challenges</Text>
            <Text style={styles.sectionFieldValue}>
              Manual records, missed vaccinations, limited financial tracking.
            </Text>

            <Text style={[styles.sectionFieldLabel, { marginTop: 10 }]}>Needs</Text>
            <Text style={styles.sectionFieldValue}>
              A simple mobile app and an affordable subscription.
            </Text>
          </View>

          {/* Market Opportunity Analysis Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Market Opportunity Analysis</Text>

            <View style={styles.opportunitiesList}>
              {marketOpportunities.map((item, idx) => {
                let tagBg = '#EEF2FF';
                let tagColor = '#0F0FBD';

                if (item.type === 'rd') {
                  tagBg = '#FEF2F2';
                  tagColor = '#B91C1C';
                } else if (item.type === 'or') {
                  tagBg = '#FFF7ED';
                  tagColor = '#C2410C';
                } else if (item.type === 'gr') {
                  tagBg = '#ECFDF5';
                  tagColor = '#047857';
                } else if (item.type === 'am') {
                  tagBg = '#FFFBEB';
                  tagColor = '#B45309';
                }

                return (
                  <View
                    key={idx}
                    style={[
                      styles.opportunityRow,
                      idx === marketOpportunities.length - 1 && { borderBottomWidth: 0 },
                    ]}
                  >
                    <Text style={styles.opportunityLabel}>{item.label}</Text>
                    <View style={[styles.oppTag, { backgroundColor: tagBg }]}>
                      <Text style={[styles.oppTagText, { color: tagColor }]}>{item.val}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Competitor Analysis Card */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Competitor Analysis</Text>
              <View style={[styles.tag, { backgroundColor: '#FFFBEB' }]}>
                <Text style={[styles.tagText, { color: '#B45309' }]}>Fictional examples</Text>
              </View>
            </View>

            <View style={styles.competitorsList}>
              {competitors.map((comp, idx) => (
                <View key={idx} style={styles.competitorCard}>
                  <Text style={styles.compName}>{comp.name}</Text>

                  <View style={styles.compGrid}>
                    <View style={styles.compField}>
                      <Text style={styles.compFieldLabel}>Main offering</Text>
                      <Text style={styles.compFieldValue}>{comp.offering}</Text>
                    </View>
                    <View style={styles.compField}>
                      <Text style={styles.compFieldLabel}>Target audience</Text>
                      <Text style={styles.compFieldValue}>{comp.target}</Text>
                    </View>
                    <View style={styles.compField}>
                      <Text style={styles.compFieldLabel}>Strengths</Text>
                      <Text style={[styles.compFieldValue, { color: '#047857' }]}>
                        {comp.strengths}
                      </Text>
                    </View>
                    <View style={styles.compField}>
                      <Text style={styles.compFieldLabel}>Potential gaps</Text>
                      <Text style={[styles.compFieldValue, { color: '#B91C1C' }]}>
                        {comp.gaps}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating Toast */}
      {toastMessage && (
        <View style={styles.toastContainer}>
          <Check size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* Lesson Modal */}
      <Modal
        visible={showLessonModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowLessonModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowLessonModal(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>How to research customers & competitors</Text>
              <TouchableOpacity onPress={() => setShowLessonModal(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalBody}>
              • Start by talking directly to at least 10–15 prospective customers before building.{'\n'}
              • Look at competitors not just as software apps, but any existing habits (like paper notebooks or phone calls).{'\n'}
              • Identify the biggest gap where current alternatives fail smallholders.
            </Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setShowLessonModal(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.closeBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F6F8', // var(--bg) from HTML
  },
  container: {
    flex: 1,
    backgroundColor: '#F6F6F8',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  header: {
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: typography.fontFamily.display,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 4,
    lineHeight: 18,
  },
  actionsRow: {
    marginTop: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#0F0FBD', // var(--b)
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  noteBanner: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB', // .note from HTML
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  noteBannerText: {
    fontSize: 12,
    color: '#92400E',
    lineHeight: 18,
    flex: 1,
  },
  lessonLink: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  lessonLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F0FBD',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
  },
  kpiLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  tag: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 99,
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  sectionCards: {
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  personaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  personaAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2E2ED9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  personaAvatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  personaName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  personaSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  sectionFieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  sectionFieldValue: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  opportunitiesList: {
    gap: 8,
  },
  opportunityRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  opportunityLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 4,
  },
  oppTag: {
    alignSelf: 'flex-start',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  oppTagText: {
    fontSize: 12,
    fontWeight: '500',
  },
  competitorsList: {
    gap: 10,
  },
  competitorCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
  },
  compName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  compGrid: {
    gap: 6,
  },
  compField: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  compFieldLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  compFieldValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    maxWidth: '60%',
    textAlign: 'right',
  },
  toastContainer: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 100,
  },
  toastText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  modalBody: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 20,
    marginBottom: 18,
  },
  closeBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
});
