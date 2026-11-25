import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Calculator,
  Wallet,
  TrendingUp,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  PieChart,
  Calendar,
  AlertCircle
} from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const FinancialPlannerScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const initialTab = route?.params?.tab || 'runway';
  const [activeTab, setActiveTab] = useState<'costs' | 'revenue' | 'runway'>(
    initialTab === 'costs' ? 'costs' : initialTab === 'revenue' ? 'revenue' : 'runway'
  );

  const costBreakdown = [
    { name: 'Hardware Assembly (IoT Chillers)', amount: '$2,100/mo', percent: 46, color: '#EA580C' },
    { name: 'Cloud Infrastructure & Cellular Telemetry', amount: '$750/mo', percent: 17, color: '#2563EB' },
    { name: 'Field Technician Retainers & Travel', amount: '$1,100/mo', percent: 24, color: '#16A34A' },
    { name: 'Marketing, Farmer Workshops & Legal', amount: '$550/mo', percent: 13, color: '#7C3AED' },
  ];

  const revenueForecast = [
    { quarter: 'Q3 2026', chillers: '15 Units', mrr: '$1,850', totalMilk: '45,000 Litres' },
    { quarter: 'Q4 2026', chillers: '45 Units', mrr: '$5,400', totalMilk: '140,000 Litres' },
    { quarter: 'Q1 2027', chillers: '120 Units', mrr: '$14,800', totalMilk: '420,000 Litres' },
    { quarter: 'Q2 2027', chillers: '280 Units', mrr: '$34,500', totalMilk: '1,100,000 Litres' },
  ];

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {/* Top Sub-tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'runway' && styles.tabBtnActive]}
          onPress={() => setActiveTab('runway')}
        >
          <Wallet size={16} color={activeTab === 'runway' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'runway' && styles.tabTextActive]}>
            Runway & Burn
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'costs' && styles.tabBtnActive]}
          onPress={() => setActiveTab('costs')}
        >
          <PieChart size={16} color={activeTab === 'costs' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'costs' && styles.tabTextActive]}>
            Cost Structure
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'revenue' && styles.tabBtnActive]}
          onPress={() => setActiveTab('revenue')}
        >
          <TrendingUp size={16} color={activeTab === 'revenue' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'revenue' && styles.tabTextActive]}>
            Revenue Forecast
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Hero */}
        <View style={styles.heroBox}>
          <Text style={styles.heroTitle}>Financial Planner</Text>
          <Text style={styles.heroSub}>
            Unit economics, cash runway projection, and capital requirements for DairyConnect.
          </Text>
        </View>

        {/* TAB 1: RUNWAY & BURN */}
        {activeTab === 'runway' && (
          <View>
            {/* Top 3 KPI Cards */}
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Cash Balance</Text>
                <Text style={styles.kpiVal}>$63,000</Text>
                <Text style={styles.kpiSub}>Grant & Angel equity</Text>
              </View>

              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Net Monthly Burn</Text>
                <Text style={[styles.kpiVal, { color: '#DC2626' }]}>$4,500/mo</Text>
                <Text style={styles.kpiSub}>Avg over last 3 mos</Text>
              </View>
            </View>

            {/* Big Runway Gauge Card */}
            <View style={styles.runwayBanner}>
              <View style={styles.runwayHeader}>
                <Text style={styles.runwayTitle}>Calculated Runway</Text>
                <View style={styles.runwayBadge}>
                  <Text style={styles.runwayBadgeText}>HEALTHY</Text>
                </View>
              </View>

              <Text style={styles.runwayMonths}>14.0 Months</Text>
              <Text style={styles.runwayZeroDate}>Zero Cash Date: August 2027</Text>

              {/* Visual Progress Bar */}
              <View style={styles.runwayTrack}>
                <View style={[styles.runwayFill, { width: '68%' }]} />
              </View>

              <View style={styles.runwayNotes}>
                <AlertCircle size={14} color="#EA580C" />
                <Text style={styles.runwayNotesText}>
                  Recommendation: Begin Seed round outreach by Month 8 (February 2027) to maintain a 6-month buffer.
                </Text>
              </View>
            </View>

            {/* Unit Economics Box */}
            <View style={styles.ueCard}>
              <Text style={styles.ueTitle}>Unit Economics (Per Chiller Unit)</Text>
              
              <View style={styles.ueRow}>
                <Text style={styles.ueLabel}>Customer Acquisition Cost (CAC):</Text>
                <Text style={styles.ueVal}>$120</Text>
              </View>
              <View style={styles.ueRow}>
                <Text style={styles.ueLabel}>Annual Contract Value (ACV):</Text>
                <Text style={styles.ueVal}>$450</Text>
              </View>
              <View style={styles.ueRow}>
                <Text style={styles.ueLabel}>Estimated Lifetime Value (LTV):</Text>
                <Text style={[styles.ueVal, { color: '#16A34A' }]}>$840</Text>
              </View>
              <View style={styles.ueRow}>
                <Text style={styles.ueLabel}>LTV : CAC Ratio:</Text>
                <Text style={[styles.ueVal, { color: '#16A34A', fontWeight: '800' }]}>7.0x (Excellent)</Text>
              </View>
              <View style={styles.ueRow}>
                <Text style={styles.ueLabel}>CAC Payback Period:</Text>
                <Text style={styles.ueVal}>3.2 Months</Text>
              </View>
            </View>
          </View>
        )}

        {/* TAB 2: COST STRUCTURE */}
        {activeTab === 'costs' && (
          <View>
            <View style={styles.costCard}>
              <Text style={styles.costTitle}>Monthly Operating Expenses ($4,500 Total)</Text>
              <Text style={styles.costSub}>Lean hardware and cloud infrastructure allocation</Text>

              <View style={styles.costList}>
                {costBreakdown.map((c, idx) => (
                  <View key={idx} style={styles.costItem}>
                    <View style={styles.costItemTop}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={[styles.costDot, { backgroundColor: c.color }]} />
                        <Text style={styles.costName}>{c.name}</Text>
                      </View>
                      <Text style={styles.costAmount}>{c.amount}</Text>
                    </View>
                    <View style={styles.costBarTrack}>
                      <View style={[styles.costBarFill, { width: `${c.percent}%`, backgroundColor: c.color }]} />
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Seed Ask Allocation */}
            <View style={[styles.costCard, { marginTop: 14 }]}>
              <Text style={styles.costTitle}>Target Seed Funding Ask: $150,000</Text>
              <Text style={styles.costSub}>Use of proceeds for next 18 months</Text>

              <View style={styles.useOfProceeds}>
                <Text style={styles.proceedsItem}>• 50% ($75,000) - Hardware tooling & 100-unit pilot deployment</Text>
                <Text style={styles.proceedsItem}>• 30% ($45,000) - 2 Senior Fullstack & Embedded IoT Engineers</Text>
                <Text style={styles.proceedsItem}>• 20% ($30,000) - Field cluster operations & marketing</Text>
              </View>
            </View>
          </View>
        )}

        {/* TAB 3: REVENUE FORECAST */}
        {activeTab === 'revenue' && (
          <View>
            <View style={styles.revCard}>
              <Text style={styles.revTitle}>4-Quarter Scaling Projections</Text>
              <Text style={styles.revSub}>Model based on 3 regional dairy cooperative clusters</Text>

              <View style={styles.forecastTable}>
                {revenueForecast.map((item, idx) => (
                  <View key={idx} style={styles.tableRow}>
                    <View style={styles.tableColMain}>
                      <Text style={styles.tableQuarter}>{item.quarter}</Text>
                      <Text style={styles.tableChillers}>{item.chillers} deployed</Text>
                    </View>
                    <View style={styles.tableColRight}>
                      <Text style={styles.tableMrr}>{item.mrr} MRR</Text>
                      <Text style={styles.tableMilk}>{item.totalMilk}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}
      </ScrollView>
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
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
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
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  kpiVal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginVertical: 4,
  },
  kpiSub: {
    fontSize: 11,
    color: '#94A3B8',
  },
  runwayBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 14,
  },
  runwayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  runwayTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  runwayBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  runwayBadgeText: {
    color: '#15803D',
    fontSize: 11,
    fontWeight: '800',
  },
  runwayMonths: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
    marginVertical: 4,
  },
  runwayZeroDate: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  runwayTrack: {
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 12,
  },
  runwayFill: {
    height: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 5,
  },
  runwayNotes: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FFF7ED',
    padding: 10,
    borderRadius: 8,
    alignItems: 'flex-start',
  },
  runwayNotesText: {
    fontSize: 12,
    color: '#9A3412',
    flex: 1,
    lineHeight: 17,
  },
  ueCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  ueTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  ueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  ueLabel: {
    fontSize: 13,
    color: '#475569',
  },
  ueVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  costCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  costTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  costSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 14,
  },
  costList: {
    gap: 12,
  },
  costItem: {
    marginBottom: 4,
  },
  costItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  costDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  costName: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  costAmount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  costBarTrack: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  costBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  useOfProceeds: {
    marginTop: 8,
    gap: 8,
  },
  proceedsItem: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  revCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  revTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  revSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 14,
  },
  forecastTable: {
    gap: 10,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tableColMain: {
    flex: 1,
  },
  tableQuarter: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  tableChillers: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  tableColRight: {
    alignItems: 'flex-end',
  },
  tableMrr: {
    fontSize: 14,
    fontWeight: '800',
    color: '#16A34A',
  },
  tableMilk: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
});
