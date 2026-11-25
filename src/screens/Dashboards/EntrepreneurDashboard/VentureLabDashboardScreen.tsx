import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Dimensions,
  Alert
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import {
  Briefcase,
  Lightbulb,
  Rocket,
  FlaskConical,
  Gauge,
  Plus,
  ArrowRight,
  CheckCircle2,
  CircleDot,
  Circle,
  Sparkles,
  Calendar,
  MessageSquare,
  ChevronRight,
  TrendingUp,
  X,
  Target,
  Users,
  Check
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface Venture {
  id: string;
  name: string;
  stage: string;
  sector: string;
  description: string;
  progress: number;
  nextStep: string;
}

export const VentureLabDashboardScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  // Initial Ventures matching Web
  const [ventures, setVentures] = useState<Venture[]>([
    {
      id: 'v_dairy',
      name: 'DairyConnect',
      stage: 'Validation',
      sector: 'AgriTech',
      description: 'A simple mobile app that helps small dairy farmers track livestock, milk yield and...',
      progress: 80,
      nextStep: 'Define MVP feature scope',
    },
    {
      id: 'v_meditrack',
      name: 'MediTrack Lite',
      stage: 'Development',
      sector: 'HealthTech',
      description: 'Medicine reminders and refill tracking for elderly parents, with alerts for family.',
      progress: 79,
      nextStep: 'Build core feature',
    },
    {
      id: 'v_campuskart',
      name: 'CampusKart',
      stage: 'Ideation',
      sector: 'E-commerce',
      description: 'Peer-to-peer marketplace for used textbooks and hostel essentials on campus.',
      progress: 19,
      nextStep: 'Run problem interviews',
    },
  ]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedVenture, setSelectedVenture] = useState<Venture | null>(null);

  // Form states for Create New Venture
  const [newVentureName, setNewVentureName] = useState('');
  const [newVentureSector, setNewVentureSector] = useState('');
  const [newVentureStage, setNewVentureStage] = useState('Idea');
  const [newVentureDesc, setNewVentureDesc] = useState('');

  const handleCreateVenture = () => {
    if (!newVentureName.trim() || !newVentureDesc.trim()) {
      Alert.alert('Required Fields', 'Please enter a venture name and description.');
      return;
    }

    const created: Venture = {
      id: String(Date.now()),
      name: newVentureName.trim(),
      stage: newVentureStage,
      sector: newVentureSector.trim() || 'General',
      description: newVentureDesc.trim(),
      progress: newVentureStage === 'Idea' ? 20 : 45,
      nextStep: 'Formulate falsifiable hypothesis',
    };

    setVentures([created, ...ventures]);
    setNewVentureName('');
    setNewVentureSector('');
    setNewVentureDesc('');
    setShowCreateModal(false);
    Alert.alert('Venture Created', `${created.name} has been added to your active ventures.`);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top Breadcrumb & Hero matching Web OverviewView */}
        <View style={styles.heroSection}>
          <View style={styles.breadcrumbRow}>
            <Text style={styles.breadcrumbMuted}>StrideNex / VentureLab / </Text>
            <Text style={styles.breadcrumbActive}>Overview</Text>
          </View>
          <Text style={styles.mainTitle}>Welcome back, Aarav 👋</Text>
          <Text style={styles.subTitle}>
            Your founder cockpit — every venture, milestone and next step in one place.
          </Text>

          {/* Action Buttons Matching Web */}
          <View style={styles.heroActionRow}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => {
                const parent = navigation.getParent();
                if (parent) {
                  parent.navigate('ModuleTabs', { screen: 'Discovery' });
                } else {
                  navigation.navigate('Discovery');
                }
              }}
              activeOpacity={0.8}
            >
              <Lightbulb size={16} color="#0F172A" />
              <Text style={styles.secondaryBtnText}>Explore My Ideas</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => setShowCreateModal(true)}
              activeOpacity={0.8}
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.primaryBtnText}>Create New Venture</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 4 Metric KPI Cards Matching Web */}
        <View style={styles.metricsGrid}>
          {/* Active Ventures */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs', { screen: 'My Ventures' });
              } else {
                navigation.navigate('My Ventures');
              }
            }}
            activeOpacity={0.8}
          >
            <View style={styles.metricHeader}>
              <Text style={styles.metricLabel}>Active Ventures</Text>
              <View style={[styles.iconBox, { backgroundColor: '#EEF2FF' }]}>
                <Rocket size={16} color="#3B82F6" />
              </View>
            </View>
            <Text style={styles.metricValue}>3</Text>
            <Text style={styles.metricFoot}>1 archived</Text>
          </TouchableOpacity>

          {/* Ideas Explored */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs', { screen: 'Discovery' });
              } else {
                navigation.navigate('Discovery');
              }
            }}
            activeOpacity={0.8}
          >
            <View style={styles.metricHeader}>
              <Text style={styles.metricLabel}>Ideas Explored</Text>
              <View style={[styles.iconBox, { backgroundColor: '#FAF5FF' }]}>
                <Sparkles size={16} color="#9333EA" />
              </View>
            </View>
            <Text style={styles.metricValue}>4</Text>
            <Text style={styles.metricFoot}>Every venture starts as an idea</Text>
          </TouchableOpacity>

          {/* Completed Milestones */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs', { screen: 'Execution' });
              } else {
                navigation.navigate('Execution');
              }
            }}
            activeOpacity={0.8}
          >
            <View style={styles.metricHeader}>
              <Text style={styles.metricLabel}>Completed Milestones</Text>
              <View style={[styles.iconBox, { backgroundColor: '#F0FDF4' }]}>
                <CheckCircle2 size={16} color="#16A34A" />
              </View>
            </View>
            <Text style={styles.metricValue}>2</Text>
            <Text style={[styles.metricFoot, { color: '#16A34A' }]}>Across active roadmaps</Text>
          </TouchableOpacity>

          {/* Overall Progress */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs', { screen: 'Canvas' });
              } else {
                navigation.navigate('Canvas');
              }
            }}
            activeOpacity={0.8}
          >
            <View style={styles.metricHeader}>
              <Text style={styles.metricLabel}>Overall Progress</Text>
              <View style={[styles.iconBox, { backgroundColor: '#FFF7ED' }]}>
                <Gauge size={16} color="#EA580C" />
              </View>
            </View>
            <Text style={styles.metricValue}>59%</Text>
            <Text style={styles.metricFoot}>Average across active ventures</Text>
          </TouchableOpacity>
        </View>

        {/* Section: My Active Ventures */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My Active Ventures</Text>
            <TouchableOpacity onPress={() => navigation.navigate('My Ventures')}>
              <Text style={styles.sectionLink}>View all</Text>
            </TouchableOpacity>
          </View>

          {ventures.map((venture) => (
            <View key={venture.id} style={styles.ventureCard}>
              <View style={styles.ventureHeader}>
                <Text style={styles.ventureName}>{venture.name}</Text>
                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.stageBadge,
                      venture.stage.toLowerCase().includes('validation')
                        ? styles.stageValidation
                        : styles.stageIdea,
                    ]}
                  >
                    <Text
                      style={[
                        styles.stageBadgeText,
                        venture.stage.toLowerCase().includes('validation')
                          ? styles.stageValidationText
                          : styles.stageIdeaText,
                      ]}
                    >
                      {venture.stage}
                    </Text>
                  </View>
                  <View style={styles.sectorBadge}>
                    <Text style={styles.sectorBadgeText}>{venture.sector}</Text>
                  </View>
                </View>
              </View>

              <Text style={styles.ventureDesc}>{venture.description}</Text>

              {/* Progress Bar */}
              <View style={styles.progressRow}>
                <Text style={styles.progressLabel}>Venture progress</Text>
                <Text style={styles.progressPercent}>{venture.progress}%</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${venture.progress}%` }]} />
              </View>

              {/* Card Footer */}
              <View style={styles.ventureFooter}>
                <Text style={styles.nextStepText} numberOfLines={1}>
                  Next: {venture.nextStep}
                </Text>
                <TouchableOpacity
                  style={styles.openVentureBtn}
                  onPress={() => setSelectedVenture(venture)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.openVentureText}>Open Venture</Text>
                  <ArrowRight size={13} color="#0F172A" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>

        {/* Section: Your Startup Journey */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Your Startup Journey</Text>
          </View>

          <View style={styles.journeyCard}>
            {/* Step 1 */}
            <View style={styles.stepItem}>
              <View style={styles.stepIconCol}>
                <View style={[styles.stepCircle, styles.stepCompletedCircle]}>
                  <Check size={14} color="#16A34A" strokeWidth={3} />
                </View>
                <View style={styles.stepLine} />
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Discover Your Idea</Text>
                <Text style={styles.stepStatusCompleted}>Completed</Text>
              </View>
            </View>

            {/* Step 2 */}
            <View style={styles.stepItem}>
              <View style={styles.stepIconCol}>
                <View style={[styles.stepCircle, styles.stepCompletedCircle]}>
                  <Check size={14} color="#16A34A" strokeWidth={3} />
                </View>
                <View style={styles.stepLine} />
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Define Your Business Model</Text>
                <Text style={styles.stepStatusCompleted}>Completed</Text>
              </View>
            </View>

            {/* Step 3 */}
            <View style={styles.stepItem}>
              <View style={styles.stepIconCol}>
                <View style={[styles.stepCircle, styles.stepProgressCircle]}>
                  <CircleDot size={14} color="#EA580C" strokeWidth={3} />
                </View>
                <View style={styles.stepLine} />
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Understand Your Market</Text>
                <Text style={styles.stepStatusProgress}>In progress</Text>
              </View>
            </View>

            {/* Step 4 */}
            <View style={styles.stepItem}>
              <View style={styles.stepIconCol}>
                <View style={[styles.stepCircle, styles.stepUpcomingCircle]}>
                  <Circle size={10} color="#CBD5E1" />
                </View>
                <View style={styles.stepLine} />
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Validate Your Idea</Text>
                <Text style={styles.stepStatusUpcoming}>Upcoming</Text>
              </View>
            </View>

            {/* Step 5 */}
            <View style={styles.stepItem}>
              <View style={styles.stepIconCol}>
                <View style={[styles.stepCircle, styles.stepUpcomingCircle]}>
                  <Circle size={10} color="#CBD5E1" />
                </View>
                <View style={styles.stepLine} />
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Plan Your Finances</Text>
                <Text style={styles.stepStatusUpcoming}>Upcoming</Text>
              </View>
            </View>

            {/* Step 6 */}
            <View style={styles.stepItem}>
              <View style={styles.stepIconCol}>
                <View style={[styles.stepCircle, styles.stepUpcomingCircle]}>
                  <Circle size={10} color="#CBD5E1" />
                </View>
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Launch & Execute</Text>
                <Text style={styles.stepStatusUpcoming}>Upcoming</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Section: AI Recommendations */}
        <View style={styles.sectionContainer}>
          <View style={styles.recommendationCard}>
            <View style={styles.recommendationHeader}>
              <Sparkles size={18} color="#EA580C" />
              <Text style={styles.recommendationTitle}>AI Recommendations</Text>
            </View>

            <View style={styles.recList}>
              <TouchableOpacity
                style={styles.recItem}
                onPress={() => navigation.navigate('Validation Lab', { tab: 'interviews' })}
              >
                <Sparkles size={14} color="#EA580C" />
                <Text style={styles.recText}>Interview at least 10 potential customers</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.recItem}
                onPress={() => navigation.navigate('Market Intelligence', { tab: 'competitors' })}
              >
                <Sparkles size={14} color="#EA580C" />
                <Text style={styles.recText}>Identify your top three competitors</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.recItem}
                onPress={() => navigation.navigate('Validation Lab', { tab: 'hypotheses' })}
              >
                <Sparkles size={14} color="#EA580C" />
                <Text style={styles.recText}>Validate the biggest customer pain point</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.recItem}
                onPress={() => navigation.navigate('Financial Planner', { tab: 'revenue' })}
              >
                <Sparkles size={14} color="#EA580C" />
                <Text style={styles.recText}>Review your pricing assumptions</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.recFooterLink}
              onPress={() => navigation.navigate('AI Co-pilot')}
            >
              <Text style={styles.recLinkText}>View All Recommendations →</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2-Column Row: Recent Activities & Upcoming Milestones */}
        <View style={styles.twoColContainer}>
          {/* Recent Activities */}
          <View style={styles.halfCard}>
            <Text style={styles.cardHeaderTitle}>Recent Activities</Text>
            <View style={styles.activityList}>
              <View style={styles.activityItem}>
                <CheckCircle2 size={15} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityText}>Business Model Canvas updated</Text>
                  <Text style={styles.activityTime}>2h ago</Text>
                </View>
              </View>

              <View style={styles.activityItem}>
                <MessageSquare size={15} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityText}>Mentor feedback received on DairyConnect</Text>
                  <Text style={styles.activityTime}>Yesterday</Text>
                </View>
              </View>

              <View style={styles.activityItem}>
                <FlaskConical size={15} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityText}>Customer interview experiment started</Text>
                  <Text style={styles.activityTime}>3 days ago</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Upcoming Milestones */}
          <View style={styles.halfCard}>
            <Text style={styles.cardHeaderTitle}>Upcoming Milestones</Text>
            <View style={styles.activityList}>
              <View style={styles.activityItem}>
                <Calendar size={15} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityText}>Complete farmer interviews</Text>
                  <Text style={styles.activityTime}>18 Jun</Text>
                </View>
              </View>

              <View style={styles.activityItem}>
                <Calendar size={15} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityText}>Finalize customer segments</Text>
                  <Text style={styles.activityTime}>20 Jun</Text>
                </View>
              </View>

              <View style={styles.activityItem}>
                <Calendar size={15} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityText}>Prepare MVP feature list</Text>
                  <Text style={styles.activityTime}>25 Jun</Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* 2-Column Row: Mentor Suggestions & Venture Readiness Snapshot */}
        <View style={styles.twoColContainer}>
          {/* Mentor Suggestions */}
          <View style={styles.halfCard}>
            <Text style={styles.cardHeaderTitle}>Mentor Suggestions</Text>

            <View style={styles.mentorRow}>
              <View style={[styles.mentorAvatar, { backgroundColor: '#FFEDD5' }]}>
                <Text style={[styles.mentorAvatarText, { color: '#EA580C' }]}>SK</Text>
              </View>
              <View style={styles.mentorInfo}>
                <Text style={styles.mentorName}>Dr. Sanya Kapoor</Text>
                <Text style={styles.mentorRole}>AgriTech strategy · 12 years experience</Text>
              </View>
            </View>

            <View style={styles.mentorRow}>
              <View style={[styles.mentorAvatar, { backgroundColor: '#DCFCE7' }]}>
                <Text style={[styles.mentorAvatarText, { color: '#16A34A' }]}>RV</Text>
              </View>
              <View style={styles.mentorInfo}>
                <Text style={styles.mentorName}>Rohan Verma</Text>
                <Text style={styles.mentorRole}>Product validation · Startup mentor</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.cardActionLink}
              onPress={() => navigation.navigate('Team & Mentors')}
            >
              <Text style={styles.actionLinkText}>Explore mentors →</Text>
            </TouchableOpacity>
          </View>

          {/* Venture Readiness Snapshot */}
          <View style={styles.halfCard}>
            <Text style={styles.cardHeaderTitle}>Venture Readiness Snapshot</Text>
            <View style={styles.snapshotScoreRow}>
              <Text style={styles.snapshotScoreBig}>68</Text>
              <Text style={styles.snapshotScoreMax}>/ 100</Text>
            </View>
            <Text style={styles.snapshotDesc}>
              Current venture readiness based on available evidence, not a probability of success.
            </Text>

            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: '68%' }]} />
            </View>

            <Text style={styles.opportunityText}>
              Biggest opportunity: <Text style={{ fontWeight: '700', color: '#0F172A' }}>strengthen customer validation.</Text>
            </Text>

            <TouchableOpacity
              style={styles.cardActionLink}
              onPress={() => navigation.navigate('Venture Assessment')}
            >
              <Text style={styles.actionLinkText}>View assessment →</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Venture Detail Modal */}
      <Modal visible={!!selectedVenture} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{selectedVenture?.name}</Text>
                <Text style={styles.modalSub}>{selectedVenture?.sector} · {selectedVenture?.stage}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedVenture(null)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }}>
              <Text style={styles.modalSectionLabel}>About Venture</Text>
              <Text style={styles.modalDesc}>{selectedVenture?.description}</Text>

              <Text style={[styles.modalSectionLabel, { marginTop: 14 }]}>Next Action Item</Text>
              <View style={styles.actionPlanItem}>
                <CheckCircle2 size={16} color="#EA580C" />
                <Text style={styles.actionPlanText}>{selectedVenture?.nextStep}</Text>
              </View>

              <Text style={[styles.modalSectionLabel, { marginTop: 14 }]}>Quick Navigation</Text>
              <View style={{ gap: 8, marginTop: 4 }}>
                <TouchableOpacity
                  style={styles.quickNavBtn}
                  onPress={() => {
                    setSelectedVenture(null);
                    navigation.navigate('Business Model Canvas');
                  }}
                >
                  <Text style={styles.quickNavBtnText}>Open Business Model Canvas →</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.quickNavBtn}
                  onPress={() => {
                    setSelectedVenture(null);
                    navigation.navigate('Validation Lab');
                  }}
                >
                  <Text style={styles.quickNavBtnText}>Open Validation Lab →</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.quickNavBtn}
                  onPress={() => {
                    setSelectedVenture(null);
                    navigation.navigate('Market Intelligence');
                  }}
                >
                  <Text style={styles.quickNavBtnText}>Open Market Intelligence →</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={() => setSelectedVenture(null)}
            >
              <Text style={styles.submitBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Create New Venture Modal */}
      <Modal visible={showCreateModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create New Venture</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="Venture Name (e.g. CleanWater IoT)"
              placeholderTextColor="#94A3B8"
              value={newVentureName}
              onChangeText={setNewVentureName}
            />

            <TextInput
              style={styles.modalInput}
              placeholder="Industry Sector (e.g. AgriTech, EdTech, Health)"
              placeholderTextColor="#94A3B8"
              value={newVentureSector}
              onChangeText={setNewVentureSector}
            />

            <View style={styles.stageSelectRow}>
              {['Idea', 'Validation', 'MVP'].map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[
                    styles.stageBtn,
                    newVentureStage === st && styles.stageBtnActive,
                  ]}
                  onPress={() => setNewVentureStage(st)}
                >
                  <Text
                    style={[
                      styles.stageBtnText,
                      newVentureStage === st && styles.stageBtnTextActive,
                    ]}
                  >
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Brief description of the customer problem and solution..."
              placeholderTextColor="#94A3B8"
              multiline
              value={newVentureDesc}
              onChangeText={setNewVentureDesc}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowCreateModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleCreateVenture}
              >
                <Text style={styles.submitBtnText}>Create Venture</Text>
              </TouchableOpacity>
            </View>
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
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 40,
  },
  heroSection: {
    marginBottom: 20,
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  breadcrumbMuted: {
    fontSize: 12,
    color: '#94A3B8',
  },
  breadcrumbActive: {
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '700',
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subTitle: {
    fontSize: 13,
    color: '#475569',
    marginTop: 4,
    lineHeight: 18,
  },
  heroActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF6B00',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  secondaryBtnText: {
    color: '#1E293B',
    fontSize: 13,
    fontWeight: '600',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  metricCard: {
    width: (SCREEN_WIDTH - 44) / 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    flex: 1,
    marginRight: 4,
  },
  iconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  metricFoot: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
  },
  sectionContainer: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionLink: {
    fontSize: 13,
    color: '#2563EB',
    fontWeight: '600',
  },
  ventureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
  },
  ventureHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ventureName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stageBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stageValidation: {
    backgroundColor: '#FFEDD5',
  },
  stageValidationText: {
    color: '#C2410C',
    fontSize: 11,
    fontWeight: '700',
  },
  stageIdea: {
    backgroundColor: '#FEF3C7',
  },
  stageIdeaText: {
    color: '#D97706',
    fontSize: 11,
    fontWeight: '700',
  },
  stageBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sectorBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sectorBadgeText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
  },
  ventureDesc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 12,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#1E3A8A',
    borderRadius: 3,
  },
  ventureFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  nextStepText: {
    fontSize: 12,
    color: '#64748B',
    flex: 1,
    marginRight: 8,
  },
  openVentureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  openVentureText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  journeyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepIconCol: {
    alignItems: 'center',
    width: 24,
    marginRight: 12,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCompletedCircle: {
    backgroundColor: '#DCFCE7',
  },
  stepProgressCircle: {
    backgroundColor: '#FFEDD5',
  },
  stepUpcomingCircle: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
  stepLine: {
    width: 2,
    height: 32,
    backgroundColor: '#E2E8F0',
    marginVertical: 2,
  },
  stepContent: {
    flex: 1,
    paddingBottom: 20,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  stepStatusCompleted: {
    fontSize: 12,
    color: '#16A34A',
    fontWeight: '600',
    marginTop: 2,
  },
  stepStatusProgress: {
    fontSize: 12,
    color: '#EA580C',
    fontWeight: '600',
    marginTop: 2,
  },
  stepStatusUpcoming: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
    marginTop: 2,
  },
  recommendationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  recommendationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  recommendationTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  recList: {
    gap: 10,
    marginBottom: 14,
  },
  recItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  recText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '500',
    flex: 1,
  },
  recFooterLink: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  recLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563EB',
  },
  twoColContainer: {
    gap: 12,
    marginBottom: 20,
  },
  halfCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  cardHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  activityList: {
    gap: 12,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  activityText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  activityTime: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  mentorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  mentorAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mentorAvatarText: {
    fontSize: 13,
    fontWeight: '800',
  },
  mentorInfo: {
    flex: 1,
  },
  mentorName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  mentorRole: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  cardActionLink: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginTop: 4,
  },
  actionLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  snapshotScoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginBottom: 4,
  },
  snapshotScoreBig: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1E3A8A',
  },
  snapshotScoreMax: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94A3B8',
  },
  snapshotDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
    marginBottom: 10,
  },
  opportunityText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 420,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  modalSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  modalDesc: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  actionPlanItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF7ED',
    padding: 10,
    borderRadius: 8,
  },
  actionPlanText: {
    fontSize: 13,
    color: '#9A3412',
    fontWeight: '600',
  },
  quickNavBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    borderRadius: 8,
  },
  quickNavBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 12,
  },
  stageSelectRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  stageBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  stageBtnActive: {
    backgroundColor: '#FFF7ED',
    borderColor: '#EA580C',
  },
  stageBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  stageBtnTextActive: {
    color: '#EA580C',
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  submitBtn: {
    backgroundColor: '#1E293B',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
