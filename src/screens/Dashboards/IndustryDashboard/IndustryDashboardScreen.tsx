import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { useAuth } from '@/context/AuthContext';
import { RoleBannerWidget } from '@/components/dashboard/RoleBannerWidget';
import { 
  Users, 
  Briefcase, 
  Target, 
  Zap, 
  Sparkles, 
  Award, 
  ClipboardList,
  LayoutDashboard,
  UserCheck,
  CheckCircle2,
  GraduationCap,
  Building2,
  MessageSquare,
  TrendingUp,
  Crown,
  ChevronRight,
  ShieldCheck,
  CreditCard,
  BookOpen,
  HardHat
} from 'lucide-react-native';
import Animated, { FadeInUp, FadeInRight } from 'react-native-reanimated';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { ReferralCardWidget } from '@/components/dashboard/ReferralCardWidget';
import { useIndustry } from '@/context/IndustryContext';
import {
  getApplicationStatusCount,
  getApplications,
  getApplicationsCount,
  getFindTalentList,
  getInternshipList,
  getJobProfiles,
} from '@/api/industry.services';
import { getUserSubscriptionDashboard } from '@/api/student.services';
import { useLmsAccess } from '@/utils/lmsAccess';
import { LmsUpgradeModal } from '@/components/modals/LmsUpgradeModal';
import IndustryGuidelineTour from '@/components/IndustryGuidelineTour';

const initialPipelineStages = [
  { stage: "Applied", count: 0, color: "#1E293B", apiKey: "Applied" },
  { stage: "Shortlisted", count: 0, color: "#3B82F6", apiKey: "Shortlisted" },
  { stage: "Tech Interview", count: 0, color: "#FB923C", apiKey: "Tech Interview" },
  { stage: "Final", count: 0, color: "#10B981", apiKey: "Final" },
  { stage: "HR", count: 0, color: "#F97316", apiKey: "HR" },
  { stage: "Rejected", count: 0, color: "#EF4444", apiKey: "Rejected" },
  { stage: "Selected", count: 0, color: "#059669", apiKey: "Selected" }
];

const extractActivePlan = (dash: any) => {
  if (!dash) return null;
  const rawData = dash?.data || dash;
  if (rawData?.active_subscription?.package_name) {
    return rawData.active_subscription;
  }
  if (dash?.active_subscription?.package_name) {
    return dash.active_subscription;
  }
  const history = Array.isArray(rawData?.history) ? rawData.history : (Array.isArray(dash?.history) ? dash.history : []);
  const activeFromHistory = history.find((item: any) => {
    const isStatusActive = ['active', 'paid', 'success'].includes(String(item?.status || item?.payment_status || '').toLowerCase());
    const days = Number(item?.remaining_days ?? item?.remainingDays ?? 0);
    return isStatusActive && (days > 0 || !item?.end_date || new Date(item?.end_date).getTime() >= Date.now());
  });
  if (activeFromHistory) {
    return {
      package_name: activeFromHistory.package_name || activeFromHistory.package || activeFromHistory.plan_name,
      amount: activeFromHistory.amount || activeFromHistory.price,
      remaining_days: activeFromHistory.remaining_days ?? activeFromHistory.remainingDays,
      end_date: activeFromHistory.end_date || activeFromHistory.expiry_date,
      start_date: activeFromHistory.start_date || activeFromHistory.creation,
      payment_id: activeFromHistory.payment_id || activeFromHistory.transaction_id,
      status: activeFromHistory.status || 'Active',
    };
  }
  if (rawData?.summary?.current_package && rawData?.summary?.current_package !== 'Free') {
    return {
      package_name: rawData.summary.current_package,
      remaining_days: rawData.summary.days_remaining || 0,
      end_date: rawData.summary.expiry_date || null,
      status: 'Active',
    };
  }
  return null;
};

export const IndustryDashboardScreen = () => {
  const navigation = useNavigation<any>();
  const { userFullName, userImage, userName } = useAuth();
  const { industryData, refreshIndustryData } = useIndustry();
  const { checkingLms, showUpgradeModal, setShowUpgradeModal, handleOpenLmsStudio } = useLmsAccess();
  const [pipelineData, setPipelineData] = React.useState(initialPipelineStages);
  const [searchableStudentsCount, setSearchableStudentsCount] = React.useState(0);
  const [loadingStudents, setLoadingStudents] = React.useState(true);
  const [applicationsReceivedCount, setApplicationsReceivedCount] = React.useState(0);
  const [inPipelineCount, setInPipelineCount] = React.useState(0);
  const [offersExtendedCount, setOffersExtendedCount] = React.useState(0);
  const [openRolesCount, setOpenRolesCount] = React.useState(0);
  const [bannerApplicationsCount, setBannerApplicationsCount] = React.useState(0);
  const [bannerHiredCount, setBannerHiredCount] = React.useState(0);
  const [loadingBannerMetrics, setLoadingBannerMetrics] = React.useState(false);
  const [loadingPipeline, setLoadingPipeline] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [activePlan, setActivePlan] = React.useState<any>(null);
  const [isFirstLogin, setIsFirstLogin] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (!userName) return;
    const checkStatus = async () => {
      try {
        const userKey = `has_seen_industry_tour_${userName}`;
        const hasSeen = await AsyncStorage.getItem(userKey);
        if (hasSeen === 'true') {
          setIsFirstLogin(false);
          return;
        }

        const storedFirst = await AsyncStorage.getItem(`is_first_login_${userName}`);
        const justSignedUp = await AsyncStorage.getItem('just_signed_up');

        if (storedFirst === 'true' || justSignedUp === 'true') {
          setIsFirstLogin(true);
        } else {
          setIsFirstLogin(false);
          await AsyncStorage.setItem(userKey, 'true');
        }
      } catch (e) {
        console.log('Error checking industry first login:', e);
      }
    };
    checkStatus();
  }, [userName]);

  const fetchSubscription = React.useCallback(async () => {
    try {
      const dash = await getUserSubscriptionDashboard();
      const plan = extractActivePlan(dash);
      setActivePlan(plan);
    } catch (err) {
      console.log("Error fetching industry subscription in overview:", err);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchSubscription();
    }, [fetchSubscription])
  );

  const fetchSearchableStudents = React.useCallback(async () => {
    try {
      setLoadingStudents(true);
      const response: any = await getFindTalentList({ page: 1, page_size: 1 });
      const dataObj =
        response?.message?.data ||
        response?.data?.data ||
        response?.data ||
        response?.message ||
        response ||
        {};
      const total =
        dataObj?.pagination?.total_count ??
        dataObj?.pagination?.total ??
        response?.data?.pagination?.total_count ??
        response?.data?.pagination?.total ??
        response?.message?.pagination?.total_count ??
        response?.message?.pagination?.total ??
        response?.pagination?.total_count ??
        response?.pagination?.total ??
        0;
      setSearchableStudentsCount(Number(total) || 0);
    } catch (err) {
      console.error("Error fetching searchable students count:", err);
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  const fetchPipelineCounts = React.useCallback(async () => {
    const companyName = industryData?.company_name || industryData?.name;
    if (!companyName) return;

    try {
      setLoadingPipeline(true);
      setLoadingBannerMetrics(true);
      const [
        jobsRes,
        jobAppsCountRes,
        internAppsCountRes,
        projAppsCountRes,
        generalAppsCountRes,
        statusCountRes,
        appsListRes,
      ] = await Promise.allSettled([
        getJobProfiles(companyName),
        getApplicationsCount({ industry: companyName, opportunity_type: 'Job' }),
        getApplicationsCount({ industry: companyName, opportunity_type: 'Internship' }),
        getApplicationsCount({ industry: companyName, opportunity_type: 'Project' }),
        getApplicationsCount({ industry: companyName } as any),
        getApplicationStatusCount(companyName),
        getApplications({ industry: companyName } as any),
      ]);

      // 1. Open Roles (Job Profiles + required_roles, fallback to open Internships)
      let openRoles = 0;
      if (jobsRes.status === 'fulfilled' && jobsRes.value) {
        const dataObj = jobsRes.value?.data || jobsRes.value?.message?.data || jobsRes.value?.message || {};
        let list: any[] = [];
        if (Array.isArray(dataObj)) {
          list = dataObj;
        } else if (Array.isArray(dataObj?.data)) {
          list = dataObj.data;
        }
        const compLower = companyName.trim().toLowerCase();
        const filteredJobs = list.filter((job: any) =>
          !job.industry || String(job.industry).trim().toLowerCase() === compLower
        );
        const openJobs = filteredJobs.filter((job: any) =>
          String(job.status || 'open').trim().toLowerCase() === 'open'
        );
        openRoles = openJobs.length;
      }

      const requiredRolesCount = Array.isArray(industryData?.required_roles)
        ? industryData.required_roles.length
        : 0;
      if (requiredRolesCount > 0) {
        openRoles = openRoles === 0 ? requiredRolesCount : openRoles + requiredRolesCount;
      }

      if (openRoles === 0) {
        try {
          const internRes = await getInternshipList(companyName);
          const internData = internRes?.data || internRes?.message?.data || internRes?.message || {};
          let internList: any[] = [];
          if (Array.isArray(internData)) {
            internList = internData;
          } else if (Array.isArray(internData?.internships)) {
            internList = internData.internships;
          } else if (Array.isArray(internData?.data)) {
            internList = internData.data;
          }
          const openInterns = internList.filter((i: any) =>
            String(i.status || 'open').trim().toLowerCase() === 'open'
          );
          if (openInterns.length > 0) {
            openRoles = openInterns.length;
          }
        } catch (_) {}
      }

      // 2. Unified Application & Pipeline Counts across Job + Internship + Project (matching Banner & KPIs)
      const extractCounts = (settledRes: PromiseSettledResult<any>): Record<string, number> => {
        if (settledRes.status !== 'fulfilled' || !settledRes.value) return {};
        const val = settledRes.value;
        const data = val?.data?.data || val?.message?.data || val?.data || val?.message || val;
        if (data && typeof data === 'object' && !Array.isArray(data)) {
          const res: Record<string, number> = {};
          for (const [k, v] of Object.entries(data)) {
            const num = Number(v);
            if (!isNaN(num)) {
              res[k] = num;
            }
          }
          return res;
        }
        return {};
      };

      const jobCounts = extractCounts(jobAppsCountRes);
      const internCounts = extractCounts(internAppsCountRes);
      const projCounts = extractCounts(projAppsCountRes);
      const generalCounts = extractCounts(generalAppsCountRes);
      const statusCounts = extractCounts(statusCountRes);

      let rawAppsList: any[] = [];
      if (appsListRes.status === 'fulfilled' && appsListRes.value) {
        const val = appsListRes.value;
        const data = val?.data?.data || val?.message?.data || val?.data || val?.message || val;
        if (Array.isArray(data)) {
          rawAppsList = data;
        } else if (data && typeof data === 'object' && Array.isArray(data.data)) {
          rawAppsList = data.data;
        }
      }

      const aggregatedStatusMap: Record<string, number> = {};
      const addCountsToMap = (counts: Record<string, number>) => {
        for (const [status, count] of Object.entries(counts)) {
          const normKey = status.trim();
          aggregatedStatusMap[normKey] = (aggregatedStatusMap[normKey] || 0) + count;
        }
      };

      const oppTypeTotal =
        Object.values(jobCounts).reduce((a, b) => a + b, 0) +
        Object.values(internCounts).reduce((a, b) => a + b, 0) +
        Object.values(projCounts).reduce((a, b) => a + b, 0);

      if (oppTypeTotal > 0) {
        addCountsToMap(jobCounts);
        addCountsToMap(internCounts);
        addCountsToMap(projCounts);
      } else if (Object.keys(generalCounts).length > 0) {
        addCountsToMap(generalCounts);
      } else if (Object.keys(statusCounts).length > 0) {
        addCountsToMap(statusCounts);
      }

      const aggregatedTotal = Object.values(aggregatedStatusMap).reduce((a, b) => a + b, 0);
      if (rawAppsList.length > aggregatedTotal) {
        Object.keys(aggregatedStatusMap).forEach((k) => delete aggregatedStatusMap[k]);
        for (const app of rawAppsList) {
          const status = String(app?.status || 'Applied').trim();
          aggregatedStatusMap[status] = (aggregatedStatusMap[status] || 0) + 1;
        }
      }

      const getStageCount = (...keys: string[]) => {
        let sum = 0;
        const targets = keys.map((k) => k.toLowerCase().trim());
        for (const [k, v] of Object.entries(aggregatedStatusMap)) {
          if (targets.includes(k.toLowerCase().trim())) {
            sum += Number(v) || 0;
          }
        }
        return sum;
      };

      const totalApplications = Object.values(aggregatedStatusMap).reduce((a, b) => a + (Number(b) || 0), 0);
      const inPipeline = getStageCount('Shortlisted', 'Tech Interview', 'Final', 'HR');
      const totalHired = getStageCount('Selected', 'Accepted', 'Hired');

      setApplicationsReceivedCount(totalApplications);
      setInPipelineCount(inPipeline);
      setOffersExtendedCount(totalHired);
      setOpenRolesCount(openRoles);
      setBannerApplicationsCount(totalApplications);
      setBannerHiredCount(totalHired);

      const counts = initialPipelineStages.map((stage) =>
        stage.apiKey === 'Selected'
          ? getStageCount('Selected', 'Accepted', 'Hired')
          : getStageCount(stage.apiKey)
      );
      const maxCount = Math.max(...counts, 1);

      const updatedStages = initialPipelineStages.map((stage, idx) => {
        const count = counts[idx];
        return {
          ...stage,
          count,
          width: `${Math.max((count / maxCount) * 100, 5)}%` as any,
        };
      });

      setPipelineData(updatedStages);
    } catch (err) {
      console.error("Error fetching pipeline counts:", err);
    } finally {
      setLoadingPipeline(false);
      setLoadingBannerMetrics(false);
    }
  }, [industryData]);

  React.useEffect(() => {
    fetchSearchableStudents();
  }, [fetchSearchableStudents]);

  React.useEffect(() => {
    fetchPipelineCounts();
  }, [fetchPipelineCounts]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      refreshIndustryData(),
      fetchSearchableStudents(),
      fetchPipelineCounts(),
      fetchSubscription(),
    ]);
    setRefreshing(false);
  }, [refreshIndustryData, fetchSearchableStudents, fetchPipelineCounts, fetchSubscription]);

  const dynamicStats = React.useMemo(() => [
    { id: 1, title: "SEARCHABLE STUDENTS", value: loadingStudents ? "..." : searchableStudentsCount.toLocaleString(), icon: Users, color: "#0A8099", bg: "rgba(10, 128, 153, 0.08)" },
    { id: 2, title: "APPLICATIONS RECEIVED", value: loadingPipeline ? "..." : applicationsReceivedCount.toLocaleString(), icon: ClipboardList, color: "#64748B", bg: "rgba(100, 116, 139, 0.08)" },
    { id: 3, title: "IN PIPELINE / SHORTLISTED", value: loadingPipeline ? "..." : inPipelineCount.toLocaleString(), icon: Award, color: "#F59E0B", bg: "rgba(245, 158, 11, 0.08)" },
    { id: 4, title: "OFFERS EXTENDED", value: loadingPipeline ? "..." : offersExtendedCount.toLocaleString(), icon: Zap, color: "#16A34A", bg: "rgba(22, 163, 74, 0.08)" }
  ], [loadingStudents, searchableStudentsCount, loadingPipeline, applicationsReceivedCount, inPipelineCount, offersExtendedCount]);
  
  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView 
        style={styles.container} 
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.content}>
          <Animated.View entering={FadeInUp.delay(100)} style={styles.header}>
            <View style={styles.headerRow}>
              <Text style={styles.title}>Overview</Text>
              <View style={styles.headerBadge}>
                <LayoutDashboard size={10} color={colors.purple[600]} />
                <Text style={styles.headerBadgeText}>DASHBOARD SUMMARY</Text>
              </View>
            </View>
            <Text style={styles.subtitle}>Here is your recruitment overview today</Text>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(150)} style={{ marginBottom: 12 }}>
            <RoleBannerWidget 
              fullName={userFullName || 'HR Team'} 
              date={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
              role="Industry Dashboard"
              imageUrl={userImage}
              onEditPress={() => navigation.navigate('Company Profile')}
              progress={100}
              metrics={[
                {
                  label: 'Open Roles',
                  value: loadingBannerMetrics ? '...' : openRolesCount,
                  iconName: 'Briefcase',
                },
                {
                  label: 'Applications',
                  value: loadingBannerMetrics ? '...' : (bannerApplicationsCount || applicationsReceivedCount),
                  iconName: 'Users',
                },
                {
                  label: 'Hired',
                  value: loadingBannerMetrics ? '...' : (bannerHiredCount || offersExtendedCount),
                  iconName: 'Award',
                },
              ]}
              theme="purple"
            />
          </Animated.View>

          {/* Dedicated Active Subscription Plan Module */}
          <Animated.View entering={FadeInUp.delay(180)} style={styles.subscriptionModuleWrapper}>
            {activePlan ? (
              <TouchableOpacity 
                style={styles.activePlanCard} 
                activeOpacity={0.88}
                onPress={() => navigation.navigate('Plans')}
              >
                <View style={styles.activePlanHeader}>
                  <View style={styles.activePlanLiveTag}>
                    <View style={styles.pulseDot} />
                    <Text style={styles.activePlanLiveText}>CURRENT ACTIVE PLAN</Text>
                  </View>
                  <View style={styles.activePlanBadge}>
                    <ShieldCheck size={12} color="#059669" />
                    <Text style={styles.activePlanBadgeText}>Active Subscription</Text>
                  </View>
                </View>

                <View style={styles.activePlanBody}>
                  <View style={styles.activePlanIconWrap}>
                    <Crown size={22} color="#7C3AED" />
                  </View>
                  <View style={styles.activePlanDetails}>
                    <Text style={styles.activePlanName} numberOfLines={1}>
                      {activePlan.package_name || 'Industry Pro Package'}
                    </Text>
                    <Text style={styles.activePlanValidity}>
                      {activePlan.remaining_days !== undefined
                        ? `✓ Full Access • ${activePlan.remaining_days} days remaining`
                        : activePlan.end_date
                        ? `✓ Valid until ${activePlan.end_date}`
                        : '✓ Pro Package Features Active'}
                    </Text>
                  </View>
                  <View style={styles.activePlanArrow}>
                    <ChevronRight size={18} color="#64748B" />
                  </View>
                </View>

                <View style={styles.activePlanFooter}>
                  <View style={styles.activePlanFeatureRow}>
                    <CheckCircle2 size={13} color="#10B981" />
                    <Text style={styles.activePlanFeatureText}>Candidate Database & Hiring Unlocked</Text>
                  </View>
                  <Text style={styles.managePlanLink}>Manage Plan →</Text>
                </View>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity 
                style={styles.upgradePlanCard} 
                activeOpacity={0.88}
                onPress={() => navigation.navigate('Plans')}
              >
                <View style={styles.upgradePlanLeft}>
                  <View style={styles.upgradeIconWrap}>
                    <Crown size={20} color="#7C3AED" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      <Text style={styles.upgradeTitle}>Industry Pro Package</Text>
                      <View style={styles.proTag}>
                        <Text style={styles.proTagText}>PRO</Text>
                      </View>
                    </View>
                    <Text style={styles.upgradeSubtitle} numberOfLines={1}>
                      Unlock student database & unlimited postings
                    </Text>
                  </View>
                </View>
                <View style={styles.upgradeBtn}>
                  <Text style={styles.upgradeBtnText}>View Plans</Text>
                  <ChevronRight size={13} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            )}
          </Animated.View>
        </View>

        {/* Stats Grid */}
        <Animated.View entering={FadeInRight.delay(200)} style={styles.statsGrid}>
          {dynamicStats.map((stat) => (
             <View key={stat.id} style={styles.statWrapper}>
               <StatsCard 
                 title={stat.title} 
                 value={stat.value} 
                 icon={stat.icon} 
                 color={stat.color} 
               />
             </View>
          ))}
        </Animated.View>

        <View style={styles.contentBottom}>


          {/* Pipeline & Quick Actions */}
          <Animated.View entering={FadeInUp.delay(400)} style={styles.bottomSection}>
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>Application Pipeline</Text>
                {loadingPipeline && <ActivityIndicator size="small" color={colors.purple[600]} />}
              </View>
              <View style={styles.pipelineContainer}>
                {pipelineData.map((stage: any, idx) => {
                  let StageIcon = ClipboardList;
                  if (idx === 1) StageIcon = Sparkles;
                  else if (idx === 2) StageIcon = UserCheck;
                  else if (idx === 3) StageIcon = MessageSquare;
                  else if (idx === 4) StageIcon = Award;
                  else if (idx === 5) StageIcon = CheckCircle2;

                  return (
                    <View key={idx} style={styles.pipelineRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, width: 125 }}>
                        <StageIcon size={12} color="#64748B" />
                        <Text style={styles.pipelineLabel} numberOfLines={1}>{stage.stage}</Text>
                      </View>
                      <View style={styles.pipelineBarContainer}>
                        <View style={[styles.pipelineBarFill, { width: stage.width || '5%', backgroundColor: colors.purple[600] }]} />
                      </View>
                      <Text style={styles.pipelineCount}>{stage.count}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <View style={[styles.card, { marginTop: 16 }]}>
              <Text style={styles.cardTitle}>Quick Actions</Text>
              <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Internships', { openForm: true })}>
                <View style={[styles.actionIconBox, { backgroundColor: 'rgba(10, 128, 153, 0.1)' }]}>
                  <Briefcase size={16} color={colors.purple[600]} />
                </View>
                <Text style={styles.actionBtnText}>Post New Internship</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Projects', { openForm: true })}>
                <View style={[styles.actionIconBox, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}>
                  <Target size={16} color="#3B82F6" />
                </View>
                <Text style={styles.actionBtnText}>Post Live Project</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Job Profiles', { openForm: true })}>
                <View style={[styles.actionIconBox, { backgroundColor: 'rgba(249, 115, 22, 0.1)' }]}>
                  <Briefcase size={16} color="#F97316" />
                </View>
                <Text style={styles.actionBtnText}>Post Job Profile</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Blue-Collar Jobs', { openForm: true })}>
                <View style={[styles.actionIconBox, { backgroundColor: 'rgba(23, 105, 224, 0.1)' }]}>
                  <HardHat size={16} color="#1769E0" />
                </View>
                <Text style={styles.actionBtnText}>Post Blue-Collar Job</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => handleOpenLmsStudio((industryData as any)?.company_email || (industryData as any)?.email)}
              >
                <View style={[styles.actionIconBox, { backgroundColor: 'rgba(147, 51, 234, 0.1)' }]}>
                  <BookOpen size={16} color={colors.purple[600]} />
                </View>
                <Text style={styles.actionBtnText}>LMS Studio</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>

        {/* Referral Card */}
        {((industryData as any)?.user_details?.referal_code || (industryData as any)?.referal_code) && (
          <Animated.View entering={FadeInUp.delay(300)}>
            <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
              <ReferralCardWidget referalCode={(industryData as any)?.user_details?.referal_code || (industryData as any)?.referal_code} role="industry" />
            </View>
          </Animated.View>
        )}

        <View style={styles.footerSpacer} />
      </ScrollView>

      {/* LMS Studio Upgrade Plan Modal */}
      <LmsUpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        role="industry"
        onUpgrade={() => {
          setShowUpgradeModal(false);
          navigation.navigate('Plans');
        }}
      />

      {/* Checking LMS Studio Access Loader */}
      <Modal visible={checkingLms} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="large" color={colors.purple[600]} />
          <Text style={styles.loaderText}>Checking LMS Studio access...</Text>
        </View>
      </Modal>

      <IndustryGuidelineTour industryEmail={userName || undefined} isFirstLogin={isFirstLogin} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 24 },
  contentBottom: { paddingHorizontal: 16, marginTop: 24 },
  header: { marginBottom: 12, paddingHorizontal: 4 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  headerBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(10, 128, 153, 0.08)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  headerBadgeText: { fontSize: 8, fontWeight: '800', color: colors.purple[600], letterSpacing: 0.5 },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A', fontFamily: typography.fontFamily.display, letterSpacing: -0.5 },
  subtitle: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -2,
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  statWrapper: {
    width: '25%',
    paddingHorizontal: 0,
    marginBottom: 8,
  },

  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#1E293B' },

  bottomSection: { marginBottom: 16 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#64748B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.03, shadowRadius: 8 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B' },
  pipelineContainer: { gap: 16 },
  pipelineRow: { flexDirection: 'row', alignItems: 'center' },
  pipelineLabel: { fontSize: 12, fontWeight: '600', color: '#475569' },
  pipelineBarContainer: { flex: 1, height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, marginHorizontal: 12, overflow: 'hidden' },
  pipelineBarFill: { height: '100%', borderRadius: 4 },
  pipelineCount: { width: 24, textAlign: 'right', fontSize: 13, fontWeight: '800', color: '#1E293B' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 12 },
  actionIconBox: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  actionBtnText: { fontSize: 14, fontWeight: '700', color: '#334155' },
  subscriptionModuleWrapper: {
    marginBottom: 14,
  },
  activePlanCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  activePlanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  activePlanLiveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  activePlanLiveText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#065F46',
    letterSpacing: 0.5,
  },
  activePlanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  activePlanBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#047857',
  },
  activePlanBody: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  activePlanIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(124, 58, 237, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  activePlanDetails: {
    flex: 1,
  },
  activePlanName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 3,
  },
  activePlanValidity: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
  },
  activePlanArrow: {
    paddingLeft: 8,
  },
  activePlanFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  activePlanFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activePlanFeatureText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '500',
  },
  managePlanLink: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.purple[600],
  },
  upgradePlanCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  upgradePlanLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 12,
  },
  upgradeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(124, 58, 237, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proTag: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  proTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  upgradeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  upgradeSubtitle: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.purple[600],
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  upgradeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footerSpacer: { height: 40 },
  loaderOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loaderText: {
    color: '#FFFFFF',
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
  },
});
