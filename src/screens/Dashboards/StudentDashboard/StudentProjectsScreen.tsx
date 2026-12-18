import React, { useState, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert, 
  Modal,
  RefreshControl,
  TextInput,
  Platform
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { API_BASE_URL } from '@/config/env';
import { isApplicationDeadlinePassed } from '@/utils/deadline';
import { 
  Briefcase, 
  CheckCircle2, 
  Calendar, 
  Clock, 
  TrendingUp,
  X,
  Target,
  Trophy,
  Info,
  ArrowRight,
  Search
} from 'lucide-react-native';
import Animated, { FadeInUp, FadeInRight } from 'react-native-reanimated';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { useAuth } from '@/context/AuthContext';
import { SwipeableRow, SwipeAction } from '@/components/Shared/SwipeableRow';
import { OfferLetterModal } from '@/components/Shared/OfferLetterModal';
import { 
  getStudentProjectList, 
  applyOpportunity, 
  getStudentByEmail,
  getStudentApplications,
  updateApplicationStatus
} from '@/api/student.services';

export const StudentProjectsScreen = () => {
  const { userName } = useAuth();
  const insets = useSafeAreaInsets();
  
  // Data list
  const [projects, setProjects] = useState<any[]>([]);
  const [studentApplications, setStudentApplications] = useState<any[]>([]);
  const [acceptingOffer, setAcceptingOffer] = useState<string | null>(null);
  const [statistics, setStatistics] = useState({ total_projects: 0, total_applied: 0, total_completed: 0, total_awarded: 0 });
  const [pagination, setPagination] = useState<any>(null);
  // States
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);
  
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  // Offer Letter Modal State
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerPdfUrl, setOfferPdfUrl] = useState<string | null>(null);
  const [loadingOffer, setLoadingOffer] = useState(false);
  const [selectedOfferApp, setSelectedOfferApp] = useState<{item: any, type: string} | null>(null);
  const [rejectingOffer, setRejectingOffer] = useState<string | null>(null);
  
  // Cached student profile info
  const [studentProfile, setStudentProfile] = useState<any>(null);

  const getApplicationName = (item: any, type: string) => {
    if (item.application) return item.application;
    if (item.application_name) return item.application_name;
    if (item.application_id) return item.application_id;
    
    const match = studentApplications.find(app => {
      if (type === "Internship") {
        return app.internship === item.name;
      }
      if (type === "Project") {
        return app.project === item.name || (item.project_name && app.project === item.project_name);
      }
      if (type === "Job") {
        return app.job_profile === item.name;
      }
      return false;
    });
    return match?.name || null;
  };

  const handleAcceptOffer = async (item: any, type: string) => {
    const appName = getApplicationName(item, type);
    if (!appName) {
      Alert.alert("Error", "Application ID not found. Please try refreshing the screen.");
      return;
    }
    
    Alert.alert(
      "Accept Offer",
      "Are you sure you want to accept this offer?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Accept", 
          onPress: async () => {
            try {
              setAcceptingOffer(item.name);
              await updateApplicationStatus(appName, "Accepted");
              Alert.alert("Success", "Congratulations! You have accepted the offer.");
              fetchProjectsData();
            } catch (err: any) {
              console.error("Error accepting offer:", err);
              Alert.alert("Error", err.message || "Failed to accept the offer. Please try again.");
            } finally {
              setAcceptingOffer(null);
              setShowOfferModal(false);
            }
          }
        }
      ]
    );
  };

  const handleRejectOffer = async (item: any, type: string) => {
    const appName = getApplicationName(item, type);
    if (!appName) {
      Alert.alert("Error", "Application ID not found. Please try refreshing the screen.");
      return;
    }
    
    Alert.alert(
      "Reject Offer",
      "Are you sure you want to reject this offer? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Reject",
          style: "destructive",
          onPress: async () => {
            try {
              setRejectingOffer(item.name);
              await updateApplicationStatus(appName, "Rejected");
              Alert.alert("Success", "You have rejected the offer.");
              fetchProjectsData();
            } catch (err: any) {
              console.error("Error rejecting offer:", err);
              Alert.alert("Error", err.message || "Failed to reject the offer.");
            } finally {
              setRejectingOffer(null);
              setShowOfferModal(false);
            }
          }
        }
      ]
    );
  };

  const handleViewOfferLetter = async (item: any, type: string) => {
    setSelectedOfferApp({ item, type });
    setShowOfferModal(true);
    setLoadingOffer(true);
    setOfferPdfUrl(null);
    
    try {
      const queryParams = new URLSearchParams({
        student: userName || "",
        name: item.name || "",
        offer_type: type || "",
        template: type || ""
      }).toString();
      
      const storedToken = await AsyncStorage.getItem("token");
      const token = storedToken ? storedToken.trim() : null;
      const authHeader: Record<string, string> = token ? { "Authorization": `token ${token}` } : {};

      const response = await fetch(`${API_BASE_URL}method/stridenex_app.api_stridenex_app.app.get_offer_letter?${queryParams}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...authHeader
        }
      });
      
      if (!response.ok) {
        throw new Error("Failed to load offer letter");
      }
      
      const blob = await response.blob();
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = () => {
        const base64data = reader.result as string;
        setOfferPdfUrl(base64data);
        setLoadingOffer(false);
      };
      
    } catch (err: any) {
      console.error(err);
      Alert.alert("Error", "Could not load the offer letter.");
      setShowOfferModal(false);
      setLoadingOffer(false);
    }
  };
  const getProjectStatusConfig = (status: string) => {
    const s = status?.toLowerCase();
    switch (s) {
      case 'applied':
        return { bg: "#EFF6FF", text: "#2563EB", border: "#DBEAFE", label: "Applied" };
      case 'shortlisted':
        return { bg: "#F5F3FF", text: "#7C3AED", border: "#DDD6FE", label: "Shortlisted" };
      case 'selected':
        return { bg: "#FFFBEB", text: "#D97706", border: "#FEF3C7", label: "Selected" };
      case 'awarded':
        return { bg: "#EEF2F6", text: "#3B82F6", border: "#E2E8F0", label: "Awarded" };
      case 'accepted':
        return { bg: "#ECFDF5", text: "#059669", border: "#D1FAE5", label: "Accepted" };
      default:
        return { bg: "#F8FAFC", text: "#64748B", border: "#E2E8F0", label: status || "N/A" };
    }
  };

  // Fetch student profile details (course, department, etc.) to use as query filters
  const fetchStudentProfile = async () => {
    if (!userName) return null;
    try {
      const response = await getStudentByEmail(userName);
      const profile = response?.message?.data || response?.data || response || {};
      setStudentProfile(profile);
      return profile;
    } catch (err) {
      console.error("Error fetching student profile:", err);
      return null;
    }
  };

  const [search, setSearch] = useState("");

  // Fetch Projects list
  const fetchProjectsData = useCallback(async (profileData?: any, searchVal?: string) => {
    try {
      const profile = profileData || studentProfile || {};
      let appsList: any[] = [];
      if (userName) {
        try {
          const resApps = await getStudentApplications({ student: userName, opportunity_type: "Project" });
          appsList = resApps?.data?.data || resApps?.message?.data || resApps?.data || resApps?.message || [];
          setStudentApplications(Array.isArray(appsList) ? appsList : []);
        } catch (err) {
          console.error("Error fetching student project applications list:", err);
        }
      }

      const response = await getStudentProjectList(
        userName || undefined,
        profile.course || null,
        profile.department || null,
        profile.current_year || profile.academic_year || null,
        searchVal !== undefined ? searchVal : search
      );
      const dataContainer = (response?.data && typeof response.data === 'object' && !Array.isArray(response.data)) ? response : (response?.message && typeof response.message === 'object' ? response.message : response);
      const rawProjects = dataContainer?.data?.projects || dataContainer?.projects || [];
      const mappedProjects = (Array.isArray(rawProjects) ? rawProjects : []).map((item: any) => {
        const match = (Array.isArray(appsList) ? appsList : []).find(
          (app: any) => app.project === item.name || (item.project_name && app.project === item.project_name)
        );
        if (match) {
          return {
            ...item,
            applied_status: item.applied_status || match.status,
            application: item.application || match.name,
          };
        }
        return item;
      });

      const stats = dataContainer?.data?.statistics || dataContainer?.statistics || {};
      const pag = dataContainer?.data?.pagination || dataContainer?.pagination || null;
      const activeProjectsCount = mappedProjects.filter(
        (p: any) => p.status === "Active" || p.status === "active" || !p.status
      ).length;

      setProjects(mappedProjects);
      setStatistics({
        total_projects: activeProjectsCount,
        total_applied: stats.total_applied ?? 0,
        total_completed: stats.total_completed ?? 0,
        total_awarded: stats.total_awarded ?? 0,
      });
      setPagination(pag);
    } catch (err) {
      console.error("Error fetching projects:", err);
    }
  }, [userName, studentProfile, search]);

  // Load all data
  const loadData = useCallback(async (showIndicator = true) => {
    if (showIndicator) setLoading(true);
    
    // First retrieve the profile so we get course/dept filters
    const profile = await fetchStudentProfile();
    
    // Fetch lists
    await fetchProjectsData(profile, search);
    
    setLoading(false);
  }, [userName, search, fetchProjectsData]);

  useEffect(() => {
    loadData();
  }, [userName]);

  // Debounced search trigger
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (studentProfile) {
        fetchProjectsData(studentProfile, search);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [search]);

  const onRefresh = async () => {
    setRefreshing(true);
    const profile = await fetchStudentProfile();
    await fetchProjectsData(profile, search);
    setRefreshing(false);
  };

  // Enroll in Project handler
  const handleEnrollProject = async (project: any) => {
    if (!userName) {
      Alert.alert("Authentication Required", "Please log in to enroll.");
      return;
    }

    if (project?.status?.toLowerCase() === 'disabled' || project?.status?.toLowerCase() === 'disable') {
      Alert.alert("Project Closed", "This project is currently disabled.");
      return;
    }

    if (isApplicationDeadlinePassed(project?.application_deadline)) {
      Alert.alert("Deadline Passed", "The application deadline for this project has passed.");
      return;
    }

    try {
      setApplying(project.name);
      const payload = {
        student: userName,
        opportunity_type: "Project",
        opportunity_name: project.name,
        notes: "Interested in this project."
      };

      const response = await applyOpportunity(payload);

      if (response && (response.status === 200 || response.status === "200" || response.message?.status === 200 || response.message?.message?.includes("success"))) {
        setProjects(prev => prev.map(p => p.name === project.name ? { ...p, applied_status: "Applied" } : p));
        Alert.alert("Success", `Successfully applied/enrolled in ${project.project_name || 'the project'}!`);
      } else {
        const errMsg = response && typeof response.message === 'object' 
          ? response.message.message 
          : response?.message;
        Alert.alert("Error", errMsg || "Something went wrong. Please try again.");
      }
    } catch (err: any) {
      console.error("Enrollment error:", err);
      Alert.alert("Error", err?.message || "Something went wrong. Please try again.");
    } finally {
      setApplying(null);
    }
  };

  const projectStats = useMemo(() => [
    { id: 1, title: "AVAILABLE", value: statistics.total_projects, icon: Briefcase, color: colors.accent.DEFAULT },
    { id: 2, title: "APPLIED", value: statistics.total_applied, icon: Target, color: "#3B82F6" },
    { id: 3, title: "COMPLETED", value: statistics.total_completed, icon: CheckCircle2, color: "#10B981" },
    { id: 4, title: "AWARDED", value: statistics.total_awarded, icon: Trophy, color: "#8B5CF6" },
  ], [statistics, projects.length]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centered]}>
        <ActivityIndicator size="large" color={colors.accent.DEFAULT} />
        <Text style={styles.loadingText}>Fetching projects...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView 
        style={styles.container} 
        contentContainerStyle={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.accent.DEFAULT]} />
        }
      >
        {/* Header */}
        <Animated.View entering={FadeInUp.delay(100)} style={styles.header}>
          <View style={styles.headerBadge}>
            <Briefcase size={10} color={colors.accent.DEFAULT} />
            <Text style={styles.headerBadgeText}>INDUSTRY RESEARCH & DEV</Text>
          </View>
          <Text style={styles.title}>Industrial Projects</Text>
          <Text style={styles.subtitle}>Contribute to industry-level codebases</Text>
        </Animated.View>

        {/* Stats Row */}
        <Animated.View entering={FadeInRight.delay(200)} style={styles.statsRow}>
          {projectStats.map((stat) => (
            <StatsCard 
              key={stat.id}
              title={stat.title}
              value={stat.value}
              icon={stat.icon}
              color={stat.color}
            />
          ))}
        </Animated.View>

        {/* Search Bar */}
        <Animated.View entering={FadeInUp.delay(250)} style={styles.searchContainer}>
          <Search size={18} color="#94A3B8" style={styles.searchIcon} />
          <TextInput 
            placeholder="Search projects..." 
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Animated.View>

        {/* Matching Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitleSimple}>Open Projects</Text>
          <TouchableOpacity style={styles.filterButton} activeOpacity={0.7}>
            <TrendingUp size={14} color="#64748B" />
            <Text style={styles.filterText}>Relevance</Text>
          </TouchableOpacity>
        </View>

        {/* Listings */}
        <View style={styles.listContainer}>
          {projects.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Briefcase size={40} color="#CBD5E1" />
              <Text style={styles.emptyText}>No matching projects found.</Text>
            </View>
          ) : (
            projects.map((project, index) => {
              const isStatusDisabled = project.status?.toLowerCase() === 'disabled' || project.status?.toLowerCase() === 'disable';
              const isDeadlinePassed = isApplicationDeadlinePassed(project.application_deadline);
              const isClosed = isStatusDisabled || isDeadlinePassed;
              const hasApplied = project.applied_status && project.applied_status !== "Not Applied";
              const isCurrentApplying = applying === project.name;

              const actions: SwipeAction[] = [
                {
                  label: 'Details',
                  icon: Info,
                  color: '#2563EB',
                  bgColor: '#EFF6FF',
                  onPress: () => {
                    setSelectedProject(project);
                    setShowDetailsModal(true);
                  }
                }
              ];

              if (!isClosed && !hasApplied) {
                actions.push({
                  label: 'Apply',
                  icon: Briefcase,
                  color: '#10B981',
                  bgColor: '#ECFDF5',
                  onPress: () => handleEnrollProject(project)
                });
              } else if (hasApplied) {
                actions.push({
                  label: String(project.applied_status || 'Applied'),
                  icon: CheckCircle2,
                  color: project.applied_status === 'Shortlisted' ? '#7C3AED' : '#2563EB',
                  bgColor: project.applied_status === 'Shortlisted' ? '#F5F3FF' : '#EFF6FF',
                  onPress: () => {}
                });

                if (project.applied_status?.toLowerCase() === "selected" || project.applied_status?.toLowerCase() === "awarded") {
                  actions.push({
                    label: 'View Offer',
                    icon: CheckCircle2,
                    color: '#059669',
                    bgColor: '#ECFDF5',
                    onPress: () => handleViewOfferLetter(project, "Project")
                  });
                }
              }

              return (
                <Animated.View 
                  key={project.name || index} 
                  entering={FadeInUp.delay(300 + index * 100)}
                >
                  <SwipeableRow actions={actions}>
                    <View style={[styles.projectCard, isClosed && { borderLeftColor: '#94A3B8' }]}>
                      <View style={styles.cardTop}>
                        <View style={styles.companyInfo}>
                          <View style={[styles.companyLogo, { backgroundColor: '#EFF6FF', borderColor: '#DBEAFE' }]}>
                            <Briefcase size={20} color="#2563EB" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.jobTitle} numberOfLines={1}>
                              {project.project_name ? project.project_name.trim() : "Project Name"}
                            </Text>
                            <Text style={styles.companyName} numberOfLines={1}>
                              {project.industry || "Industry Partner"}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Status Badges */}
                      <View style={styles.statusBadgesRow}>
                        {isClosed ? (
                          <View style={[styles.statusTag, styles.statusClosed]}>
                            <Text style={styles.statusTagTextClosed}>
                              {isStatusDisabled ? 'Disabled' : 'Deadline Passed'}
                            </Text>
                          </View>
                        ) : (
                          <View style={[styles.statusTag, styles.statusActive]}>
                            <Text style={styles.statusTagTextActive}>Active</Text>
                          </View>
                        )}
                        
                        {hasApplied && (
                          <View style={[styles.statusTag, {
                            backgroundColor: getProjectStatusConfig(project.applied_status || "").bg,
                            borderColor: getProjectStatusConfig(project.applied_status || "").border,
                            borderWidth: 1
                          }]}>
                            <Text style={[styles.statusTagTextActive, {
                              color: getProjectStatusConfig(project.applied_status || "").text
                            }]}>
                              {getProjectStatusConfig(project.applied_status || "").label}
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text style={styles.projectDesc} numberOfLines={2}>
                        {project.description || "Contribute to real-world industrial projects and build your portfolio."}
                      </Text>

                      {/* Skills Tags */}
                      {project.skills && project.skills.length > 0 && (
                        <View style={styles.skillsRow}>
                          {project.skills.slice(0, 4).map((s: any, si: number) => (
                            <View key={si} style={styles.skillChip}>
                              <Text style={styles.skillChipText}>{s.skill}</Text>
                            </View>
                          ))}
                          {project.skills.length > 4 && (
                            <View style={styles.skillChipMore}>
                              <Text style={styles.skillChipMoreText}>+{project.skills.length - 4}</Text>
                            </View>
                          )}
                        </View>
                      )}

                      <View style={[styles.badgeRow, { marginBottom: 0 }]}>
                        <View style={styles.infoBadge}>
                          <Clock size={10} color="#64748B" />
                          <Text style={styles.badgeText}>{project.duration} Days</Text>
                        </View>
                        <View style={[styles.infoBadge, isDeadlinePassed && { backgroundColor: '#FEF2F2', borderColor: '#FEE2E2' }]}>
                          <Calendar size={10} color={isDeadlinePassed ? "#DC2626" : "#64748B"} />
                          <Text style={[styles.badgeText, isDeadlinePassed && { color: '#DC2626', fontWeight: '700' }]}>
                            Deadline: {project.application_deadline ? project.application_deadline.split("-").reverse().join("/") : "Open"}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </SwipeableRow>
                </Animated.View>
              );
            })
          )}
        </View>

        <View style={styles.footerSpacer} />
      </ScrollView>

      {/* Details modal */}
      <Modal 
        animationType="slide" 
        transparent={true} 
        visible={showDetailsModal} 
        onRequestClose={() => setShowDetailsModal(false)}
      >
        <SafeAreaView style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={[styles.modalHeader, Platform.OS === 'ios' && { paddingTop: insets.top + 12 }]}>
              <View style={styles.modalHeaderTitleBox}>
                <View style={styles.modalIconBox}>
                  <Briefcase size={22} color="#fff" />
                </View>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.modalTitleText} numberOfLines={1}>
                    {selectedProject?.project_name || 'Project Details'}
                  </Text>
                  <Text style={styles.modalSubtitleText} numberOfLines={1}>
                    {selectedProject?.industry || 'Industry Partner'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity 
                activeOpacity={0.7}
                onPress={() => setShowDetailsModal(false)} 
                style={styles.modalCloseBtn}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <X size={20} color="#000" />
              </TouchableOpacity>
            </View>

            {/* Scrollable details content */}
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              <View style={styles.detailsContentContainer}>
                
                {/* Meta details list */}
                <Text style={styles.modalSectionLabel}>Overview Details</Text>
                <View style={styles.metaBoxContainer}>
                  <View style={styles.metaItem}>
                    <View style={[styles.metaIconWrap, { backgroundColor: '#EFF6FF' }]}>
                      <Clock size={16} color="#2563EB" />
                    </View>
                    <View>
                      <Text style={styles.metaLabelText}>DURATION</Text>
                      <Text style={styles.metaValText}>{selectedProject?.duration} Days</Text>
                    </View>
                  </View>

                  <View style={styles.metaItem}>
                    <View style={[styles.metaIconWrap, { backgroundColor: isApplicationDeadlinePassed(selectedProject?.application_deadline) ? '#FEF2F2' : '#FFFBEB' }]}>
                      <Calendar size={16} color={isApplicationDeadlinePassed(selectedProject?.application_deadline) ? "#DC2626" : "#D97706"} />
                    </View>
                    <View>
                      <Text style={styles.metaLabelText}>APPLICATION DEADLINE</Text>
                      <Text style={[
                        styles.metaValText,
                        isApplicationDeadlinePassed(selectedProject?.application_deadline) && { color: '#DC2626' }
                      ]}>
                        {selectedProject?.application_deadline ? selectedProject.application_deadline.split("-").reverse().join("/") : 'Open'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaItem}>
                    <View style={[styles.metaIconWrap, { backgroundColor: '#F5F3FF' }]}>
                      <Calendar size={16} color="#7C3AED" />
                    </View>
                    <View>
                      <Text style={styles.metaLabelText}>PROJECT PERIOD</Text>
                      <Text style={styles.metaValText}>
                        {selectedProject?.start_date ? selectedProject.start_date.split("-").reverse().join("/") : 'TBA'} — {selectedProject?.end_date ? selectedProject.end_date.split("-").reverse().join("/") : 'TBA'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* About description */}
                <Text style={styles.modalSectionLabel}>About</Text>
                <View style={styles.descCard}>
                  <Text style={styles.descCardText}>
                    {selectedProject?.description || "Contribute to real-world industrial projects and build your portfolio with top industry mentors."}
                  </Text>
                </View>

                {/* Eligibility requirements */}
                <Text style={styles.modalSectionLabel}>Eligibility & Openings</Text>
                <View style={styles.metaGrid}>
                  <View style={styles.gridCard}>
                    <Text style={styles.metaLabelText}>ELIGIBILITY</Text>
                    <Text style={styles.gridValText}>
                      {selectedProject?.eligibility || "Open to all relevant backgrounds."}
                    </Text>
                  </View>
                  <View style={styles.gridCard}>
                    <Text style={styles.metaLabelText}>OPENINGS</Text>
                    <Text style={styles.gridValText}>
                      {selectedProject?.openings || 1} candidates
                    </Text>
                  </View>
                </View>

                {/* Skills requirement */}
                {selectedProject?.skills && Array.isArray(selectedProject.skills) && selectedProject.skills.length > 0 && (
                  <>
                    <Text style={styles.modalSectionLabel}>Skills Required</Text>
                    <View style={styles.skillsTagRow}>
                      {selectedProject.skills.map((s: any, sIdx: number) => (
                        <View key={sIdx} style={styles.skillBadgeBox}>
                          <Text style={styles.skillBadgeText}>{s.skill}</Text>
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </View>
            </ScrollView>

            {/* Footer action buttons */}
            <View style={styles.modalFooter}>
              <TouchableOpacity 
                activeOpacity={0.7}
                onPress={() => setShowDetailsModal(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelBtnText}>Close</Text>
              </TouchableOpacity>
              
              {selectedProject?.applied_status?.toLowerCase() === 'selected' || selectedProject?.applied_status?.toLowerCase() === 'awarded' ? (
                <TouchableOpacity 
                  style={[styles.modalApplyBtn, { backgroundColor: colors.success }]}
                  onPress={() => {
                    handleViewOfferLetter(selectedProject, "Project");
                    setShowDetailsModal(false);
                  }}
                >
                  <Text style={[styles.modalApplyBtnText, { color: '#FFFFFF' }]}>View Offer Letter</Text>
                </TouchableOpacity>
              ) : (() => {
                const modalStatusDisabled = selectedProject?.status?.toLowerCase() === 'disabled' || selectedProject?.status?.toLowerCase() === 'disable';
                const modalDeadlinePassed = isApplicationDeadlinePassed(selectedProject?.application_deadline);
                const modalHasApplied = Boolean(selectedProject?.applied_status && selectedProject.applied_status !== "Not Applied");
                const modalUnavailable = modalStatusDisabled || modalDeadlinePassed;
                return (
                  <TouchableOpacity 
                    activeOpacity={0.7}
                    disabled={modalUnavailable || modalHasApplied}
                    onPress={() => {
                      handleEnrollProject(selectedProject);
                      setShowDetailsModal(false);
                    }}
                    style={[
                      styles.modalApplyBtn,
                      modalUnavailable && !modalHasApplied && { backgroundColor: '#F1F5F9' },
                      modalHasApplied && { backgroundColor: '#EFF6FF' }
                    ]}
                  >
                    <Text style={[
                      styles.modalApplyBtnText,
                      modalUnavailable && !modalHasApplied && { color: '#94A3B8' },
                      modalHasApplied && { color: '#2563EB' }
                    ]}>
                      {modalHasApplied
                        ? String(selectedProject.applied_status)
                        : modalStatusDisabled
                          ? 'Disabled'
                          : modalDeadlinePassed
                            ? 'Deadline Passed'
                            : 'Apply Now'}
                    </Text>
                  </TouchableOpacity>
                );
              })()}
            </View>
          </View>
        </SafeAreaView>
      </Modal>
      {/* Offer Letter Modal */}
      <OfferLetterModal 
        visible={showOfferModal}
        onClose={() => setShowOfferModal(false)}
        pdfUrl={offerPdfUrl}
        isLoading={loadingOffer}
        title="Project Offer Letter"
        isAccepting={!!(selectedOfferApp && acceptingOffer === selectedOfferApp.item.name)}
        isRejecting={!!(selectedOfferApp && rejectingOffer === selectedOfferApp.item.name)}
        onAccept={() => selectedOfferApp && handleAcceptOffer(selectedOfferApp.item, selectedOfferApp.type)}
        onReject={() => selectedOfferApp && handleRejectOffer(selectedOfferApp.item, selectedOfferApp.type)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 12,
  },
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 110,
  },
  header: {
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 107, 0, 0.08)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 6,
  },
  headerBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: colors.accent.DEFAULT,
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
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  sectionTitleSimple: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  filterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  listContainer: {
    gap: 16,
  },
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F1F5F9',
    borderRadius: 24,
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
  },
  projectCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#F1F5F9',
    borderLeftWidth: 4,
    borderLeftColor: '#FF6B00',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  companyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  companyLogo: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  jobTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E293B',
  },
  companyName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  statusBadgesRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  statusTag: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#D1FAE5',
  },
  statusTagTextActive: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
    textTransform: 'uppercase',
  },
  statusClosed: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FEE2E2',
  },
  statusTagTextClosed: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
    textTransform: 'uppercase',
  },
  projectDesc: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    lineHeight: 16,
    marginBottom: 12,
  },
  skillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  skillChip: { backgroundColor: '#F0F9FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: '#BAE6FD' },
  skillChipText: { fontSize: 10, fontWeight: '700', color: '#0369A1' },
  skillChipMore: { backgroundColor: '#F8FAFC', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0' },
  skillChipMoreText: { fontSize: 10, fontWeight: '700', color: '#64748B' },

  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  infoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  applyButton: {
    flex: 1,
    backgroundColor: colors.accent.DEFAULT,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent.DEFAULT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  disabledButton: {
    backgroundColor: '#E2E8F0',
    shadowOpacity: 0,
    elevation: 0,
  },
  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  detailsButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#F1F5F9',
    alignItems: 'center',
  },
  detailsButtonText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
  },
  footerSpacer: {
    height: 40,
  },
  // Modal layout
  modalOverlay: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  modalContent: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1.5,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  modalHeaderTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  modalIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.accent.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitleText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitleText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    flexShrink: 0,
  },
  modalScroll: {
    paddingBottom: 110,
  },
  detailsContentContainer: {
    padding: 20,
  },
  modalSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1,
    marginBottom: 10,
    marginTop: 16,
    textTransform: 'uppercase',
  },
  metaBoxContainer: {
    gap: 12,
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metaIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaLabelText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  metaValText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 2,
  },
  descCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  descCardText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
    lineHeight: 18,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  gridCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  gridValText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 4,
  },
  skillsTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  skillBadgeBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  skillBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1.5,
    borderTopColor: '#F1F5F9',
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  modalApplyBtn: {
    flex: 2,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#FFEADB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF6B00',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  modalApplyBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FF6B00',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginTop: 16,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#F1F5F9',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 45,
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '500',
  },
});
