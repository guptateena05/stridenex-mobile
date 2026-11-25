import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  Lightbulb,
  ArrowRight,
  Check,
  X,
  Layers,
  ChevronRight,
  ChevronLeft,
  Sparkles
} from 'lucide-react-native';

const DISCOVERY_STEPS = [
  { step: 0, title: "Raw Idea", subtitle: "What problem do you want to solve?", hint: "Write a plain sentence about the problem you noticed.", placeholder: "Small dairy farmers lose money because they track livestock records and vaccination dates on paper." },
  { step: 1, title: "Customer Segments", subtitle: "Who would be the first people to use your product?", hint: "Be specific. Picture one real person.", placeholder: "Smallholder dairy farmers with 5-20 cattle" },
  { step: 2, title: "Value Propositions", subtitle: "What changes for them once they use your solution?", hint: "Describe the outcome, not the feature list.", placeholder: "Never miss a vaccination date again, higher milk yields" },
  { step: 3, title: "Channels", subtitle: "Where will your first customers hear about you?", hint: "Think about where they already spend time.", placeholder: "Village dairy cooperative meetings, WhatsApp groups" },
  { step: 4, title: "Customer Relationships", subtitle: "How will you keep them coming back?", hint: "Retention beats acquisition for an early venture.", placeholder: "Weekly SMS reminders with a local helpline" },
  { step: 5, title: "Revenue Streams", subtitle: "How will this venture make money?", hint: "Subscriptions, fees, transactions, or commissions?", placeholder: "Rs. 99/month per farmer or cooperative group licensing" },
  { step: 6, title: "Key Resources", subtitle: "What assets must you have to deliver value?", hint: "Tech, physical equipment, data, or domain talent.", placeholder: "Mobile application, vet knowledge base, cloud backend" },
  { step: 7, title: "Key Activities", subtitle: "What must you do exceptionally well every week?", hint: "Production, problem-solving, platform maintenance.", placeholder: "Update animal records, send vaccination alerts, run onboarding" },
  { step: 8, title: "Key Partnerships", subtitle: "Who are the allies who make this model work?", hint: "Suppliers, institutions, distributors.", placeholder: "Local dairy cooperatives, veterinary clinics, feed suppliers" },
  { step: 9, title: "Cost Structure", subtitle: "What are your largest recurring expenses?", hint: "Servers, salaries, marketing, travel.", placeholder: "App development, cloud hosting, field agent travel" },
  { step: 10, title: "Finish & Build Canvas", subtitle: "Ready to assemble your testable model?", hint: "All 9 blocks are populated. Generate canvas now.", placeholder: "Ready to view full 9-block Business Model Canvas!" },
];

export const IdeaDiscoveryScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  const [activeTab, setActiveTab] = useState<'guided' | 'canvas'>(
    route?.params?.tab === 'canvas' ? 'canvas' : 'guided'
  );

  useEffect(() => {
    if (route?.params?.tab === 'canvas') {
      setActiveTab('canvas');
    } else if (route?.params?.tab === 'guided') {
      setActiveTab('guided');
    }
  }, [route?.params?.tab]);

  // Guided wizard state matching Web DiscoveryWizard
  const [wizardOpen, setWizardOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [stepInputs, setStepInputs] = useState<Record<number, string>>({
    0: "Small dairy farmers lose money because they track livestock records, milk production, and vaccination dates manually on paper.",
    1: "Small dairy farmers with 5-20 cattle; Village cooperative members",
    2: "Automated vaccination reminders, simplified milk record tracking, yield optimization",
    3: "Dairy cooperatives, local vet visits, village WhatsApp communities",
    4: "Personal onboarding, WhatsApp assistance, weekly reminders",
    5: "Subscription tier Rs 99/month, bulk cooperative licenses",
    6: "Mobile Android application, veterinary database, AWS cloud server",
    7: "Develop animal records software, send timely vaccination alerts",
    8: "Local dairy cooperatives, veterinary clinics, animal feed vendors",
    9: "Server hosting, customer support line, regional field marketing",
    10: "Complete and ready for canvas generation",
  });

  // Calculate clarity % matching Web: Math.round(((rawIdea > 10 ? 1 : 0) + filledBlocks) * 10)
  const filledSteps = Object.values(stepInputs).filter(v => v.trim().length > 0).length;
  const clarityScore = Math.min(100, Math.round((filledSteps / 11) * 100));

  const openWizardAt = (stepNum: number) => {
    setActiveStep(stepNum);
    setWizardOpen(true);
  };

  const buildCanvas = () => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('ModuleTabs', { screen: 'Canvas' });
    } else {
      navigation.navigate('Canvas');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Breadcrumb matching Web */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs');
              } else {
                navigation.navigate('ModuleTabs');
              }
            }}
          >
            <ChevronLeft size={16} color="#0F172A" />
            <Text style={styles.backBtnText}>Back to StrideNex</Text>
          </TouchableOpacity>

          <View style={styles.breadcrumbPath}>
            <Text style={styles.breadcrumbMuted}>StrideNex / VentureLab / </Text>
            <Text style={styles.breadcrumbActive}>Idea Discovery</Text>
          </View>
        </View>

        {/* Page Header matching Web */}
        <View style={styles.pageHeader}>
          <View style={styles.pageHeaderLeft}>
            <Text style={styles.pageTitle}>Discover Your Startup Idea</Text>
            <Text style={styles.pageSubtitle}>
              Turn a raw thought into a Business Model Canvas — one focused question at a time.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.primaryAccentBtn}
            onPress={() => openWizardAt(0)}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryAccentBtnText}>
              {clarityScore > 0 ? "Continue discovery" : "Start guided discovery"}
            </Text>
            <ArrowRight size={15} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* View Switcher: Guided Path vs Live Canvas Preview */}
        <View style={styles.tabSwitcher}>
          <TouchableOpacity
            style={[styles.tabSwitcherBtn, activeTab === 'guided' && styles.tabSwitcherBtnActive]}
            onPress={() => setActiveTab('guided')}
          >
            <Lightbulb size={15} color={activeTab === 'guided' ? '#0F0FBD' : '#64748B'} />
            <Text style={[styles.tabSwitcherText, activeTab === 'guided' && styles.tabSwitcherTextActive]}>
              Your Guided Path
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabSwitcherBtn, activeTab === 'canvas' && styles.tabSwitcherBtnActive]}
            onPress={() => setActiveTab('canvas')}
          >
            <Layers size={15} color={activeTab === 'canvas' ? '#0F0FBD' : '#64748B'} />
            <Text style={[styles.tabSwitcherText, activeTab === 'canvas' && styles.tabSwitcherTextActive]}>
              Live Canvas Preview
            </Text>
          </TouchableOpacity>
        </View>

        {/* TAB 1: GUIDED PATH (Web 11-step list) */}
        {activeTab === 'guided' && (
          <View style={styles.cardContainer}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardHeaderTitle}>Your guided path</Text>
                <Text style={styles.cardHeaderSub}>Eleven short pages take you from a raw thought to a complete canvas.</Text>
              </View>
              <View style={styles.clarityBadge}>
                <Text style={styles.clarityBadgeText}>{clarityScore}% clarity</Text>
              </View>
            </View>

            <View style={styles.stepList}>
              {DISCOVERY_STEPS.map((s) => {
                const isDone = !!stepInputs[s.step]?.trim();
                const count = s.step >= 1 && s.step <= 9 ? (isDone ? 3 : 0) : null;

                return (
                  <TouchableOpacity
                    key={s.step}
                    style={styles.stepItem}
                    onPress={() => openWizardAt(s.step)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.stepBadge, isDone ? styles.stepBadgeDone : styles.stepBadgeActive]}>
                      {isDone ? (
                        <Check size={14} color="#FFFFFF" strokeWidth={3} />
                      ) : (
                        <Text style={styles.stepBadgeNum}>{s.step}</Text>
                      )}
                    </View>

                    <View style={styles.stepInfo}>
                      <Text style={styles.stepTitle}>
                        <Text style={{ fontWeight: '800' }}>
                          {s.step === 0 ? "Start" : s.step === 10 ? "Finish" : `Step ${s.step}`}
                        </Text>
                        {' · '}{s.title}
                      </Text>
                      <Text style={styles.stepSubtitle} numberOfLines={1}>
                        {s.subtitle}
                      </Text>
                    </View>

                    {count !== null && (
                      <View style={styles.itemCountBadge}>
                        <Text style={styles.itemCountText}>{count}</Text>
                      </View>
                    )}

                    <ChevronRight size={16} color="#94A3B8" />
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.buildCanvasActionBtn}
              onPress={buildCanvas}
              activeOpacity={0.8}
            >
              <Text style={styles.buildCanvasActionText}>Build Your Business Model Canvas →</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 2: LIVE CANVAS PREVIEW matching Web */}
        {activeTab === 'canvas' && (
          <View style={styles.cardContainer}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardHeaderTitle}>Live Canvas Preview</Text>
                <Text style={styles.cardHeaderSub}>Watch your business model blocks take shape as you discover.</Text>
              </View>
              <View style={styles.clarityBadge}>
                <Text style={styles.clarityBadgeText}>{clarityScore}% clarity</Text>
              </View>
            </View>

            <View style={styles.canvasGridContainer}>
              {DISCOVERY_STEPS.filter(s => s.step >= 1 && s.step <= 9).map((s) => {
                const answer = stepInputs[s.step] || '';
                const hasInput = !!answer.trim();

                return (
                  <TouchableOpacity
                    key={s.step}
                    style={[styles.canvasBlockCell, hasInput && styles.canvasBlockCellActive]}
                    onPress={() => openWizardAt(s.step)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.blockCellHeader}>
                      <View style={styles.blockCellNumCircle}>
                        <Text style={styles.blockCellNumText}>{s.step}</Text>
                      </View>
                      <Text style={styles.blockCellTitle} numberOfLines={1}>{s.title}</Text>
                    </View>
                    <Text style={styles.blockCellContent} numberOfLines={3}>
                      {hasInput ? answer : "No items yet. Tap to answer question."}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.buildCanvasActionBtn}
              onPress={buildCanvas}
              activeOpacity={0.8}
            >
              <Text style={styles.buildCanvasActionText}>Open Full Canvas →</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* DISCOVERY WIZARD MODAL matching Web DiscoveryWizard */}
      <Modal visible={wizardOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.wizardModalCard}>
            <View style={styles.wizardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.wizardStepTag}>
                  STEP {activeStep + 1} OF 11 · {DISCOVERY_STEPS[activeStep]?.title.toUpperCase()}
                </Text>
                <Text style={styles.wizardQuestion}>{DISCOVERY_STEPS[activeStep]?.subtitle}</Text>
              </View>
              <TouchableOpacity onPress={() => setWizardOpen(false)} style={{ padding: 4 }}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.wizardHintBox}>
              <Lightbulb size={14} color="#EA580C" style={{ marginTop: 2 }} />
              <Text style={styles.wizardHintText}>{DISCOVERY_STEPS[activeStep]?.hint}</Text>
            </View>

            <TextInput
              style={styles.wizardTextInput}
              multiline
              numberOfLines={4}
              placeholder={DISCOVERY_STEPS[activeStep]?.placeholder}
              placeholderTextColor="#94A3B8"
              value={stepInputs[activeStep] || ''}
              onChangeText={(text) => setStepInputs({ ...stepInputs, [activeStep]: text })}
            />

            <View style={styles.wizardFooter}>
              {activeStep > 0 && (
                <TouchableOpacity
                  style={styles.wizardBackBtn}
                  onPress={() => setActiveStep(activeStep - 1)}
                >
                  <Text style={styles.wizardBackBtnText}>Back</Text>
                </TouchableOpacity>
              )}
              <View style={{ flex: 1 }} />
              <TouchableOpacity
                style={styles.wizardNextBtn}
                onPress={() => {
                  if (activeStep < 10) {
                    setActiveStep(activeStep + 1);
                  } else {
                    setWizardOpen(false);
                    Alert.alert('Discovery Complete!', 'Your answers have been mapped to your Business Model Canvas.', [
                      { text: 'View Canvas', onPress: buildCanvas },
                      { text: 'OK' }
                    ]);
                  }
                }}
              >
                <Text style={styles.wizardNextBtnText}>
                  {activeStep === 10 ? "Finish & Build Canvas" : "Next Step →"}
                </Text>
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  topBar: {
    marginBottom: 14,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  breadcrumbPath: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breadcrumbMuted: {
    fontSize: 12,
    color: '#64748B',
  },
  breadcrumbActive: {
    fontSize: 12,
    color: '#0F172A',
    fontWeight: '700',
  },
  pageHeader: {
    marginBottom: 16,
  },
  pageHeaderLeft: {
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 18,
  },
  primaryAccentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF6B00',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  primaryAccentBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 4,
    marginBottom: 16,
  },
  tabSwitcherBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
  },
  tabSwitcherBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabSwitcherText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabSwitcherTextActive: {
    color: '#0F0FBD',
    fontWeight: '700',
  },
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cardHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardHeaderSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    maxWidth: 240,
  },
  clarityBadge: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  clarityBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#C2410C',
  },
  stepList: {
    gap: 4,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    marginVertical: 2,
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeDone: {
    backgroundColor: '#16A34A',
  },
  stepBadgeActive: {
    backgroundColor: '#FF6B00',
  },
  stepBadgeNum: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  stepInfo: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 13,
    color: '#0F172A',
  },
  stepSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  itemCountBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  itemCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  buildCanvasActionBtn: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 14,
  },
  buildCanvasActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F0FBD',
  },
  canvasGridContainer: {
    gap: 10,
  },
  canvasBlockCell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  canvasBlockCellActive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
  },
  blockCellHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  blockCellNumCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockCellNumText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F0FBD',
  },
  blockCellTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  blockCellContent: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  wizardModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 420,
  },
  wizardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  wizardStepTag: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F0FBD',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  wizardQuestion: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
  },
  wizardHintBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FFF7ED',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  wizardHintText: {
    fontSize: 12,
    color: '#C2410C',
    flex: 1,
    lineHeight: 16,
  },
  wizardTextInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 12,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    minHeight: 90,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  wizardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wizardBackBtn: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  wizardBackBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  wizardNextBtn: {
    backgroundColor: '#0F0FBD',
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 8,
  },
  wizardNextBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
