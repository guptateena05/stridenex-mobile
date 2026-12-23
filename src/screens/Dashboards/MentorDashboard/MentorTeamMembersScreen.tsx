import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Users } from 'lucide-react-native';
import { typography } from '@/theme/typography';
import { IndustryMembersTab } from '@/screens/Dashboards/IndustryDashboard/IndustryMembersTab';
import { StorageQuotaWidget } from '@/components/Shared/StorageQuotaWidget';

export const MentorTeamMembersScreen = () => {
  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Team Members</Text>
            <View style={styles.headerBadge}>
              <Users size={11} color="#4c1d95" />
              <Text style={styles.headerBadgeText}>TEAM ACCESS</Text>
            </View>
          </View>
          <Text style={styles.subtitle}>
            Add, edit, activate, or remove members in your mentor team
          </Text>
        </View>

        <StorageQuotaWidget />

        <IndustryMembersTab userType="Mentor" hideStorageBanner />
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { flex: 1 },
  content: { padding: 16 },
  header: { marginBottom: 16, paddingHorizontal: 4 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(76, 29, 149, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  headerBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#4c1d95',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: typography.fontFamily.display,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
});
