import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, Alert, Modal, ActivityIndicator, DeviceEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DrawerContentComponentProps, DrawerItemList, DrawerItem } from '@react-navigation/drawer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { spacing, borderRadius } from '@/theme/spacing';
import { useAuth } from '@/context/AuthContext';
import { useLmsAccess } from '@/utils/lmsAccess';
import { LmsUpgradeModal } from '@/components/modals/LmsUpgradeModal';
import { getCachedStudentPlanStatus } from '@/api/studentPlan';
import { SITE_URL } from '@/config/env';
import circularLogo from '@/assets/images/circularLogo.jpg';
import {
  BarChart2,
  BarChart,
  BookOpen,
  Briefcase,
  Users,
  MessageSquare,
  Zap,
  Star,
  Calendar,
  History,
  CreditCard,
  Play,
  LogOut,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Rocket,
  LayoutDashboard,
  FolderGit2,
  Award,
  PieChart,
  Target,
  Mail,
  UserCheck,
  Video,
  Lock,
  HelpCircle
} from 'lucide-react-native';

const computeInitials = (rawName?: string | null, fallback = 'SN'): string => {
  const clean = (rawName || '')
    .trim()
    .replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, '')
    .replace(/[._-]+/g, ' ');
  if (!clean) return fallback;
  const letters = clean
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return letters || fallback;
};

export const CustomDrawerContent = (props: DrawerContentComponentProps & { isIncomplete?: boolean; hideJobs?: boolean; hasActivePlan?: boolean | null }) => {
  const insets = useSafeAreaInsets();
  const { userFullName, userName, role, logout } = useAuth();
  const { checkingLms, showUpgradeModal, setShowUpgradeModal, handleOpenLmsStudio } = useLmsAccess();

  const [studentPlanActive, setStudentPlanActive] = useState<boolean | null>(props.hasActivePlan ?? null);

  useEffect(() => {
    if (props.hasActivePlan !== undefined && props.hasActivePlan !== null) {
      setStudentPlanActive(props.hasActivePlan);
    }
  }, [props.hasActivePlan]);

  useEffect(() => {
    if (role !== 'Student') return;
    let isMounted = true;
    getCachedStudentPlanStatus().then((cached) => {
      if (isMounted && cached !== null) setStudentPlanActive(cached);
    });
    const sub = DeviceEventEmitter.addListener('PLAN_UPDATED', (data) => {
      if (isMounted && data?.isActive !== undefined) {
        setStudentPlanActive(data.isActive);
      }
    });
    return () => {
      isMounted = false;
      sub.remove();
    };
  }, [role]);

  const [displayName, setDisplayName] = useState<string>(userFullName && userFullName !== 'Test User' ? userFullName : '');

  useEffect(() => {
    let isMounted = true;
    const resolveDisplayName = async () => {
      if (!userFullName || userFullName === 'Test User') {
        const storedFirst = await AsyncStorage.getItem('userFirstName');
        const storedLast = await AsyncStorage.getItem('userLastName');
        if (storedFirst && storedFirst !== 'Test') {
          const name = `${storedFirst} ${storedLast || ''}`.trim();
          if (isMounted) setDisplayName(name);
          return;
        }
        const storedHandle =
          userName ||
          (await AsyncStorage.getItem('userName')) ||
          (await AsyncStorage.getItem('userEmail')) ||
          '';
        if (storedHandle) {
          if (isMounted) setDisplayName(storedHandle.split('@')[0]);
          return;
        }
      }
      if (isMounted) setDisplayName(userFullName && userFullName !== 'Test User' ? userFullName : '');
    };
    resolveDisplayName();
    return () => { isMounted = false; };
  }, [userFullName, userName]);

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  let headerBg = colors.accent.DEFAULT;
  if (role === 'Mentor') headerBg = '#2e1065';
  else if (role === 'College') headerBg = '#10b981';
  else if (role === 'Industry') headerBg = colors.purple[600] || '#9333ea';
  else if (role === 'Entrepreneur') headerBg = '#0F172A';

  const isEntrepreneurDrawer = role === 'Entrepreneur' || props.state.routeNames?.includes('My Ventures') || props.state.routeNames?.includes('Business Model Canvas');

  if (isEntrepreneurDrawer) {
    headerBg = '#0F172A';
  }

  const activeRouteName = props.state.routes[props.state.index].name;

  const [expandedAccordions, setExpandedAccordions] = useState<Record<string, boolean>>({});
  const toggleAccordion = (name: string) => {
    setExpandedAccordions(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const entrepreneurSubTabs: Record<string, { name: string; tab: string }[]> = {
    'My Ventures': [
      { name: 'All Ventures', tab: 'All' },
      { name: 'Ideation', tab: 'Ideation' },
      { name: 'Validation', tab: 'Validation' },
      { name: 'Development', tab: 'Development' },
      { name: 'Launch Ready', tab: 'Launch Ready' },
    ],
    'Idea Discovery': [
      { name: 'Guided Path', tab: 'guided' },
      { name: 'Live Canvas', tab: 'canvas' },
      { name: 'Problem Spaces', tab: 'problems' },
      { name: 'Idea Bank', tab: 'ideas' },
      { name: 'Target Personas', tab: 'personas' },
    ],
    'Business Model Canvas': [
      { name: 'Canvas Grid', tab: 'grid' },
      { name: 'Key Assumptions', tab: 'assumptions' },
    ],
    'Execution Hub': [
      { name: 'Milestone Roadmap', tab: 'roadmap' },
      { name: 'Project View', tab: 'project' },
    ],
    'Team & Collaboration': [
      { name: 'Team Members', tab: 'members' },
      { name: 'Roles & Access', tab: 'roles' },
    ],
  };

  const [nepExpanded, setNepExpanded] = useState(false);
  const nepTabs = ["NEP Dashboard", "NEP 2020", "UGC 2026", "Grievance Engine", "Portfolio Locker", "ABC Credits", "Equity Audit", "NEP Reports"];

  const [campusExpanded, setCampusExpanded] = useState(false);
  const campusTabs = ["Active Drives", "Placement Tracker", "Eligibility Checker", "Placement Stats"];

  useEffect(() => {
    if (nepTabs.includes(activeRouteName)) {
      setNepExpanded(true);
    }
    if (campusTabs.includes(activeRouteName) || activeRouteName === 'Campus Drives') {
      setCampusExpanded(true);
    }
  }, [activeRouteName]);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md, backgroundColor: headerBg }]}>
        <View style={styles.profileBox}>
          {isEntrepreneurDrawer ? (
            <View style={[styles.avatar, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE', borderWidth: 2 }]}>
              <Text style={{ fontSize: 22, fontWeight: '900', color: '#4F46E5' }}>
                {computeInitials(displayName, 'F')}
              </Text>
            </View>
          ) : (
            <View style={styles.avatar}>
              <Image source={circularLogo} style={styles.avatarImage} />
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName || (userFullName && userFullName !== 'Test User' ? userFullName : '') || (role === 'Entrepreneur' ? 'Founder' : 'User')}
            </Text>
            <View style={[
              styles.roleBadge,
              isEntrepreneurDrawer && { backgroundColor: '#FFF7ED', borderColor: '#FFEDD5' }
            ]}>
              <Text style={[
                styles.roleText,
                isEntrepreneurDrawer && { color: '#EA580C', fontWeight: '900' }
              ]}>
                {isEntrepreneurDrawer ? 'VENTURELAB · FOUNDER' : ((role as string)?.toUpperCase() || 'STUDENT')}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
        {isEntrepreneurDrawer ? (
          <>
            {role !== 'Entrepreneur' && (
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: '#EFF6FF',
                  borderWidth: 1,
                  borderColor: '#BFDBFE',
                  borderRadius: 8,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  marginHorizontal: 12,
                  marginBottom: 12,
                  marginTop: 4,
                }}
                onPress={() => {
                  props.navigation.closeDrawer();
                  const parent = props.navigation.getParent();
                  if (parent) {
                    parent.navigate('ModuleTabs');
                  } else {
                    props.navigation.navigate('ModuleTabs');
                  }
                }}
                activeOpacity={0.7}
              >
                <ChevronLeft size={18} color="#2563EB" style={{ marginRight: 6 }} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D4ED8' }}>
                  {`← Back to ${role || 'Main'} Portal`}
                </Text>
              </TouchableOpacity>
            )}
            {props.state.routes.map((route, i) => {
              if (route.name === 'ModuleTabs' || route.name === 'Support') return null;

              const activeModuleTab = (props.state.routes.find((r: any) => r.name === 'ModuleTabs')?.state as any)?.routes[
                (props.state.routes.find((r: any) => r.name === 'ModuleTabs')?.state as any)?.index ?? 0
              ]?.name || "Overview";

              const isFocused =
                activeRouteName === 'ModuleTabs'
                  ? (route.name === 'Overview' && activeModuleTab === 'Overview') ||
                  (route.name === 'My Ventures' && activeModuleTab === 'My Ventures') ||
                  (route.name === 'Idea Discovery' && activeModuleTab === 'Discovery') ||
                  (route.name === 'Business Model Canvas' && activeModuleTab === 'Canvas') ||
                  (route.name === 'Execution Hub' && activeModuleTab === 'Execution') ||
                  (route.name === 'Team & Collaboration' && activeModuleTab === 'Team')
                  : activeRouteName === route.name;

              const { drawerIcon, drawerLabelStyle } = props.descriptors[route.key].options;

              return (
                <View key={route.key}>
                  <DrawerItem
                    label={({ color }) => (
                      <Text style={[drawerLabelStyle, { color, fontSize: 14, fontWeight: isFocused ? '700' : '600', marginLeft: 8 }]}>
                        {route.name}
                      </Text>
                    )}
                    icon={drawerIcon}
                    focused={isFocused}
                    activeTintColor="#0F0FBD"
                    inactiveTintColor="#475569"
                    activeBackgroundColor="#EEF2FF"
                    style={{ borderRadius: 8, marginHorizontal: 12, marginVertical: 2 }}
                    onPress={() => {
                      if (route.name === 'Overview') {
                        props.navigation.navigate('ModuleTabs', { screen: 'Overview' });
                      } else if (route.name === 'My Ventures') {
                        props.navigation.navigate('ModuleTabs', { screen: 'My Ventures' });
                      } else if (route.name === 'Idea Discovery') {
                        props.navigation.navigate('ModuleTabs', { screen: 'Discovery' });
                      } else if (route.name === 'Business Model Canvas') {
                        props.navigation.navigate('ModuleTabs', { screen: 'Canvas' });
                      } else if (route.name === 'Execution Hub') {
                        props.navigation.navigate('ModuleTabs', { screen: 'Execution' });
                      } else if (route.name === 'Team & Collaboration') {
                        props.navigation.navigate('ModuleTabs', { screen: 'Team' });
                      } else {
                        if (route.name === 'VentureLab') {
                          props.navigation.navigate('VentureLab', {
                            screen: 'ModuleTabs',
                            params: { screen: 'Overview' },
                          });
                          return;
                        }
                        props.navigation.navigate(route.name);
                      }
                    }}
                  />
                </View>
              );
            })}
          </>
        ) : (() => {
          const userRole = role as string;
          const moduleTabsRoute = props.state.routes.find((r: any) => r.name === 'ModuleTabs');
          const moduleTabsState = moduleTabsRoute?.state as any;
          const activeTabName = moduleTabsState?.routes[moduleTabsState?.index ?? 0]?.name || 'Overview';
          const currentCampusTab =
            moduleTabsState?.routes?.find((r: any) => r.name === 'Campus Drives')?.params?.tab || 'drives';

          const isStudentWithoutPlan =
            userRole === 'Student' && (props.hasActivePlan === false || studentPlanActive === false);

          const roleActiveTint =
            userRole === 'College'
              ? '#10b981'
              : userRole === 'Mentor'
                ? '#4c1d95'
                : userRole === 'Industry'
                  ? colors.purple[600]
                  : colors.accent.DEFAULT;
          const roleActiveBg =
            userRole === 'College'
              ? 'rgba(16, 185, 129, 0.1)'
              : userRole === 'Mentor'
                ? 'rgba(76, 29, 149, 0.1)'
                : userRole === 'Industry'
                  ? 'rgba(10, 128, 153, 0.1)'
                  : 'rgba(255, 107, 0, 0.1)';

          type SidebarSpec =
            | { kind: 'tab'; name: string; label?: string; icon: any }
            | { kind: 'route'; name: string; label?: string }
            | { kind: 'courses'; name: string; icon: any }
            | { kind: 'lmsStudio'; name: string; icon: any }
            | { kind: 'campusAccordion'; name: string; icon: any };

          // Mirror web dashboardNavigation.ts menu sequences per role
          const roleMenuSpecs: Record<string, SidebarSpec[]> = {
            Student: [
              { kind: 'tab', name: 'Overview', icon: LayoutDashboard },
              { kind: 'courses', name: 'Courses', icon: BookOpen },
              { kind: 'tab', name: 'Skill Ledger', icon: Zap },
              { kind: 'route', name: 'Skill Path' },
              { kind: 'tab', name: 'Habits', icon: PieChart },
              { kind: 'tab', name: 'Projects', icon: FolderGit2 },
              { kind: 'tab', name: 'Internships', icon: Briefcase },
              { kind: 'tab', name: 'Jobs', icon: Award },
              { kind: 'route', name: 'Campus Drives' },
              { kind: 'route', name: 'Mentors' },
              { kind: 'route', name: 'Shorts' },
              { kind: 'route', name: 'Community' },
              { kind: 'route', name: 'Events' },
              { kind: 'route', name: 'Plans' },
              { kind: 'route', name: 'VentureLab' },
            ],
            College: [
              { kind: 'tab', name: 'Overview', icon: LayoutDashboard },
              { kind: 'tab', name: 'Student Analytics', icon: Users },
              { kind: 'campusAccordion', name: 'Campus Drives', icon: Briefcase },
              { kind: 'tab', name: 'Interventions', icon: Target },
              { kind: 'route', name: 'Community' },
              { kind: 'tab', name: 'Notice Board', icon: BookOpen },
              { kind: 'lmsStudio', name: 'LMS Studio', icon: BookOpen },
              { kind: 'route', name: 'Settings' },
              { kind: 'route', name: 'Plans' },
            ],
            Mentor: [
              { kind: 'tab', name: 'Overview', icon: LayoutDashboard },
              { kind: 'tab', name: 'Schedule', icon: Calendar },
              { kind: 'tab', name: 'Offerings', icon: Video },
              { kind: 'route', name: 'Community' },
              { kind: 'tab', name: 'Requests', icon: Calendar },
              { kind: 'tab', name: 'Session History', icon: BookOpen },
              { kind: 'route', name: 'Payouts & Commission' },
              { kind: 'route', name: 'My Profile' },
              { kind: 'route', name: 'Team Members' },
              { kind: 'lmsStudio', name: 'LMS Studio', icon: BookOpen },
              { kind: 'route', name: 'Plans' },
            ],
            Industry: [
              { kind: 'tab', name: 'Overview', icon: LayoutDashboard },
              { kind: 'route', name: 'Company Profile' },
              { kind: 'tab', name: 'Pipeline', icon: Mail },
              { kind: 'tab', name: 'Projects', icon: FolderGit2 },
              { kind: 'tab', name: 'Internships', icon: UserCheck },
              { kind: 'tab', name: 'Job Profiles', label: 'White-Collar Jobs', icon: Briefcase },
              { kind: 'route', name: 'Blue-Collar Jobs' },
              { kind: 'route', name: 'Community' },
              { kind: 'lmsStudio', name: 'LMS Studio', icon: BookOpen },
              { kind: 'route', name: 'Settings' },
              { kind: 'route', name: 'Plans' },
            ],
          };

          const campusChildItems = [
            { name: 'Active Drives', tab: 'drives', icon: Briefcase },
            { name: 'Placement Tracker', tab: 'tracker', icon: Users },
            { name: 'Eligibility Checker', tab: 'eligibility', icon: Target },
            { name: 'Placement Stats', tab: 'stats', icon: BarChart },
          ];

          const configuredSpecs = roleMenuSpecs[userRole] || [];
          const handledRouteNames = new Set(
            configuredSpecs.filter((s) => s.kind === 'route').map((s) => s.name)
          );

          // Append any other visible drawer routes (e.g., dynamically unhidden routes) safely
          const extraVisibleRoutes: SidebarSpec[] = props.state.routes
            .filter((route: any) => {
              if (route.name === 'ModuleTabs' || handledRouteNames.has(route.name)) return false;
              if (userRole === 'College' && (nepTabs.includes(route.name) || campusTabs.includes(route.name))) {
                return false;
              }
              const disp = (props.descriptors[route.key]?.options?.drawerItemStyle as any)?.display;
              return disp !== 'none';
            })
            .map((route: any) => ({ kind: 'route' as const, name: route.name }));

          const allSpecs = [...configuredSpecs, ...extraVisibleRoutes];

          return allSpecs.map((spec) => {
            if (spec.kind === 'campusAccordion') {
              const isTabFocused = activeRouteName === 'ModuleTabs' && activeTabName === 'Campus Drives';
              return (
                <View key="campus-accordion">
                  <DrawerItem
                    label={({ color }) => (
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1, paddingRight: 4 }}>
                        <Text style={{ color, fontSize: 14, fontWeight: '600', marginLeft: 8 }}>
                          {spec.name}
                        </Text>
                        <View style={{ opacity: 0.5 }}>
                          {campusExpanded ? <ChevronUp size={16} color={color} /> : <ChevronDown size={16} color={color} />}
                        </View>
                      </View>
                    )}
                    icon={({ color, size }) => <spec.icon color={color} size={size} />}
                    focused={isTabFocused}
                    activeTintColor={roleActiveTint}
                    inactiveTintColor={colors.text.secondary}
                    activeBackgroundColor={roleActiveBg}
                    style={{ borderRadius: 8, marginHorizontal: 12 }}
                    onPress={() => setCampusExpanded(!campusExpanded)}
                  />
                  {campusExpanded && (
                    <View style={{ marginTop: 2, marginBottom: 4 }}>
                      {campusChildItems.map((child) => {
                        const isChildFocused = isTabFocused && currentCampusTab === child.tab;
                        return (
                          <DrawerItem
                            key={`campus-child-${child.tab}`}
                            label={({ color }) => (
                              <Text style={{ color, fontSize: 13, fontWeight: isChildFocused ? '700' : '500', marginLeft: 4 }}>
                                {child.name}
                              </Text>
                            )}
                            icon={({ color, size }) => <child.icon color={color} size={size - 2} />}
                            focused={isChildFocused}
                            activeTintColor="#10b981"
                            inactiveTintColor={colors.text.secondary}
                            activeBackgroundColor="rgba(16, 185, 129, 0.12)"
                            style={{
                              borderRadius: 8,
                              marginHorizontal: 12,
                              marginLeft: 32,
                              marginVertical: 1,
                              height: 42,
                            }}
                            onPress={() => {
                              props.navigation.closeDrawer();
                              props.navigation.navigate('ModuleTabs', {
                                screen: 'Campus Drives',
                                params: { tab: child.tab },
                              });
                            }}
                          />
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            }

            if (spec.kind === 'lmsStudio') {
              return (
                <View key="lms-studio" style={{ marginTop: 2, marginBottom: 2 }}>
                  <DrawerItem
                    label="LMS Studio"
                    icon={({ color, size }) => <spec.icon color={color} size={size} />}
                    focused={false}
                    activeTintColor={roleActiveTint}
                    inactiveTintColor={colors.text.secondary}
                    activeBackgroundColor={roleActiveBg}
                    style={{ borderRadius: 8, marginHorizontal: 12 }}
                    labelStyle={{ fontSize: 14, fontWeight: '600', marginLeft: 8 }}
                    onPress={() => {
                      props.navigation.closeDrawer();
                      handleOpenLmsStudio();
                    }}
                  />
                </View>
              );
            }

            if (spec.kind === 'courses' || spec.kind === 'tab') {
              const isTabFocused =
                spec.kind === 'tab' && activeRouteName === 'ModuleTabs' && activeTabName === spec.name;
              const isLocked = isStudentWithoutPlan;

              return (
                <View key={`tab-${spec.name}`} style={{ opacity: isLocked ? 0.65 : 1 }}>
                  <DrawerItem
                    label={({ color }) => (
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1, paddingRight: 4 }}>
                        <Text style={{ color, fontSize: 14, fontWeight: '600', marginLeft: 8 }}>
                          {spec.kind === 'tab' && spec.label ? spec.label : spec.name}
                        </Text>
                        {isLocked && <Lock size={14} color="#D97706" />}
                      </View>
                    )}
                    icon={({ color, size }) => <spec.icon color={color} size={size} />}
                    focused={isTabFocused}
                    activeTintColor={roleActiveTint}
                    inactiveTintColor={colors.text.secondary}
                    activeBackgroundColor={roleActiveBg}
                    style={{ borderRadius: 8, marginHorizontal: 12 }}
                    onPress={() => {
                      if (isLocked) {
                        props.navigation.closeDrawer();
                        props.navigation.navigate('Plans');
                        return;
                      }
                      if (spec.kind === 'courses') {
                        props.navigation.closeDrawer();
                        (props.navigation as any).navigate('WebLms', {
                          url: `${SITE_URL}/lms/courses?source=mobile`,
                        });
                        return;
                      }
                      props.navigation.navigate('ModuleTabs', { screen: spec.name });
                    }}
                  />
                </View>
              );
            }

            const route = props.state.routes.find((r: any) => r.name === spec.name);
            if (!route) return null;

            const routeIndex = props.state.routes.findIndex((r: any) => r.key === route.key);
            const focused = routeIndex === props.state.index;
            const {
              title,
              drawerIcon,
              drawerActiveTintColor,
              drawerInactiveTintColor,
              drawerActiveBackgroundColor,
              drawerLabelStyle,
              drawerItemStyle,
            } = props.descriptors[route.key].options;

            if ((drawerItemStyle as any)?.display === 'none') {
              return null;
            }

            const isRouteLocked =
              isStudentWithoutPlan && route.name !== 'Plans' && route.name !== 'Support';

            return (
              <View key={route.key} style={{ opacity: isRouteLocked ? 0.65 : 1 }}>
                <DrawerItem
                  label={({ color }) => (
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1, paddingRight: 4 }}>
                      <Text style={[drawerLabelStyle, { color, fontSize: 14, fontWeight: '600', marginLeft: 8 }]}>
                        {spec.label || (title !== undefined ? title : route.name)}
                      </Text>
                      {isRouteLocked && <Lock size={14} color="#D97706" />}
                    </View>
                  )}
                  icon={drawerIcon}
                  focused={focused}
                  activeTintColor={drawerActiveTintColor || roleActiveTint}
                  inactiveTintColor={drawerInactiveTintColor || colors.text.secondary}
                  activeBackgroundColor={drawerActiveBackgroundColor || roleActiveBg}
                  style={drawerItemStyle}
                  onPress={() => {
                    if (isRouteLocked) {
                      props.navigation.closeDrawer();
                      props.navigation.navigate('Plans');
                      return;
                    }
                    if (route.name === 'VentureLab') {
                      props.navigation.navigate('VentureLab', {
                        screen: 'ModuleTabs',
                        params: { screen: 'Overview' },
                      });
                      return;
                    }
                    props.navigation.navigate(route.name);
                  }}
                />
              </View>
            );
          });
        })()}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <TouchableOpacity
          style={styles.supportBtn}
          onPress={() => {
            props.navigation.closeDrawer();
            props.navigation.navigate('Support');
          }}
          activeOpacity={0.7}
        >
          <HelpCircle
            size={20}
            color={
              role === 'College'
                ? '#10b981'
                : role === 'Mentor'
                  ? '#4c1d95'
                  : role === 'Industry'
                    ? colors.purple?.[600] || '#9333ea'
                    : role === 'Entrepreneur'
                      ? '#EA580C'
                      : colors.accent.DEFAULT
            }
          />
          <Text style={styles.supportText}>Support & Suggestions</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <LogOut size={20} color={colors.error} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={isLoggingOut} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
          <Text style={styles.loggingOutText}>Logging out...</Text>
        </View>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal visible={showLogoutModal} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: 'white', padding: 24, borderRadius: 16, width: '85%', alignItems: 'center' }}>
            <LogOut size={40} color="#DC2626" style={{ marginBottom: 16 }} />
            <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8, textAlign: 'center', color: '#1E293B' }}>
              Confirm Logout
            </Text>
            <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', marginBottom: 20, lineHeight: 18 }}>
              Are you sure you want to log out of your account?
            </Text>
            <View style={{ flexDirection: 'row', width: '100%', justifyContent: 'space-between' }}>
              <TouchableOpacity style={{ flex: 1, marginRight: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center' }} onPress={() => setShowLogoutModal(false)}>
                <Text style={{ color: '#64748B', fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, marginLeft: 8, backgroundColor: '#DC2626', padding: 12, borderRadius: 12, alignItems: 'center' }}
                onPress={confirmLogout}
              >
                <Text style={{ color: 'white', fontWeight: 'bold' }}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* LMS Studio Upgrade Plan Modal */}
      <LmsUpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        role={role as string}
        onUpgrade={() => {
          setShowUpgradeModal(false);
          props.navigation.navigate('Plans');
        }}
      />

      {/* Checking LMS Studio Access Loader */}
      <Modal visible={checkingLms} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
          <Text style={styles.loggingOutText}>Checking LMS Studio access...</Text>
        </View>
      </Modal>

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    borderBottomRightRadius: 36,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  profileBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  profileInfo: {
    marginLeft: spacing.md,
    flex: 1,
  },
  name: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    fontFamily: typography.fontFamily.display,
  },
  roleBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  roleText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.md,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  supportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  supportText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.body,
    color: '#334155',
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  logoutText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.body,
    color: colors.error,
    fontWeight: '600'
  },
  loaderOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loggingOutText: {
    marginTop: 12,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  }
});
