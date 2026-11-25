import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, CircleDot, Circle, ChevronDown, ChevronUp, Sparkles, Target, Layers, FileCheck } from 'lucide-react-native';

interface JourneyStage {
  id: number;
  title: string;
  status: 'Completed' | 'In progress' | 'Upcoming';
  description: string;
  tasks: { title: string; completed: boolean }[];
}

export const VentureLabJourneyScreen = () => {
  const insets = useSafeAreaInsets();
  const [expandedStage, setExpandedStage] = useState<number>(3); // Stage 3 active by default

  const stages: JourneyStage[] = [
    {
      id: 1,
      title: 'Discover Your Idea',
      status: 'Completed',
      description: 'Find market opportunities, identify problem spaces, and craft your initial hypothesis.',
      tasks: [
        { title: 'Define personal founder-market fit', completed: true },
        { title: 'Identify core pain points in chosen sector', completed: true },
        { title: 'Formulate initial value hypothesis', completed: true },
      ],
    },
    {
      id: 2,
      title: 'Define Your Business Model',
      status: 'Completed',
      description: 'Structure revenue streams, cost structures, and distribution channels.',
      tasks: [
        { title: 'Draft Lean Business Model Canvas v1', completed: true },
        { title: 'Identify primary customer segment personas', completed: true },
        { title: 'Map preliminary pricing & monetization model', completed: true },
      ],
    },
    {
      id: 3,
      title: 'Understand Your Market',
      status: 'In progress',
      description: 'Assess TAM/SAM/SOM, analyze competitors, and understand regulatory dynamics.',
      tasks: [
        { title: 'Calculate Total Addressable Market (TAM)', completed: true },
        { title: 'Map top 3 indirect and direct competitors', completed: false },
        { title: 'Conduct preliminary supply-chain interviews', completed: false },
      ],
    },
    {
      id: 4,
      title: 'Validate Your Idea',
      status: 'Upcoming',
      description: 'Conduct at least 25 discovery interviews and run smoke/landing page tests.',
      tasks: [
        { title: 'Interview 25 target customer personas', completed: false },
        { title: 'Launch problem validation landing page', completed: false },
        { title: 'Measure willingness-to-pay signals', completed: false },
      ],
    },
    {
      id: 5,
      title: 'Plan Your Finances',
      status: 'Upcoming',
      description: 'Build 18-month financial forecast, burn rate, and capital requirements.',
      tasks: [
        { title: 'Estimate unit economics & CAC/LTV ratio', completed: false },
        { title: 'Build 18-month cash flow & runway model', completed: false },
        { title: 'Determine seed or grant funding needs', completed: false },
      ],
    },
    {
      id: 6,
      title: 'Launch & Execute',
      status: 'Upcoming',
      description: 'Build minimum viable product (MVP), launch beta group, and iterate.',
      tasks: [
        { title: 'Scope core MVP feature set', completed: false },
        { title: 'Recruit first 10 pilot beta customers', completed: false },
        { title: 'Track weekly retention & usage analytics', completed: false },
      ],
    },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 80 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Startup Journey</Text>
        <Text style={styles.subtitle}>
          A proven 6-stage methodology to validate, structure, and scale your venture.
        </Text>
      </View>

      {/* Summary Banner */}
      <View style={styles.summaryBanner}>
        <View style={styles.summaryIconBox}>
          <Target size={22} color="#1E3A8A" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryTitle}>Current Focus: Stage 3</Text>
          <Text style={styles.summaryDesc}>Understand Your Market • 1 of 3 tasks complete</Text>
        </View>
      </View>

      {/* Roadmap List */}
      <View style={styles.stagesContainer}>
        {stages.map((stage) => {
          const isExpanded = expandedStage === stage.id;
          const isCompleted = stage.status === 'Completed';
          const isInProgress = stage.status === 'In progress';

          return (
            <View key={stage.id} style={styles.stageCard}>
              <TouchableOpacity
                style={styles.stageHeader}
                activeOpacity={0.8}
                onPress={() => setExpandedStage(isExpanded ? 0 : stage.id)}
              >
                <View style={styles.stageIconCol}>
                  <View
                    style={[
                      styles.iconCircle,
                      isCompleted && styles.iconCircleCompleted,
                      isInProgress && styles.iconCircleInProgress,
                    ]}
                  >
                    {isCompleted ? (
                      <Check size={14} color="#059669" strokeWidth={3} />
                    ) : isInProgress ? (
                      <CircleDot size={14} color="#D97706" />
                    ) : (
                      <Circle size={8} color="#94A3B8" />
                    )}
                  </View>
                </View>

                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.stageTitle}>
                    Stage {stage.id}: {stage.title}
                  </Text>
                  <Text
                    style={[
                      styles.stageStatusText,
                      isCompleted && { color: '#059669' },
                      isInProgress && { color: '#D97706' },
                    ]}
                  >
                    {stage.status}
                  </Text>
                </View>

                {isExpanded ? <ChevronUp size={20} color="#94A3B8" /> : <ChevronDown size={20} color="#94A3B8" />}
              </TouchableOpacity>

              {isExpanded && (
                <View style={styles.stageBody}>
                  <Text style={styles.stageDesc}>{stage.description}</Text>

                  <Text style={styles.checklistTitle}>Milestones & Deliverables</Text>
                  {stage.tasks.map((task, idx) => (
                    <View key={idx} style={styles.taskRow}>
                      <View
                        style={[
                          styles.taskCheckbox,
                          task.completed && styles.taskCheckboxChecked,
                        ]}
                      >
                        {task.completed && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                      </View>
                      <Text
                        style={[
                          styles.taskTitle,
                          task.completed && styles.taskTitleCompleted,
                        ]}
                      >
                        {task.title}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16 },
  header: { marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 4, lineHeight: 18 },
  summaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 20,
    gap: 12,
  },
  summaryIconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTitle: { fontSize: 14, fontWeight: '700', color: '#1E3A8A' },
  summaryDesc: { fontSize: 12, color: '#3B82F6', marginTop: 2 },
  stagesContainer: { gap: 12 },
  stageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  stageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  stageIconCol: { marginRight: 12 },
  iconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleCompleted: { backgroundColor: '#D1FAE5' },
  iconCircleInProgress: { backgroundColor: '#FEF3C7', borderWidth: 1.5, borderColor: '#F59E0B' },
  stageTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  stageStatusText: { fontSize: 12, fontWeight: '600', color: '#94A3B8', marginTop: 2 },
  stageBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  stageDesc: { fontSize: 13, color: '#475569', lineHeight: 18, marginBottom: 12 },
  checklistTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 10,
  },
  taskCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCheckboxChecked: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  taskTitle: { fontSize: 13, color: '#334155', flex: 1 },
  taskTitleCompleted: { textDecorationLine: 'line-through', color: '#94A3B8' },
});
