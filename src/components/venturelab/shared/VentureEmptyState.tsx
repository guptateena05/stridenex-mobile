import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Plus, Rocket } from 'lucide-react-native';

interface VentureEmptyStateProps {
  mode: 'loading' | 'error' | 'empty';
  loadingText?: string;
  error?: string | null;
  onRetry?: () => void;
  onCreate?: () => void;
}

/**
 * Matches Web VentureLabShell.tsx loading / loadError / "Start your first venture" empty states.
 */
export function VentureEmptyState({
  mode,
  loadingText = 'Loading your ventures…',
  error,
  onRetry,
  onCreate,
}: VentureEmptyStateProps) {
  if (mode === 'loading') {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color="#0F0FBD" />
        <Text style={styles.loadingText}>{loadingText}</Text>
      </View>
    );
  }

  if (mode === 'error') {
    return (
      <View style={styles.container}>
        <View style={styles.iconBox}>
          <Rocket size={28} color="#FF6B00" />
        </View>
        <Text style={styles.title}>Couldn’t load your ventures</Text>
        <Text style={styles.body}>
          {error || 'Something went wrong while loading your ventures.'}
        </Text>
        {onRetry && (
          <TouchableOpacity style={styles.accentBtn} onPress={onRetry} activeOpacity={0.85}>
            <Text style={styles.accentBtnText}>Try again</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconBox}>
          <Rocket size={28} color="#FF6B00" />
        </View>
        <Text style={styles.title}>Start your first venture</Text>
        <Text style={styles.body}>
          VentureLab turns a raw idea into a business model, an execution roadmap, and a team. It all
          starts with a name.
        </Text>
        {onCreate && (
          <TouchableOpacity style={styles.accentBtn} onPress={onCreate} activeOpacity={0.85}>
            <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.accentBtnText}>Create New Venture</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#F8FAFC',
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 28,
    alignItems: 'center',
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  accentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF6B00',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
  },
  accentBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
