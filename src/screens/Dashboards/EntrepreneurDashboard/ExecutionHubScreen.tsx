import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { typography } from '@/theme/typography';
import {
  ChevronDown,
  Gauge,
  Flag,
  ListTodo,
  Calendar,
  Check,
  CircleDot,
  Circle,
  Plus,
  X,
  Clock,
  ArrowRight
} from 'lucide-react-native';
import { getVentureMilestones, ApiVentureMilestone } from '../../../api/venture.services';

interface RoadmapStep {
  id: string;
  title: string;
  status: 'Completed' | 'In progress' | 'Upcoming';
  statusColor: string;
  statusBg: string;
}

interface TaskItem {
  id: string;
  title: string;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'High' | 'Medium' | 'Low';
  priorityBg: string;
  priorityColor: string;
  owner: string;
  deadline: string;
}

export const ExecutionHubScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const initialView = route?.params?.tab === 'project' ? 'project' : 'roadmap';
  const [viewMode, setViewMode] = useState<'roadmap' | 'project'>(initialView);
  const [selectedVenture, setSelectedVenture] = useState('DairyConnect');
  const [taskFilter, setTaskFilter] = useState<'all' | 'in_progress' | 'todo' | 'done'>('all');
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'High' | 'Medium' | 'Low'>('High');

  const DEFAULT_ROADMAP_STEPS: RoadmapStep[] = [
    {
      id: '1',
      title: 'Problem Research',
      status: 'Completed',
      statusColor: '#16A34A',
      statusBg: '#DCFCE7', // pastel green
    },
    {
      id: '2',
      title: 'Business Model Finalization',
      status: 'Completed',
      statusColor: '#16A34A',
      statusBg: '#DCFCE7',
    },
    {
      id: '3',
      title: 'MVP Planning',
      status: 'In progress',
      statusColor: '#EA580C',
      statusBg: '#FFEDD5', // pastel orange
    },
    {
      id: '4',
      title: 'MVP Development',
      status: 'Upcoming',
      statusColor: '#94A3B8',
      statusBg: '#F1F5F9', // pastel gray
    },
    {
      id: '5',
      title: 'Pilot Testing',
      status: 'Upcoming',
      statusColor: '#94A3B8',
      statusBg: '#F1F5F9',
    },
  ];

  const [roadmapSteps, setRoadmapSteps] = useState<RoadmapStep[]>(DEFAULT_ROADMAP_STEPS);
  const [refreshing, setRefreshing] = useState(false);

  const loadMilestones = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      const remoteList = await getVentureMilestones({ venture: selectedVenture });
      if (Array.isArray(remoteList) && remoteList.length > 0) {
        const mapped: RoadmapStep[] = remoteList.map((m, idx) => {
          const rawStatus = (m.status || 'Upcoming') as string;
          let status: 'Completed' | 'In progress' | 'Upcoming' = 'Upcoming';
          let statusColor = '#94A3B8';
          let statusBg = '#F1F5F9';

          if (rawStatus.toLowerCase().includes('complete') || rawStatus === 'Done') {
            status = 'Completed';
            statusColor = '#16A34A';
            statusBg = '#DCFCE7';
          } else if (rawStatus.toLowerCase().includes('progress')) {
            status = 'In progress';
            statusColor = '#EA580C';
            statusBg = '#FFEDD5';
          }

          return {
            id: m.name || String(idx + 1),
            title: m.milestone_title || m.title || `Milestone ${idx + 1}`,
            status,
            statusColor,
            statusBg,
          };
        });
        setRoadmapSteps(mapped);
      }
    } catch (err) {
      console.warn("Could not fetch remote milestones:", err);
    } finally {
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadMilestones();
    }, [selectedVenture])
  );

  const [tasks, setTasks] = useState<TaskItem[]>([
    {
      id: '1',
      title: 'Calibrate digital fat sensor accuracy with Gerber tester',
      status: 'in_progress',
      priority: 'High',
      priorityBg: '#FFEDD5', // pastel soft orange
      priorityColor: '#C2410C',
      owner: 'Arjun',
      deadline: 'Tomorrow',
    },
    {
      id: '2',
      title: 'Finalize Anand dairy cooperative pilot intake agreement',
      status: 'in_progress',
      priority: 'High',
      priorityBg: '#FFEDD5',
      priorityColor: '#C2410C',
      owner: 'Arjun',
      deadline: 'In 3 days',
    },
    {
      id: '3',
      title: 'Complete 30 farmer problem discovery interviews',
      status: 'done',
      priority: 'High',
      priorityBg: '#DCFCE7', // pastel soft green
      priorityColor: '#15803D',
      owner: 'Arjun',
      deadline: 'Completed',
    },
    {
      id: '4',
      title: 'Assemble 5 solar Peltier chilling units for Anand cluster',
      status: 'todo',
      priority: 'Medium',
      priorityBg: '#EFF6FF', // pastel soft blue
      priorityColor: '#1E40AF',
      owner: 'Hardware Team',
      deadline: '28 Jun',
    },
  ]);

  const handleAddTask = () => {
    if (!newTaskTitle.trim()) return;
    const created: TaskItem = {
      id: Date.now().toString(),
      title: newTaskTitle.trim(),
      status: 'todo',
      priority: newTaskPriority,
      priorityBg: newTaskPriority === 'High' ? '#FFEDD5' : '#EFF6FF',
      priorityColor: newTaskPriority === 'High' ? '#C2410C' : '#1E40AF',
      owner: 'Arjun',
      deadline: 'Next week',
    };
    setTasks([created, ...tasks]);
    setNewTaskTitle('');
    setShowAddTaskModal(false);
  };

  const toggleTaskStatus = (id: string) => {
    setTasks(
      tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              status: t.status === 'done' ? 'in_progress' : t.status === 'in_progress' ? 'done' : 'in_progress',
            }
          : t
      )
    );
  };

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === 'all') return true;
    return t.status === taskFilter;
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadMilestones(true)}
            colors={['#FF6B00']}
            tintColor="#FF6B00"
          />
        }
      >
        {/* Breadcrumb matching Canva */}
        <View style={styles.breadcrumbRow}>
          <Text style={styles.breadcrumbMuted}>StrideNex / VentureLab / </Text>
          <Text style={styles.breadcrumbActive}>Execution Hub</Text>
        </View>

        {/* Title & Subtitle */}
        <Text style={styles.pageTitle}>Execution Hub</Text>
        <Text style={styles.pageSubtitle}>
          Convert your startup strategy into measurable milestones and tasks.
        </Text>

        {/* Venture Selector Dropdown */}
        <View style={styles.selectorBar}>
          <TouchableOpacity style={styles.ventureDropdown}>
            <Text style={styles.ventureDropdownText}>{selectedVenture}</Text>
            <ChevronDown size={16} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {/* 4 Pastel Metric KPI Cards matching Canva */}
        <View style={styles.metricsGrid}>
          {/* Card 1: Overall Venture Progress */}
          <View style={styles.metricCard}>
            <View style={styles.metricCardHeader}>
              <Text style={styles.metricLabel}>Overall Venture Progress</Text>
              <View style={[styles.metricIconBox, { backgroundColor: '#FAF5FF', borderColor: '#F3E8FF' }]}>
                <Gauge size={16} color="#9333EA" />
              </View>
            </View>
            <Text style={styles.metricVal}>65%</Text>
            <Text style={styles.metricSub}>Validation stage</Text>
          </View>

          {/* Card 2: Completed Milestones */}
          <View style={styles.metricCard}>
            <View style={styles.metricCardHeader}>
              <Text style={styles.metricLabel}>Completed Milestones</Text>
              <View style={[styles.metricIconBox, { backgroundColor: '#F0FDF4', borderColor: '#DCFCE7' }]}>
                <Flag size={16} color="#16A34A" />
              </View>
            </View>
            <Text style={styles.metricVal}>2/6</Text>
            <Text style={styles.metricSub}>Journey roadmap</Text>
          </View>

          {/* Card 3: Pending Tasks */}
          <View style={styles.metricCard}>
            <View style={styles.metricCardHeader}>
              <Text style={styles.metricLabel}>Pending Tasks</Text>
              <View style={[styles.metricIconBox, { backgroundColor: '#FFF7ED', borderColor: '#FFEDD5' }]}>
                <ListTodo size={16} color="#EA580C" />
              </View>
            </View>
            <Text style={styles.metricVal}>4</Text>
            <Text style={styles.metricSub}>Across all columns</Text>
          </View>

          {/* Card 4: Upcoming Deadlines */}
          <View style={styles.metricCard}>
            <View style={styles.metricCardHeader}>
              <Text style={styles.metricLabel}>Upcoming Deadlines</Text>
              <View style={[styles.metricIconBox, { backgroundColor: '#EFF6FF', borderColor: '#DBEAFE' }]}>
                <Calendar size={16} color="#2563EB" />
              </View>
            </View>
            <Text style={styles.metricVal}>3</Text>
            <Text style={styles.metricSub}>Within the next 2 weeks</Text>
          </View>
        </View>

        {/* Section: Venture Roadmap (from Canva) */}
        <View style={styles.roadmapCard}>
          <Text style={styles.sectionTitle}>Venture roadmap</Text>

          <View style={styles.roadmapStepper}>
            {roadmapSteps.map((step, idx) => {
              const isLast = idx === roadmapSteps.length - 1;
              return (
                <View key={step.id} style={styles.stepItem}>
                  <View style={styles.stepIndicatorCol}>
                    <View style={[styles.stepDot, { backgroundColor: step.statusBg }]}>
                      {step.status === 'Completed' ? (
                        <Check size={13} color="#16A34A" strokeWidth={3} />
                      ) : step.status === 'In progress' ? (
                        <CircleDot size={13} color="#EA580C" strokeWidth={3} />
                      ) : (
                        <Circle size={8} color="#CBD5E1" />
                      )}
                    </View>
                    {!isLast && <View style={styles.stepConnectorLine} />}
                  </View>

                  <View style={styles.stepInfoCol}>
                    <Text style={styles.stepTitle}>{step.title}</Text>
                    <Text style={[styles.stepStatusText, { color: step.statusColor }]}>
                      {step.status}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Section: Sprint & Tasks Board */}
        <View style={styles.tasksSection}>
          <View style={styles.tasksHeaderRow}>
            <Text style={styles.sectionTitle}>Execution Tasks</Text>
            <TouchableOpacity
              style={styles.addTaskBtn}
              onPress={() => setShowAddTaskModal(true)}
            >
              <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.addTaskBtnText}>Add Task</Text>
            </TouchableOpacity>
          </View>

          {/* Filter Pills */}
          <View style={styles.filterRow}>
            {[
              { id: 'all', label: 'All Tasks' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'todo', label: 'To Do' },
              { id: 'done', label: 'Completed' },
            ].map((f) => (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterChip, taskFilter === f.id && styles.filterChipActive]}
                onPress={() => setTaskFilter(f.id as any)}
              >
                <Text
                  style={[styles.filterChipText, taskFilter === f.id && styles.filterChipTextActive]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Task Cards */}
          <View style={styles.tasksList}>
            {filteredTasks.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={styles.taskCard}
                onPress={() => toggleTaskStatus(t.id)}
                activeOpacity={0.8}
              >
                <View style={styles.taskCardTop}>
                  <View style={[styles.priorityPill, { backgroundColor: t.priorityBg }]}>
                    <Text style={[styles.priorityPillText, { color: t.priorityColor }]}>
                      {t.priority}
                    </Text>
                  </View>
                  <Text style={styles.taskDeadline}>
                    <Clock size={11} color="#94A3B8" /> {t.deadline}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.taskTitleText,
                    t.status === 'done' && styles.taskTitleTextDone,
                  ]}
                >
                  {t.title}
                </Text>

                <View style={styles.taskCardFooter}>
                  <Text style={styles.taskOwnerText}>Owner: {t.owner}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      t.status === 'done'
                        ? { backgroundColor: '#DCFCE7' }
                        : t.status === 'in_progress'
                        ? { backgroundColor: '#FFF7ED' }
                        : { backgroundColor: '#F1F5F9' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        t.status === 'done'
                          ? { color: '#15803D' }
                          : t.status === 'in_progress'
                          ? { color: '#C2410C' }
                          : { color: '#475569' },
                      ]}
                    >
                      {t.status === 'done' ? 'Completed' : t.status === 'in_progress' ? 'In Progress' : 'To Do'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Add Task Modal */}
      <Modal visible={showAddTaskModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Execution Task</Text>
              <TouchableOpacity onPress={() => setShowAddTaskModal(false)}>
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Conduct second round of customer discovery interviews..."
              placeholderTextColor="#94A3B8"
              value={newTaskTitle}
              onChangeText={setNewTaskTitle}
            />

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowAddTaskModal(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={handleAddTask}
              >
                <Text style={styles.modalSubmitBtnText}>Add Task</Text>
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
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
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
  pageTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 3,
    lineHeight: 18,
  },
  selectorBar: {
    marginVertical: 14,
  },
  ventureDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  ventureDropdownText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  metricCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  metricCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    flex: 1,
    marginRight: 4,
  },
  metricIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricVal: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  metricSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
  },
  roadmapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  roadmapStepper: {
    marginTop: 14,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepIndicatorCol: {
    alignItems: 'center',
    width: 22,
    marginRight: 12,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepConnectorLine: {
    width: 2,
    height: 28,
    backgroundColor: '#E2E8F0',
    marginVertical: 2,
  },
  stepInfoCol: {
    flex: 1,
    paddingBottom: 16,
  },
  stepTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  stepStatusText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  tasksSection: {
    marginBottom: 20,
  },
  tasksHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addTaskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addTaskBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FFEDD5',
  },
  filterChipText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: '#EA580C',
    fontWeight: '700',
  },
  tasksList: {
    gap: 10,
  },
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  taskCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  priorityPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  priorityPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  taskDeadline: {
    fontSize: 11,
    color: '#94A3B8',
  },
  taskTitleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    lineHeight: 19,
    marginBottom: 10,
  },
  taskTitleTextDone: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  taskCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
    paddingTop: 8,
  },
  taskOwnerText: {
    fontSize: 11,
    color: '#64748B',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalBox: {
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
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 12,
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 16,
  },
  modalActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  modalSubmitBtn: {
    backgroundColor: '#1E293B',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
  },
  modalSubmitBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
