import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { CalendarRange } from 'lucide-react-native';
import type { VentureTask } from '@/api/execution.services';
import { rangeLabel } from './executionHelpers';

/**
 * Planned window pill ("10 Dec – 20 Dec", "Starts 10 Dec", "Ends 20 Dec")
 * matching Web `DateRangePill` in `TaskKanbanBoard.tsx`. Renders nothing when unset.
 */
export const DateRangePill = ({
  t,
  style,
}: {
  t: VentureTask;
  style?: ViewStyle;
}) => {
  const text = rangeLabel(t.start_date, t.end_date);
  if (!text) return null;
  return (
    <View style={[styles.pill, style]}>
      <CalendarRange size={11} color="#64748B" />
      <Text style={styles.text} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    flexShrink: 1,
  },
});
