import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Dimensions,
  RefreshControl,
  Alert,
  Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { SkeletonLoader } from '@/components/Shared/SkeletonLoader';
import { API_DOMAIN } from '@/config/env';
import {
  MapPin,
  Clock,
  Zap,
  UserCheck,
  PhoneCall,
  CheckCircle2,
  XCircle,
  LayoutDashboard,
  Target,
  X,
  ChevronDown,
  Mail,
  ChevronRight,
  GraduationCap,
  TrendingUp,
  Trophy,
  FileText,
  HelpCircle
} from 'lucide-react-native';
import Animated, { FadeInUp, FadeInRight } from 'react-native-reanimated';
import { useIndustry } from '@/context/IndustryContext';
import { useAuth } from '@/context/AuthContext';
import { 
  getApplications, 
  getAllDropdownData,
  getApplicationsCount,
  getStudentByEmail, 
  updateApplicationStatus 
} from '@/api/industry.services';
import { StudentSkillEndorseSection } from '@/components/industry/StudentSkillEndorseSection';

const resolveOwner = (
  app: any,
  fallbackCompany?: string,
  fallbackUser?: string | null
): string => {
  const candidateOwner =
    app.owner_name ||
    app.recruiter ||
    app.assigned_to ||
    app.owner ||
    app.modified_by;

  const studentEmail = (app.email_id || app.student || "").trim().toLowerCase();

  if (candidateOwner && typeof candidateOwner === 'string') {
    const trimmed = candidateOwner.trim();
    const lower = trimmed.toLowerCase();
    if (
      lower !== 'unknown' &&
      lower !== 'administrator' &&
      lower !== 'admin' &&
      lower !== 'null' &&
      lower !== 'undefined' &&
      lower !== studentEmail &&
      (!studentEmail || !lower.includes(studentEmail))
    ) {
      if (trimmed.includes('@')) {
        const prefix = trimmed.split('@')[0];
        if (prefix.includes('.')) {
          return prefix
            .split('.')
            .map((p: string) => p.charAt(0).toUpperCase() + p.slice(1))
            .join(' ');
        }
        return prefix.charAt(0).toUpperCase() + prefix.slice(1);
      }
      return trimmed;
    }
  }

  const comp = app.industry || app.company_name || app.company || fallbackCompany;
  if (comp && typeof comp === 'string' && comp.trim() && comp.toLowerCase() !== 'unknown') {
    return comp.trim();
  }

  if (fallbackUser && typeof fallbackUser === 'string' && fallbackUser.trim() && fallbackUser.toLowerCase() !== 'unknown') {
    return fallbackUser.trim();
  }

  return "Company";
};

interface Candidate {
  id: string;
  name: string;
  owner: string;
  status: string;
  studentEmail: string;
  internship: string;
  college: string;
  applied_on: string;
  match: number;
  initials: string;
  bgColor: string;
  firstName?: string;
  lastName?: string;
  course?: string;
  department?: string;
  mobileNo?: string;
  resume?: string;
}

interface DropdownOption {
  name: string;
  title: string;
}

export const IndustryPipelineScreen = ({ route, navigation }: any) => {
  const { industryData } = useIndustry();
  const { userFullName } = useAuth();
  const companyName = industryData?.company_name || industryData?.name || "";

  const [activeTab, setActiveTab] = useState("Applied");
  const [candidates, setCandidates] = useState<Record<string, Candidate[]>>({
    "Applied": [],
    "Shortlisted": [],
    "Tech Interview": [],
    "HR": [],
    "Rejected": [],
    "Selected": [],
    "Accepted": [],
    "Interview Scheduled": [],
    "Awarded": []
  });

  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({
    "Applied": 0,
    "Shortlisted": 0,
    "Tech Interview": 0,
    "HR": 0,
    "Rejected": 0,
    "Selected": 0,
    "Accepted": 0,
    "Interview Scheduled": 0,
    "Awarded": 0
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Dropdown / Filter States
  const [opportunityType, setOpportunityType] = useState<string>("Internship");
  const [selectedSubFilter, setSelectedSubFilter] = useState<string>("All");
  const [subFilterOptions, setSubFilterOptions] = useState<DropdownOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState<boolean>(false);
  const [isTypePickerOpen, setIsTypePickerOpen] = useState(false);
  const [isSubPickerOpen, setIsSubPickerOpen] = useState(false);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [studentDetails, setStudentDetails] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [updateStatusLoading, setUpdateStatusLoading] = useState(false);
  const [isStatusPickerOpen, setIsStatusPickerOpen] = useState(false);
  const [showConfirmStatusModal, setShowConfirmStatusModal] = useState(false);

  const tabScrollRef = useRef<ScrollView>(null);

  const currentColumns = useMemo(() => {
    return [
      { id: "Applied", title: "Applied", color: '#1E293B', icon: FileText },
      { id: "Shortlisted", title: "Shortlisted", color: '#3B82F6', icon: UserCheck },
      { id: "Tech Interview", title: "Tech Interview", color: '#F97316', icon: PhoneCall },
      { id: "HR", title: "HR", color: '#8B5CF6', icon: PhoneCall },
      { id: "Rejected", title: "Rejected", color: '#EF4444', icon: XCircle },
      { id: "Selected", title: "Selected", color: '#10B981', icon: CheckCircle2 },
      { id: "Accepted", title: "Accepted", color: '#0D9488', icon: CheckCircle2 }
    ];
  }, [opportunityType]);

  const fetchApplications = useCallback(async (
    compName: string,
    type: string,
    subFilter: string,
    isRefresh = false
  ) => {
    try {
      if (!isRefresh) setLoading(true);
      const params: any = {
        opportunity_type: type,
        industry: compName
      };

      let effectiveSubFilter = subFilter;
      if (subFilter && subFilter !== "All") {
        if (type === "Project") {
          const matchedOpt = subFilterOptions.find(opt => 
            opt.name === subFilter || 
            opt.title.toLowerCase() === subFilter.toLowerCase() ||
            (opt as any).project_name?.toLowerCase() === subFilter.toLowerCase()
          );
          if (matchedOpt) {
            effectiveSubFilter = matchedOpt.name;
          }
          params.project = effectiveSubFilter;
          params.proect = effectiveSubFilter;
        } else if (type === "Internship") {
          params.internship = subFilter;
        } else if (type === "Job") {
          params.job_profile = subFilter;
        }
      }

      const [response, responseCount] = await Promise.all([
        getApplications(params),
        getApplicationsCount(params).catch(err => {
          console.error("Error fetching application counts:", err);
          return null;
        })
      ]);

      let apiData =
        response?.data?.data ||
        response?.message?.data ||
        (Array.isArray(response?.data) ? response.data : []) ||
        (Array.isArray(response?.message) ? response.message : []) ||
        (Array.isArray(response) ? response : []);

      // Fallback: If filtering for a specific project returned 0, fetch all company project apps and filter client-side
      if (type === "Project" && subFilter !== "All" && (!Array.isArray(apiData) || apiData.length === 0)) {
        try {
          const allAppsRes = await getApplications({ opportunity_type: "Project", industry: compName });
          const allApps = allAppsRes?.data?.data || allAppsRes?.message?.data || (Array.isArray(allAppsRes?.data) ? allAppsRes.data : []) || (Array.isArray(allAppsRes?.message) ? allAppsRes.message : []) || (Array.isArray(allAppsRes) ? allAppsRes : []);
          if (Array.isArray(allApps) && allApps.length > 0) {
            apiData = allApps.filter((app: any) => {
              const p = (app.project || "").toLowerCase();
              const target = subFilter.toLowerCase();
              const targetEff = effectiveSubFilter.toLowerCase();
              return p === target || p === targetEff || p.includes(target) || target.includes(p);
            });
          }
        } catch (e) {
          // ignore fallback error
        }
      }

      if (Array.isArray(apiData)) {
        const newCandidates: Record<string, Candidate[]> = {
          "Applied": [],
          "Shortlisted": [],
          "Tech Interview": [],
          "HR": [],
          "Rejected": [],
          "Selected": [],
          "Accepted": []
        };

        apiData.forEach((app: any) => {
          const email = app.email_id || app.student || "Student";
          
          const nameVal = app.first_name && app.last_name 
            ? `${app.first_name} ${app.last_name}` 
            : app.student_name || email.split('@')[0];

          const initialsVal = app.first_name
            ? (app.first_name.charAt(0) + (app.last_name ? app.last_name.charAt(0) : "")).toUpperCase()
            : email.charAt(0).toUpperCase();

          const bgColors = ['#EF4444', '#3B82F6', '#10B981', '#6366F1', '#F59E0B', '#8B5CF6'];
          const randomColor = bgColors[Math.floor(Math.random() * bgColors.length)];

          const projectDisplay = subFilterOptions.find(o => o.name === app.project)?.title || app.project || app.internship || app.job_profile || "Unknown";

          const candidateOwner = resolveOwner(app, compName || companyName, userFullName);

          const candidate: Candidate = {
            id: app.name || Math.random().toString(),
            name: nameVal,
            owner: candidateOwner,
            status: app.status || "Applied",
            studentEmail: email,
            internship: projectDisplay,
            initials: initialsVal,
            bgColor: randomColor,
            college: app.college || (app.course && app.department ? `${app.course} (${app.department})` : "N/A"),
            applied_on: app.applied_on ? new Date(app.applied_on).toLocaleDateString() : "N/A",
            match: Math.round(app.match_score) || 0,
            firstName: app.first_name,
            lastName: app.last_name,
            course: app.course,
            department: app.department,
            mobileNo: app.mobile_no,
            resume: app.resume || ""
          };

          if (newCandidates[candidate.status]) {
            newCandidates[candidate.status].push(candidate);
          } else {
            newCandidates["Applied"].push(candidate);
          }
        });

        setCandidates(newCandidates);
      }

      let countData: any = {};
      if (responseCount) {
        if (responseCount.message && typeof responseCount.message === 'object') {
          if (responseCount.message.data && typeof responseCount.message.data === 'object') {
            countData = responseCount.message.data;
          } else {
            countData = responseCount.message;
          }
        } else if (responseCount.data && typeof responseCount.data === 'object') {
          if (responseCount.data.data && typeof responseCount.data.data === 'object') {
            countData = responseCount.data.data;
          } else {
            countData = responseCount.data;
          }
        } else {
          countData = responseCount;
        }
      }
      setStatusCounts({
        "Applied": countData.Applied || 0,
        "Shortlisted": countData.Shortlisted || 0,
        "Tech Interview": countData["Tech Interview"] || 0,
        "HR": countData.HR || 0,
        "Rejected": countData.Rejected || 0,
        "Selected": countData.Selected || 0,
        "Accepted": countData.Accepted || 0
      });

    } catch (err: any) {
      console.error("Error fetching applications:", err);
      if (err?.status === 404 || err?.message?.includes("404")) {
        setCandidates({
          "Applied": [],
          "Shortlisted": [],
          "Tech Interview": [],
          "HR": [],
          "Rejected": [],
          "Selected": [],
          "Interview Scheduled": [],
          "Awarded": []
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (companyName) {
        const typeParam = route?.params?.type;
        const projectParam = route?.params?.project;
        const internshipParam = route?.params?.internship;
        const jobParam = route?.params?.job_profile;

        let resolvedType = "Internship";
        let resolvedSubFilter = "All";

        if (typeParam) {
          const typeLower = typeParam.toLowerCase();
          if (typeLower === "project") resolvedType = "Project";
          else if (typeLower === "internship" || typeLower === "internships") resolvedType = "Internship";
          else if (typeLower === "job" || typeLower === "job_profile") resolvedType = "Job";
        }
        if (resolvedType === "Project" && projectParam) {
          resolvedSubFilter = projectParam;
        } else if (resolvedType === "Internship" && internshipParam) {
          resolvedSubFilter = internshipParam;
        } else if (resolvedType === "Job" && jobParam) {
          resolvedSubFilter = jobParam;
        }

        setOpportunityType(resolvedType);
        setSelectedSubFilter(resolvedSubFilter);
        setActiveTab("Applied");
        fetchApplications(companyName, resolvedType, resolvedSubFilter, true);
      }

      return () => {
        // Clear params on blur so it opens fresh next time
        navigation.setParams({
          type: undefined,
          project: undefined,
          internship: undefined,
          job_profile: undefined
        });
      };
    }, [
      companyName, 
      route?.params?.type, 
      route?.params?.project, 
      route?.params?.internship, 
      route?.params?.job_profile, 
      fetchApplications, 
      navigation
    ])
  );

  // Load sub-filter options when type or companyName changes
  useEffect(() => {
    const loadSubOptions = async () => {
      if (!companyName) return;
      try {
        setLoadingOptions(true);
        const res = await getAllDropdownData({
          opportunity_type: opportunityType,
          industry: companyName
        });
        const responseData = res?.data || res?.message?.data || res || [];
        const options: DropdownOption[] = Array.isArray(responseData)
          ? responseData.map((item: any) => ({
              name: item.name || item,
              title: item.project_name || item.title || item.name || item
            }))
          : [];
        setSubFilterOptions(options);
      } catch (err) {
        console.error("Error loading options:", err);
        setSubFilterOptions([]);
      } finally {
        setLoadingOptions(false);
      }
    };

    loadSubOptions();
  }, [opportunityType, companyName]);

  const handleOpportunityTypeChange = (type: string) => {
    setOpportunityType(type);
    setSelectedSubFilter("All");
    setActiveTab("Applied");
    if (companyName) {
      fetchApplications(companyName, type, "All");
    }
  };

  const handleSubFilterChange = (filter: string) => {
    setSelectedSubFilter(filter);
    if (companyName) {
      fetchApplications(companyName, opportunityType, filter);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchApplications(companyName, opportunityType, selectedSubFilter, true);
  };

  const handleCardClick = async (candidate: Candidate) => {
    setSelectedCandidate(candidate);
    setSelectedStatus(candidate.status);
    setIsModalOpen(true);
    setLoadingDetails(true);

    // Set fallback details immediately from the card
    setStudentDetails({
      name: candidate.studentEmail,
      first_name: candidate.firstName || "",
      last_name: candidate.lastName || "",
      college: candidate.college || "",
      course: candidate.course || "",
      stream: candidate.department || ""
    });

    try {
      const response = await getStudentByEmail(candidate.studentEmail);
      const data = response?.message?.data || response?.data || response;
      if (data) {
        setStudentDetails(data);
      }
    } catch (err) {
      console.error("Failed to fetch student details", err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const confirmStatusChange = async () => {
    if (!selectedCandidate) return;
    try {
      setShowConfirmStatusModal(false);
      setUpdateStatusLoading(true);
      await updateApplicationStatus(selectedCandidate.id, selectedStatus);
      await fetchApplications(companyName, opportunityType, selectedSubFilter);
      setSelectedCandidate(prev => prev ? { ...prev, status: selectedStatus } : null);
      setIsModalOpen(false);
      setTimeout(() => {
        Alert.alert("Success", `Status updated to ${selectedStatus}`);
      }, 100);
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to update status");
    } finally {
      setUpdateStatusLoading(false);
    }
  };

  const activeColor = currentColumns.find(c => c.id === activeTab)?.color || colors.purple[600];

  const selectedSubFilterTitle = useMemo(() => {
    if (selectedSubFilter === 'All') return 'All';
    const match = subFilterOptions.find(o => o.name === selectedSubFilter);
    return match ? match.title.trim() : selectedSubFilter;
  }, [selectedSubFilter, subFilterOptions]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Pipeline</Text>
          <View style={styles.headerBadge}>
            <LayoutDashboard size={10} color={colors.purple[600]} />
            <Text style={styles.headerBadgeText}>CANDIDATE WORKFLOW</Text>
          </View>
        </View>
        <Text style={styles.subtitle}>Manage your talent acquisition funnel</Text>
      </View>

      {/* Dropdown Filters Row */}
      <View style={styles.filtersRow}>
        {/* Opportunity Type Selector */}
        <TouchableOpacity 
          style={styles.dropdownButton}
          onPress={() => setIsTypePickerOpen(true)}
        >
          <Text style={styles.dropdownLabel}>Type</Text>
          <View style={styles.dropdownValueRow}>
            <Text style={styles.dropdownValueText} numberOfLines={1}>
              {opportunityType === 'Internship' ? 'Internships' : opportunityType === 'Project' ? 'Projects' : 'Jobs'}
            </Text>
            <ChevronDown size={14} color="#64748B" />
          </View>
        </TouchableOpacity>

        {/* Sub-filter Selector */}
        <TouchableOpacity 
          style={[styles.dropdownButton, { marginLeft: 10 }]}
          onPress={() => setIsSubPickerOpen(true)}
          disabled={loadingOptions}
        >
          <Text style={styles.dropdownLabel}>
            {opportunityType === 'Project' ? 'Project' : opportunityType === 'Internship' ? 'Internship' : 'Job'}
          </Text>
          <View style={styles.dropdownValueRow}>
            {loadingOptions ? (
              <ActivityIndicator size="small" color={colors.purple[600]} style={{ marginRight: 4 }} />
            ) : null}
            <Text style={styles.dropdownValueText} numberOfLines={1}>
              {selectedSubFilterTitle}
            </Text>
            <ChevronDown size={14} color="#64748B" />
          </View>
        </TouchableOpacity>
      </View>

      {/* Custom Tabs */}
      <View style={styles.tabsContainer}>
        <ScrollView
          ref={tabScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContent}
        >
          {currentColumns.map((col) => {
            const isActive = activeTab === col.id;
            return (
              <TouchableOpacity
                key={col.id}
                onPress={() => setActiveTab(col.id)}
                style={[
                  styles.tabItem,
                  isActive && { backgroundColor: `${col.color}15`, borderColor: col.color }
                ]}
              >
                <View style={[styles.tabDot, { backgroundColor: col.color }]} />
                <Text style={[
                  styles.tabText,
                  isActive && { color: col.color, fontWeight: '800' }
                ]}>{col.title}</Text>
                <View style={[
                  styles.tabCountBadge,
                  { backgroundColor: isActive ? col.color : '#E2E8F0' }
                ]}>
                  <Text style={[
                    styles.tabCountText,
                    { color: isActive ? '#FFF' : '#64748B' }
                  ]}>{statusCounts[col.id] || 0}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content */}
      <Animated.ScrollView
        key={activeTab}
        entering={FadeInRight.duration(300)}
        style={styles.mainContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={activeColor} />
        }
      >
        <View style={styles.stageHero}>
          <View style={[styles.heroIconBox, { backgroundColor: `${activeColor}10` }]}>
            {React.createElement(currentColumns.find(c => c.id === activeTab)?.icon || Mail, { size: 24, color: activeColor })}
          </View>
          <View>
            <Text style={[styles.heroTitle, { color: activeColor }]}>{activeTab}</Text>
            <Text style={styles.heroSubtitle}>{statusCounts[activeTab] || 0} candidates in this stage</Text>
          </View>
        </View>

        <View style={styles.cardsList}>
          {loading ? (
            <View style={{ gap: 16 }}>
              {[1, 2, 3].map((key) => (
                <View key={key} style={[styles.candidateCard, { borderLeftWidth: 4, borderLeftColor: '#E2E8F0' }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <SkeletonLoader width={44} height={44} borderRadius={22} />
                      <View style={{ gap: 6 }}>
                        <SkeletonLoader width={120} height={14} />
                        <SkeletonLoader width={80} height={10} />
                      </View>
                    </View>
                    <SkeletonLoader width={40} height={16} borderRadius={8} />
                  </View>
                  <SkeletonLoader width="90%" height={12} style={{ marginBottom: 6 }} />
                  <SkeletonLoader width="50%" height={12} style={{ marginBottom: 12 }} />
                  <View style={{ height: 1, backgroundColor: '#F1F5F9', marginVertical: 12 }} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <SkeletonLoader width={100} height={12} />
                    <SkeletonLoader width={80} height={16} borderRadius={4} />
                  </View>
                </View>
              ))}
            </View>
          ) : candidates[activeTab]?.length > 0 ? (
            candidates[activeTab].map((candidate, cIdx) => (
              <Animated.View 
                key={candidate.id} 
                entering={FadeInUp.delay(cIdx * 50)}
              >
                <TouchableOpacity 
                  style={[styles.candidateCard, { borderLeftWidth: 4, borderLeftColor: activeColor }]}
                  onPress={() => handleCardClick(candidate)}
                >
                  <View style={styles.cardMain}>
                    <View style={[styles.avatarCircle, { backgroundColor: candidate.bgColor + '20' }]}>
                      <Text style={[styles.avatarCircleText, { color: candidate.bgColor }]}>{candidate.initials}</Text>
                    </View>
                    <View style={styles.candidateInfo}>
                      <View style={styles.nameRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1, paddingRight: 6 }}>
                          <Text style={styles.candidateName} numberOfLines={1}>{candidate.name}</Text>
                          <CheckCircle2 size={12} color="#0A8099" />
                        </View>
                        <View style={styles.matchBadgeCapsule}>
                          <TrendingUp size={10} color="#10B981" />
                          <Text style={styles.matchBadgeCapsuleText}>{candidate.match}%</Text>
                        </View>
                      </View>
                      <Text style={styles.candidateEmail} numberOfLines={1}>{candidate.studentEmail}</Text>
                      
                      <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                          <GraduationCap size={12} color="#94A3B8" />
                          <Text style={styles.metaText} numberOfLines={1}>{candidate.college}</Text>
                        </View>
                      </View>
                    </View>
                    <ChevronRight size={18} color="#CBD5E1" />
                  </View>

                  <View style={styles.cardFooter}>
                    <View style={styles.footerItem}>
                      <Clock size={12} color="#64748B" />
                      <Text style={styles.footerText}>Applied on {candidate.applied_on}</Text>
                    </View>
                    {candidate.owner && candidate.owner.toLowerCase() !== 'unknown' ? (
                      <View style={styles.ownerBadge}>
                        <Text style={styles.ownerText} numberOfLines={1}>Owner: {candidate.owner}</Text>
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              </Animated.View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <Mail size={32} color="#E2E8F0" />
              </View>
              <Text style={styles.emptyStateTitle}>No Candidates Yet</Text>
              <Text style={styles.emptyStateText}>Applications in the '{activeTab}' stage will appear here.</Text>
            </View>
          )}
        </View>
        <View style={{ height: 100 }} />
      </Animated.ScrollView>

      {/* Student Details Modal */}
      <Modal
        visible={isModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          if (showConfirmStatusModal) {
            setShowConfirmStatusModal(false);
          } else if (isStatusPickerOpen) {
            setIsStatusPickerOpen(false);
          } else {
            setIsModalOpen(false);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderContent}>
                <View style={[styles.modalAvatar, { backgroundColor: selectedCandidate?.bgColor || colors.purple[600] }]}>
                  <Text style={styles.modalAvatarText}>{selectedCandidate?.initials || "S"}</Text>
                </View>
                <View>
                  <Text style={styles.modalTitle}>{selectedCandidate?.name || "Student Details"}</Text>
                  <Text style={styles.modalSubtitle}>{selectedCandidate?.college || "Application Record"}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setIsModalOpen(false)} style={styles.closeBtn}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {loadingDetails ? (
                <View style={styles.detailsLoading}>
                  <ActivityIndicator color={colors.purple[600]} />
                </View>
              ) : studentDetails ? (
                <View style={styles.detailsList}>
                  <View style={styles.detailsCard}>
                    {[
                      { label: "Email", value: studentDetails.name || studentDetails.email_id },
                      { label: "First Name", value: studentDetails.first_name },
                      { label: "Last Name", value: studentDetails.last_name },
                      { label: "College", value: studentDetails.college },
                      { label: "Stream", value: studentDetails.stream || studentDetails.department },
                      { label: "Course", value: studentDetails.course },
                    ].map((item, idx) => (
                      <View key={idx} style={styles.detailItem}>
                        <Text style={styles.detailLabel}>{item.label}</Text>
                        <Text style={styles.detailValue}>{item.value || "N/A"}</Text>
                      </View>
                    ))}
                  </View>

                  {(selectedCandidate?.resume || studentDetails?.resume) ? (
                    <View style={[styles.detailsCard, { marginTop: 12, paddingVertical: 12 }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', display: 'flex', width: '100%' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <FileText size={16} color="#F97316" style={{ marginRight: 8 }} />
                          <Text style={[styles.detailLabel, { marginBottom: 0 }]}>RESUME</Text>
                        </View>
                        <TouchableOpacity 
                          onPress={() => {
                            const url = selectedCandidate?.resume || studentDetails?.resume || "";
                            const fullUrl = url.startsWith('http') ? url : `${API_DOMAIN}${url}`;
                            Linking.openURL(fullUrl).catch(err => {
                              console.error("Failed to open URL:", err);
                              Alert.alert("Error", "Could not open the resume link.");
                            });
                          }}
                        >
                          <Text style={{ color: '#F97316', fontWeight: '800', fontSize: 13 }}>View Resume</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  <StudentSkillEndorseSection
                    studentEmail={studentDetails?.name || studentDetails?.email_id || selectedCandidate?.studentEmail}
                    companyName={companyName || ""}
                  />

                  <View style={styles.updateStatusSection}>
                    <View style={styles.sectionHeader}>
                      <Target size={16} color="#F97316" />
                      <Text style={styles.sectionHeaderText}>UPDATE PIPELINE STATUS</Text>
                    </View>

                    <TouchableOpacity 
                      style={styles.pickerTrigger}
                      onPress={() => setIsStatusPickerOpen(true)}
                    >
                      <Zap size={16} color="#64748B" />
                      <Text style={styles.pickerTriggerText}>{selectedStatus}</Text>
                      <ChevronDown size={16} color="#64748B" />
                    </TouchableOpacity>

                    {selectedStatus !== selectedCandidate?.status && (
                      <TouchableOpacity 
                        style={styles.confirmBtn}
                        onPress={() => setShowConfirmStatusModal(true)}
                        disabled={updateStatusLoading}
                      >
                        {updateStatusLoading ? (
                          <ActivityIndicator color="#FFF" size="small" />
                        ) : (
                          <Text style={styles.confirmBtnText}>Confirm Status Change</Text>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ) : (
                <View style={styles.noDetails}>
                  <Text style={styles.noDetailsText}>No details found for this student.</Text>
                </View>
              )}
            </ScrollView>
          </View>

          {/* Status Picker Overlay */}
          {isStatusPickerOpen && (
            <TouchableOpacity 
              style={[StyleSheet.absoluteFill, styles.pickerOverlay, { zIndex: 9000 }]} 
              activeOpacity={1} 
              onPress={() => setIsStatusPickerOpen(false)}
            >
              <View style={styles.pickerContent}>
                <Text style={styles.pickerHeader}>Select Status</Text>
                {currentColumns.map((col) => (
                  <TouchableOpacity
                    key={col.id}
                    style={[
                      styles.pickerItem,
                      selectedStatus === col.id && styles.pickerItemActive
                    ]}
                    onPress={() => {
                      setSelectedStatus(col.id);
                      setIsStatusPickerOpen(false);
                    }}
                  >
                    <Text style={[
                      styles.pickerItemText,
                      selectedStatus === col.id && styles.pickerItemTextActive
                    ]}>{col.title}</Text>
                    {selectedStatus === col.id && <CheckCircle2 size={16} color={colors.purple[600]} />}
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableOpacity>
          )}

          {/* Confirm Status Change Overlay */}
          {showConfirmStatusModal && (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }]}>
               <View style={{ backgroundColor: 'white', padding: 24, borderRadius: 16, width: '85%', alignItems: 'center' }}>
                  <HelpCircle size={40} color="#F97316" style={{ marginBottom: 16 }} />
                  <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8, textAlign: 'center', color: '#1E293B' }}>
                     Confirm Status Change
                  </Text>
                  <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', marginBottom: 20, lineHeight: 18 }}>
                    Are you sure you want to change the status of {selectedCandidate?.name} to "{selectedStatus}"?
                  </Text>
                  <View style={{ flexDirection: 'row', width: '100%', justifyContent: 'space-between' }}>
                     <TouchableOpacity 
                       style={{ flex: 1, marginRight: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center' }} 
                       onPress={() => setShowConfirmStatusModal(false)}
                     >
                       <Text style={{ color: '#64748B', fontWeight: 'bold' }}>Cancel</Text>
                     </TouchableOpacity>
                     <TouchableOpacity 
                       style={{ flex: 1, marginLeft: 8, backgroundColor: '#F97316', padding: 12, borderRadius: 12, alignItems: 'center' }} 
                       onPress={confirmStatusChange}
                       disabled={updateStatusLoading}
                     >
                       {updateStatusLoading ? (
                         <ActivityIndicator color="#FFF" size="small" />
                       ) : (
                         <Text style={{ color: 'white', fontWeight: 'bold' }}>Confirm</Text>
                       )}
                     </TouchableOpacity>
                  </View>
               </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Opportunity Type Picker Modal */}
      <Modal
        visible={isTypePickerOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsTypePickerOpen(false)}
      >
        <TouchableOpacity 
          style={styles.pickerOverlay} 
          activeOpacity={1} 
          onPress={() => setIsTypePickerOpen(false)}
        >
          <View style={styles.pickerContent}>
            <Text style={styles.pickerHeader}>Select Type</Text>
            {[
              { id: 'Internship', label: 'Internships' },
              { id: 'Project', label: 'Projects' },
              { id: 'Job', label: 'Jobs' }
            ].map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.pickerItem,
                  opportunityType === item.id && styles.pickerItemActive
                ]}
                onPress={() => {
                  handleOpportunityTypeChange(item.id);
                  setIsTypePickerOpen(false);
                }}
              >
                <Text style={[
                  styles.pickerItemText,
                  opportunityType === item.id && styles.pickerItemTextActive
                ]}>{item.label}</Text>
                {opportunityType === item.id && <CheckCircle2 size={16} color={colors.purple[600]} />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Sub-Filter Picker Modal */}
      <Modal
        visible={isSubPickerOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsSubPickerOpen(false)}
      >
        <TouchableOpacity 
          style={styles.pickerOverlay} 
          activeOpacity={1} 
          onPress={() => setIsSubPickerOpen(false)}
        >
          <View style={styles.pickerContent}>
            <Text style={styles.pickerHeader}>Select Option</Text>
            <ScrollView style={{ maxHeight: 300 }}>
              <TouchableOpacity
                style={[
                  styles.pickerItem,
                  selectedSubFilter === 'All' && styles.pickerItemActive
                ]}
                onPress={() => {
                  handleSubFilterChange('All');
                  setIsSubPickerOpen(false);
                }}
              >
                <Text style={[
                  styles.pickerItemText,
                  selectedSubFilter === 'All' && styles.pickerItemTextActive
                ]}>All</Text>
                {selectedSubFilter === 'All' && <CheckCircle2 size={16} color={colors.purple[600]} />}
              </TouchableOpacity>
              {subFilterOptions.map((opt) => (
                <TouchableOpacity
                  key={opt.name}
                  style={[
                    styles.pickerItem,
                    selectedSubFilter === opt.name && styles.pickerItemActive
                  ]}
                  onPress={() => {
                    handleSubFilterChange(opt.name);
                    setIsSubPickerOpen(false);
                  }}
                >
                  <Text style={[
                    styles.pickerItemText,
                    selectedSubFilter === opt.name && styles.pickerItemTextActive
                  ]}>{opt.title.trim()}</Text>
                  {selectedSubFilter === opt.name && <CheckCircle2 size={16} color={colors.purple[600]} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* End of Pickers */}

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF' },
  loadingText: { marginTop: 12, fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 1 },
  
  header: { paddingHorizontal: 20, paddingTop: 16, marginBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  headerBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(10, 128, 153, 0.08)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  headerBadgeText: { fontSize: 8, fontWeight: '800', color: colors.purple[600], letterSpacing: 0.5 },
  title: { fontSize: 28, fontWeight: '800', color: '#0F172A', fontFamily: typography.fontFamily.display },
  subtitle: { fontSize: 13, color: '#64748B', fontWeight: '500' },

  filtersRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9'
  },
  dropdownButton: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dropdownLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    textTransform: 'uppercase',
    marginBottom: 2
  },
  dropdownValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  dropdownValueText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
    flex: 1,
    marginRight: 4
  },

  tabsContainer: { backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  tabsContent: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  tabItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: '#F1F5F9', backgroundColor: '#F8FAFC' },
  tabDot: { width: 6, height: 6, borderRadius: 3 },
  tabText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  tabCountBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  tabCountText: { fontSize: 10, fontWeight: '800' },

  mainContent: { flex: 1 },
  stageHero: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, backgroundColor: '#FFF', marginBottom: 8 },
  heroIconBox: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontSize: 20, fontWeight: '800' },
  heroSubtitle: { fontSize: 12, color: '#64748B', fontWeight: '600', marginTop: 2 },

  cardsList: { padding: 16, gap: 16 },
  candidateCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, shadowColor: '#64748B', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 6, elevation: 1, borderWidth: 1, borderColor: '#E2E8F0' },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarCircleText: { fontSize: 16, fontWeight: '800' },
  candidateInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  candidateName: { fontSize: 15, fontWeight: '800', color: '#1E293B' },
  matchBadgeCapsule: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(16, 185, 129, 0.08)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  matchBadgeCapsuleText: { fontSize: 10, fontWeight: '800', color: '#059669' },
  candidateEmail: { fontSize: 12, color: '#64748B', fontWeight: '500', marginBottom: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  metaText: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },

  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerText: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  ownerBadge: { backgroundColor: '#F8FAFC', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#F1F5F9', maxWidth: '48%' },
  ownerText: { fontSize: 10, fontWeight: '700', color: '#94A3B8' },

  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: 40 },
  emptyIconCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  emptyStateTitle: { fontSize: 18, fontWeight: '800', color: '#1E293B', marginBottom: 8 },
  emptyStateText: { fontSize: 14, color: '#94A3B8', textAlign: 'center', lineHeight: 20 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContainer: { backgroundColor: '#F8FAFC', borderTopLeftRadius: 32, borderTopRightRadius: 32, height: '92%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 24, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  modalHeaderContent: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  modalAvatar: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  modalAvatarText: { fontSize: 20, fontWeight: '800', color: '#FFF' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  modalSubtitle: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 },
  closeBtn: { padding: 8, backgroundColor: '#F1F5F9', borderRadius: 12 },

  modalBody: { flex: 1, padding: 20 },
  detailsLoading: { padding: 40, alignItems: 'center' },
  detailsList: { gap: 20 },
  detailsCard: { backgroundColor: '#FFF', borderRadius: 24, padding: 20, borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  detailItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  detailLabel: { fontSize: 11, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5 },
  detailValue: { fontSize: 14, fontWeight: '800', color: '#1E293B', textAlign: 'right', flex: 1, marginLeft: 20 },
  
  updateStatusSection: { backgroundColor: '#FFF', borderRadius: 24, padding: 20, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 40 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  sectionHeaderText: { fontSize: 11, fontWeight: '800', color: '#1E293B', letterSpacing: 0.5 },
  pickerTrigger: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F8FAFC', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  pickerTriggerText: { flex: 1, fontSize: 14, fontWeight: '800', color: '#1E293B' },
  confirmBtn: { backgroundColor: '#F97316', padding: 16, borderRadius: 16, alignItems: 'center', marginTop: 12, shadowColor: '#F97316', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4 },
  confirmBtnText: { color: '#FFF', fontSize: 14, fontWeight: '800' },

  noDetails: { padding: 40, alignItems: 'center' },
  noDetailsText: { color: '#64748B', fontWeight: '600' },

  pickerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  pickerContent: { backgroundColor: '#FFF', borderRadius: 24, padding: 8 },
  pickerHeader: { fontSize: 16, fontWeight: '800', color: '#0F172A', padding: 20, textAlign: 'center', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  pickerItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 16 },
  pickerItemActive: { backgroundColor: 'rgba(10, 128, 153, 0.05)' },
  pickerItemText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  pickerItemTextActive: { color: colors.purple[600], fontWeight: '800' }
});
