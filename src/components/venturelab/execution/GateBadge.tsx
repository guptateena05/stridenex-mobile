import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Hourglass, Lock } from 'lucide-react-native';
import type { VentureTask } from '@/api/execution.services';
import type { TaskGate } from './executionHelpers';

/**
 * Why a task can't be Done yet: open prerequisites win over open subtasks.
 * Renders nothing for Done tasks.
 */
export const GateBadge = ({
  t,
  gate,
  style,
}: {
  t: VentureTask;
  gate?: TaskGate;
  style?: StyleProp<ViewStyle>;
}) => {
  if (!gate || t.status === 'Done') return null;

  if (gate.blockers.length > 0) {
    return (
      <View style={[styles.blockedPill, style]}>
        <Lock size={10} color="#92400E" />
        <Text style={styles.blockedText}>Blocked ({gate.blockers.length})</Text>
      </View>
    );
  }

  if (gate.openSubtasks > 0) {
    return (
      <View style={[styles.subtasksPill, style]}>
        <Hourglass size={10} color="#475569" />
        <Text style={styles.subtasksText}>
          {gate.openSubtasks} subtask{gate.openSubtasks === 1 ? '' : 's'} left
        </Text>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  blockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  blockedText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#92400E',
  },
  subtasksPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  subtasksText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
});
