import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AlertTriangle, ArrowRight, Check } from 'lucide-react-native';
import type { VentureArchetype } from '@/api/execution.services';
import type { ArchetypesStatus } from '../shared/useVentureArchetypes';

/**
 * "What type of solution are you building?" — the backend's Venture Archetypes
 * as a single-choice grid/stack of cards matching Web `ArchetypePicker.tsx`,
 * plus the "Start Execution Process" CTA from `ExecutionView.tsx`.
 */
export const ArchetypePickerView = ({
  status,
  archetypes,
  error,
  value,
  onChange,
  onRetry,
  onStart,
  busy,
}: {
  status: ArchetypesStatus;
  archetypes: VentureArchetype[];
  error?: string | null;
  value: string | null;
  onChange: (name: string) => void;
  onRetry: () => void;
  onStart: () => void;
  busy?: boolean;
}) => {
  const showBody = () => {
    if (status === 'idle' || status === 'loading') {
      return (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#0F0FBD" />
          <Text style={styles.loadingText}>Loading solution types…</Text>
        </View>
      );
    }

    if (status === 'error') {
      return (
        <View style={styles.errorBox}>
          <AlertTriangle size={24} color="#B91C1C" />
          <Text style={styles.errorText}>
            Couldn’t load solution types{error ? `: ${error}` : '.'}
          </Text>
          <TouchableOpacity style={styles.retryBtn} onPress={onRetry}>
            <Text style={styles.retryBtnText}>Try again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (archetypes.length === 0) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            No solution types are available yet. Start from scratch with your own milestones
            instead.
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.list}>
        {archetypes.map((a) => {
          const selected = a.name === value;
          return (
            <TouchableOpacity
              key={a.name}
              style={[styles.card, selected && styles.cardSelected, busy && { opacity: 0.65 }]}
              onPress={() => onChange(a.name)}
              disabled={busy}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, selected && styles.cardTitleSelected]}>
                  {a.title}
                </Text>
                <View style={[styles.radioCircle, selected && styles.radioCircleSelected]}>
                  {selected && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                </View>
              </View>
              {a.description ? (
                <Text style={styles.cardDesc} numberOfLines={3}>
                  {a.description}
                </Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.questionTitle}>What type of solution are you building?</Text>

      {showBody()}

      <View style={styles.footerRow}>
        {!value && status === 'ready' && archetypes.length > 0 && (
          <Text style={styles.helperHint}>
            Pick the option closest to your idea. You can add your own milestones later.
          </Text>
        )}
        <TouchableOpacity
          style={[styles.startBtn, (!value || busy) && styles.startBtnDisabled]}
          onPress={onStart}
          disabled={!value || busy}
          activeOpacity={0.85}
        >
          {busy ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.startBtnText}>Generating roadmap…</Text>
            </>
          ) : (
            <>
              <Text style={styles.startBtnText}>Start Execution Process</Text>
              <ArrowRight size={16} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 14,
  },
  questionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  loadingBox: {
    height: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    color: '#64748B',
    fontWeight: '600',
  },
  errorBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    fontSize: 13,
    color: '#991B1B',
    textAlign: 'center',
    fontWeight: '600',
  },
  retryBtn: {
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#991B1B',
  },
  emptyBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#E2E8F0',
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  list: {
    gap: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  cardSelected: {
    borderColor: '#0F0FBD',
    backgroundColor: '#EEF2FF',
    borderWidth: 1.5,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 19,
  },
  cardTitleSelected: {
    color: '#0F0FBD',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: '#0F0FBD',
    backgroundColor: '#0F0FBD',
  },
  cardDesc: {
    marginTop: 5,
    fontSize: 12.5,
    color: '#64748B',
    lineHeight: 18,
  },
  footerRow: {
    gap: 10,
    marginTop: 2,
  },
  helperHint: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    lineHeight: 17,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F0FBD',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    shadowColor: '#0F0FBD',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 3,
  },
  startBtnDisabled: {
    opacity: 0.55,
  },
  startBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
