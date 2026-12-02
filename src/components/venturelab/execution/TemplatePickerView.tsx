import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  AlertTriangle,
  CalendarDays,
  Flag,
  ListChecks,
  Sparkles,
} from 'lucide-react-native';
import type { RoadmapTemplate } from '@/api/execution.services';
import { archetypeMeta, formatWeeks, templateTaskCount } from './executionHelpers';

export const TemplatePickerView = ({
  status,
  templates,
  error,
  onRetry,
  onPick,
  disabled,
}: {
  status: 'idle' | 'loading' | 'ready' | 'error';
  templates: RoadmapTemplate[];
  error?: string;
  onRetry: () => void;
  onPick: (t: RoadmapTemplate) => void;
  disabled?: boolean;
}) => {
  if (status === 'idle' || status === 'loading') {
    return (
      <View style={styles.loadingBox}>
        <ActivityIndicator size="small" color="#0F0FBD" />
        <Text style={styles.loadingText}>Loading roadmap templates…</Text>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.errorBox}>
        <AlertTriangle size={24} color="#B91C1C" />
        <Text style={styles.errorText}>Couldn’t load roadmap templates: {error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={onRetry}>
          <Text style={styles.retryBtnText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (templates.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>No roadmap templates are available yet.</Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {templates.map((t) => {
        const a = archetypeMeta(t.archetype);
        const Icon = a.icon;
        const empty = t.milestones.length === 0;
        const phases = Array.from(
          new Set(t.milestones.map((m) => m.phase_category).filter(Boolean))
        );

        return (
          <View key={t.name} style={[styles.card, empty && { opacity: 0.7 }]}>
            <View style={styles.topStrip} />

            <View style={styles.cardHead}>
              <View style={styles.iconBox}>
                <Icon size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{t.template_name || t.name}</Text>
                <View
                  style={[
                    styles.archetypePill,
                    { backgroundColor: a.bg, borderColor: a.border },
                  ]}
                >
                  <Text style={[styles.archetypeText, { color: a.text }]}>{a.label}</Text>
                </View>
              </View>
            </View>

            {t.description ? (
              <Text style={styles.description} numberOfLines={3}>
                {t.description}
              </Text>
            ) : null}

            <View style={styles.statsRow}>
              <View style={styles.statTile}>
                <View style={styles.statValRow}>
                  <CalendarDays size={13} color="#64748B" />
                  <Text style={styles.statVal}>{formatWeeks(t.total_duration_days)}</Text>
                </View>
                <Text style={styles.statLabel}>DURATION</Text>
              </View>

              <View style={styles.statTile}>
                <View style={styles.statValRow}>
                  <Flag size={13} color="#64748B" />
                  <Text style={styles.statVal}>{t.milestones.length}</Text>
                </View>
                <Text style={styles.statLabel}>MILESTONES</Text>
              </View>

              <View style={styles.statTile}>
                <View style={styles.statValRow}>
                  <ListChecks size={13} color="#64748B" />
                  <Text style={styles.statVal}>{templateTaskCount(t)}</Text>
                </View>
                <Text style={styles.statLabel}>TASKS</Text>
              </View>
            </View>

            {phases.length > 0 && (
              <View style={styles.phasesRow}>
                {phases.map((p) => (
                  <View key={p} style={styles.phasePill}>
                    <Text style={styles.phaseText}>{p}</Text>
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={[styles.applyBtn, (empty || disabled) && styles.applyBtnDisabled]}
              disabled={empty || disabled}
              onPress={() => onPick(t)}
              activeOpacity={0.8}
            >
              {empty ? (
                <Text style={styles.applyBtnDisabledText}>
                  No milestones in this template yet
                </Text>
              ) : (
                <>
                  <Sparkles size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.applyBtnText}>Apply Roadmap Template</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  loadingBox: {
    height: 140,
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
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    padding: 20,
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
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
  },
  list: {
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  topStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#0F0FBD',
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 4,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  archetypePill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    borderWidth: 1,
  },
  archetypeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  description: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginTop: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  statTile: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statVal: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    marginTop: 2,
    letterSpacing: 0.4,
  },
  phasesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  phasePill: {
    backgroundColor: '#EEF2FF',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  phaseText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4338CA',
  },
  applyBtn: {
    marginTop: 14,
    backgroundColor: '#0F0FBD',
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnDisabled: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  applyBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  applyBtnDisabledText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
});
