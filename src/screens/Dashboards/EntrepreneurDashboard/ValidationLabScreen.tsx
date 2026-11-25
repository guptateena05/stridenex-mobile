import React, { useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  FlaskConical,
  MessageSquare,
  CheckCircle2,
  CircleDot,
  Plus,
  X,
  Target,
  Sparkles,
  Calendar,
  ThumbsUp,
  AlertTriangle
} from 'lucide-react-native';

export const ValidationLabScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const initialTab = route?.params?.tab || 'experiments';
  const [activeTab, setActiveTab] = useState<'hypotheses' | 'interviews' | 'experiments'>(
    initialTab === 'hypotheses' ? 'hypotheses' : initialTab === 'interviews' ? 'interviews' : 'experiments'
  );

  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  // Sample data
  const [hypotheses, setHypotheses] = useState([
    {
      id: '1',
      type: 'Desirability',
      statement: 'Smallholder farmers are willing to pay Rs. 350/mo for a chilling can if it guarantees zero milk curdling deductions.',
      evidenceScore: 'Strong Evidence',
      status: 'Validated',
      statusColor: '#16A34A',
      evidenceDetails: '16 out of 18 interviewed farmers confirmed willingness to pay deposit.',
    },
    {
      id: '2',
      type: 'Feasibility',
      statement: 'Peltier cooling can sustain < 4°C in a 42°C ambient Gujarat summer using a 100W foldable solar panel.',
      evidenceScore: 'Testing in Progress',
      status: 'In Progress',
      statusColor: '#EA580C',
      evidenceDetails: 'Field prototype bench test #4 achieved 3.8°C with 6-hour thermal insulation.',
    },
    {
      id: '3',
      type: 'Viability',
      statement: 'Private dairy unions will integrate our API for direct milk intake payments without asking for custom hardware.',
      evidenceScore: 'Pending Test',
      status: 'Unvalidated',
      statusColor: '#64748B',
      evidenceDetails: 'Scheduled meeting with Amul district procurement GM on June 22.',
    },
  ]);

  const [interviews, setInterviews] = useState([
    {
      id: '1',
      interviewee: 'Devji Bhai Rabari',
      location: 'Kheda District, Gujarat (11 cows)',
      date: '16 Jun 2026',
      keyQuote: '"Last summer my evening milk got rejected twice because the collection truck was 3 hours late. I lost Rs. 4,200 in one week."',
      sentiment: 'Highly Painful / Immediate Need',
      takeaway: 'Evening milking cycle (6 PM) is the highest risk window for spoilage.',
    },
    {
      id: '2',
      interviewee: 'Sunita Meena',
      location: 'Alwar Cluster, Rajasthan (6 cows)',
      date: '14 Jun 2026',
      keyQuote: '"If your chiller works on solar and doesn’t need diesel, my husband will gladly sign up."',
      sentiment: 'Very Positive',
      takeaway: 'Electricity outages last up to 8 hours daily; solar battery backup is mandatory.',
    },
  ]);

  const [experiments, setExperiments] = useState([
    {
      id: '1',
      title: 'Farmer Intent Smoke Test (WhatsApp Survey & Deposit Demo)',
      status: 'Active',
      metricTarget: 'Target: > 40% conversion of 30 surveyed farmers',
      currentResult: 'Current: 14/20 farmers deposited Rs. 500 refundable token (70% conversion)',
      deadline: 'Ends 25 Jun',
    },
    {
      id: '2',
      title: 'Cold Storage Latency & Bacterial Growth Assay',
      status: 'Passed',
      metricTarget: 'Target: Methylene Blue Reduction Test (MBRT) > 4.5 hours',
      currentResult: 'Achieved 5.2 hours MBRT; classified as Grade-A export milk',
      deadline: 'Completed 12 Jun',
    },
  ]);

  const handleCreate = () => {
    if (!newTitle.trim()) {
      Alert.alert('Required', 'Please enter a title');
      return;
    }
    if (activeTab === 'hypotheses') {
      setHypotheses([
        ...hypotheses,
        {
          id: Date.now().toString(),
          type: 'Desirability',
          statement: newTitle,
          evidenceScore: 'Newly Added',
          status: 'In Progress',
          statusColor: '#EA580C',
          evidenceDetails: newDesc || 'Hypothesis created for validation testing.',
        },
      ]);
    } else if (activeTab === 'interviews') {
      setInterviews([
        ...interviews,
        {
          id: Date.now().toString(),
          interviewee: newTitle,
          location: 'Field Interview',
          date: 'Today',
          keyQuote: newDesc || 'Customer feedback captured.',
          sentiment: 'Validated',
          takeaway: 'Key insight added.',
        },
      ]);
    } else {
      setExperiments([
        ...experiments,
        {
          id: Date.now().toString(),
          title: newTitle,
          status: 'Active',
          metricTarget: newDesc || 'Metric threshold defined',
          currentResult: 'Data collection ongoing',
          deadline: 'In 14 days',
        },
      ]);
    }
    setNewTitle('');
    setNewDesc('');
    setShowAddModal(false);
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {/* Top Sub-tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'hypotheses' && styles.tabBtnActive]}
          onPress={() => setActiveTab('hypotheses')}
        >
          <Target size={16} color={activeTab === 'hypotheses' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'hypotheses' && styles.tabTextActive]}>
            Hypotheses
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'interviews' && styles.tabBtnActive]}
          onPress={() => setActiveTab('interviews')}
        >
          <MessageSquare size={16} color={activeTab === 'interviews' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'interviews' && styles.tabTextActive]}>
            Customer Interviews
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'experiments' && styles.tabBtnActive]}
          onPress={() => setActiveTab('experiments')}
        >
          <FlaskConical size={16} color={activeTab === 'experiments' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'experiments' && styles.tabTextActive]}>
            Experiments
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Hero */}
        <View style={styles.heroBox}>
          <View style={styles.heroTextCol}>
            <Text style={styles.heroTitle}>Validation Lab</Text>
            <Text style={styles.heroSub}>
              Falsifiable tests, customer interviews, and rigorous empirical evidence.
            </Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
            <Plus size={18} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {/* TAB 1: HYPOTHESES */}
        {activeTab === 'hypotheses' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Critical Assumptions ({hypotheses.length})</Text>
              <Text style={styles.sectionSub}>Ranked by risk and evidence level</Text>
            </View>

            {hypotheses.map((h) => (
              <View key={h.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.badgePill}>
                    <Text style={styles.badgePillText}>{h.type}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: h.statusColor + '15' }]}>
                    <Text style={[styles.statusBadgeText, { color: h.statusColor }]}>{h.status}</Text>
                  </View>
                </View>

                <Text style={styles.statementText}>"{h.statement}"</Text>

                <View style={styles.evidenceBox}>
                  <Text style={styles.evidenceLabel}>Evidence: {h.evidenceScore}</Text>
                  <Text style={styles.evidenceDetails}>{h.evidenceDetails}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* TAB 2: INTERVIEWS */}
        {activeTab === 'interviews' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Customer Interview Logs ({interviews.length})</Text>
              <Text style={styles.sectionSub}>Verbatim quotes and insights from field discovery</Text>
            </View>

            {interviews.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.interviewee}>{item.interviewee}</Text>
                  <Text style={styles.interviewDate}>{item.date}</Text>
                </View>

                <Text style={styles.locationText}>{item.location}</Text>

                <View style={styles.quoteBox}>
                  <Text style={styles.quoteText}>{item.keyQuote}</Text>
                </View>

                <View style={styles.takeawayBox}>
                  <Text style={styles.takeawayLabel}>💡 Core Takeaway:</Text>
                  <Text style={styles.takeawayText}>{item.takeaway}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* TAB 3: EXPERIMENTS */}
        {activeTab === 'experiments' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Active Experiments ({experiments.length})</Text>
              <Text style={styles.sectionSub}>Testing hypotheses with quantitative thresholds</Text>
            </View>

            {experiments.map((exp) => (
              <View key={exp.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.expTitle}>{exp.title}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: exp.status === 'Passed' ? '#DCFCE7' : '#FFF7ED' }]}>
                    <Text style={[styles.statusBadgeText, { color: exp.status === 'Passed' ? '#16A34A' : '#EA580C' }]}>
                      {exp.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.metricBox}>
                  <Text style={styles.metricTarget}>{exp.metricTarget}</Text>
                  <Text style={styles.currentResult}>{exp.currentResult}</Text>
                </View>

                <View style={styles.expFooter}>
                  <Calendar size={13} color="#94A3B8" />
                  <Text style={styles.expDeadline}>{exp.deadline}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Add Modal */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {activeTab === 'hypotheses'
                  ? 'Add Hypothesis'
                  : activeTab === 'interviews'
                  ? 'Log Customer Interview'
                  : 'Create Experiment'}
              </Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Title / Target..."
              placeholderTextColor="#94A3B8"
              value={newTitle}
              onChangeText={setNewTitle}
            />

            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Details / Metric / Quote..."
              placeholderTextColor="#94A3B8"
              multiline
              value={newDesc}
              onChangeText={setNewDesc}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowAddModal(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreate}>
                <Text style={styles.submitBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  heroBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  heroTextCol: {
    flex: 1,
    marginRight: 10,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  heroSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
    lineHeight: 17,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EA580C',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgePill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgePillText: {
    color: '#2563EB',
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statementText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    lineHeight: 20,
    marginBottom: 10,
  },
  evidenceBox: {
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#3B82F6',
  },
  evidenceLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3B82F6',
    textTransform: 'uppercase',
  },
  evidenceDetails: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
    lineHeight: 17,
  },
  interviewee: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  interviewDate: {
    fontSize: 11,
    color: '#94A3B8',
  },
  locationText: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 8,
  },
  quoteBox: {
    backgroundColor: '#FFFBEB',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
    marginBottom: 8,
  },
  quoteText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#78350F',
    lineHeight: 18,
  },
  takeawayBox: {
    marginTop: 4,
  },
  takeawayLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  takeawayText: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  expTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    marginRight: 8,
  },
  metricBox: {
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    marginVertical: 8,
  },
  metricTarget: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  currentResult: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803D',
    marginTop: 3,
  },
  expFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  expDeadline: {
    fontSize: 11,
    color: '#94A3B8',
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
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    marginBottom: 12,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  cancelBtnText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 13,
  },
  submitBtn: {
    backgroundColor: '#EA580C',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
