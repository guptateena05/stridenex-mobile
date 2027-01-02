import React, { useState, useEffect } from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { SharedBottomTabs, TabConfig } from './SharedBottomTabs';
import { StudentDashboardScreen } from '@/screens/Dashboards/StudentDashboard/StudentDashboardScreen';
import { StudentSkillsScreen } from '@/screens/Dashboards/StudentDashboard/StudentSkillsScreen';
import { CustomDrawerContent } from '@/components/dashboard/CustomDrawerContent';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { View, Text, StyleSheet, DeviceEventEmitter, Platform } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { getStudentByEmail, getDashboardStats } from '@/api/student.services';
import {
  LayoutDashboard,
  Zap,
  Navigation,
  Users,
  Briefcase,
  PieChart,
  UserSquare2,
  Calendar,
  BookOpen,
  History,
  Video,
  Target,
  FileText,
  Building2,
  Award,
  FolderGit2,
  Rocket,
  HelpCircle
} from 'lucide-react-native';
import { EntrepreneurDrawerNavigator } from './EntrepreneurDrawerNavigator';
import { SupportScreen } from '@/screens/Dashboards/Shared/SupportScreen';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { StudentPathScreen } from '@/screens/Dashboards/StudentDashboard/StudentPathScreen';
import { StudentCommunityScreen } from '@/screens/Dashboards/StudentDashboard/StudentCommunityScreen';
import { StudentInternshipScreen } from '@/screens/Dashboards/StudentDashboard/StudentInternshipScreen';
import { StudentProjectsScreen } from '@/screens/Dashboards/StudentDashboard/StudentProjectsScreen';
import { StudentJobsScreen } from '@/screens/Dashboards/StudentDashboard/StudentJobsScreen';
import { StudentCampusDrivesScreen } from '@/screens/Dashboards/StudentDashboard/StudentCampusDrivesScreen';
import { StudentHabitsScreen } from '@/screens/Dashboards/StudentDashboard/StudentHabitsScreen';
import { StudentMentorsScreen } from '@/screens/Dashboards/StudentDashboard/StudentMentorsScreen';
import { StudentEventsScreen } from '@/screens/Dashboards/StudentDashboard/StudentEventsScreen';

import { StudentPlansScreen } from '@/screens/Dashboards/StudentDashboard/StudentPlansScreen';
import { StudentShortsScreen } from '@/screens/Dashboards/StudentDashboard/StudentShortsScreen';
import { StudentProfileSettingsScreen } from '@/screens/Dashboards/StudentDashboard/StudentProfileSettingsScreen';
import { StudentResumePreviewScreen } from '@/screens/Dashboards/StudentDashboard/StudentResumePreviewScreen';
import { fetchAndCacheStudentPlanStatus, getCachedStudentPlanStatus } from '@/api/studentPlan';

const Drawer = createDrawerNavigator();

const DummyScreen = ({ route }: any) => (
  <View style={styles.dummyContainer}>
    <Text style={styles.dummyTitle}>{route.name}</Text>
    <Text style={styles.dummyText}>This screen is coming soon!</Text>
  </View>
);

const styles = StyleSheet.create({
  dummyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background.light },
  dummyTitle: { fontSize: 24, fontWeight: 'bold', color: colors.navy, marginBottom: 10 },
  dummyText: { fontSize: 16, color: colors.text.secondary },
});

const StudentTabs = ({ navigation }: any) => {
  const [hasActivePlan, setHasActivePlan] = useState<boolean | null>(null);

  useEffect(() => {
    let isMounted = true;
    const check = async () => {
      const cached = await getCachedStudentPlanStatus();
      if (isMounted && cached !== null) {
        setHasActivePlan(cached);
        if (cached === false) {
          navigation.navigate('Plans');
        }
      }
      const fresh = await fetchAndCacheStudentPlanStatus();
      if (isMounted) {
        setHasActivePlan(fresh);
        if (fresh === false) {
          navigation.navigate('Plans');
        }
      }
    };
    check();

    const sub = DeviceEventEmitter.addListener('PLAN_UPDATED', (data) => {
      if (isMounted && data?.isActive !== undefined) {
        setHasActivePlan(data.isActive);
        if (data.isActive === false) {
          navigation.navigate('Plans');
        }
      }
    });

    return () => {
      isMounted = false;
      sub.remove();
    };
  }, [navigation]);

  const studentTabs: TabConfig[] = [
    { name: "Overview", component: StudentDashboardScreen, icon: LayoutDashboard },
    { name: "Skill Ledger", component: StudentSkillsScreen, icon: Zap },
    { name: "Projects", component: StudentProjectsScreen, icon: FolderGit2 },
    { name: "Internships", component: StudentInternshipScreen, icon: Briefcase },
    { name: "Jobs", component: StudentJobsScreen, icon: Award },
    { name: "Habits", component: StudentHabitsScreen, icon: PieChart },
    { name: "VentureLab", component: DummyScreen, icon: Rocket },
  ];

  return <SharedBottomTabs tabs={studentTabs} isLocked={hasActivePlan === false} />;
};

export const StudentDrawerNavigator = () => {
  const { userName } = useAuth();
  const [hideJobs, setHideJobs] = useState(false);
  const [isIncomplete, setIsIncomplete] = useState(false);
  const [hasActivePlan, setHasActivePlan] = useState<boolean | null>(null);

  useEffect(() => {
    let isMounted = true;
    const checkPlan = async () => {
      const cached = await getCachedStudentPlanStatus();
      if (isMounted && cached !== null) {
        setHasActivePlan(cached);
      }
      const fresh = await fetchAndCacheStudentPlanStatus();
      if (isMounted) {
        setHasActivePlan(fresh);
      }
    };
    checkPlan();

    const sub = DeviceEventEmitter.addListener('PLAN_UPDATED', (data) => {
      if (isMounted && data?.isActive !== undefined) {
        setHasActivePlan(data.isActive);
      }
    });

    return () => {
      isMounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    const checkStudentYear = async () => {
      if (!userName) return;
      try {
        const response = await getStudentByEmail(userName);
        const data = response?.data || response?.message?.data || response?.message || response;
        setHideJobs(false);
        const statsRes = await getDashboardStats(userName);
        const stats = statsRes?.data || statsRes?.message || statsRes;
        if (stats && Number(stats.profile_completeness) < 60) {
          setIsIncomplete(true);
        } else {
          setIsIncomplete(false);
        }
      } catch (err) {
        console.error("Error fetching student year for navigation:", err);
      }
    };
    checkStudentYear();

    const subscription = DeviceEventEmitter.addListener('PROFILE_UPDATED', checkStudentYear);
    return () => {
      subscription.remove();
    };
  }, [userName]);

  return (
    <Drawer.Navigator
      initialRouteName={hasActivePlan === false ? "Plans" : "ModuleTabs"}
      screenListeners={({ navigation, route }) => ({
        focus: () => {
          if (hasActivePlan === false && route.name !== 'Plans' && route.name !== 'Support') {
            navigation.navigate('Plans');
          }
        }
      })}
      drawerContent={(props) => (
        <CustomDrawerContent
          {...props}
          isIncomplete={isIncomplete}
          hideJobs={hideJobs}
          hasActivePlan={hasActivePlan}
        />
      )}
      screenOptions={{
        header: () => <DashboardHeader />,
        drawerActiveBackgroundColor: 'rgba(255, 107, 0, 0.1)',
        drawerActiveTintColor: colors.accent.DEFAULT,
        drawerInactiveTintColor: colors.text.secondary,
        drawerLabelStyle: {
          fontSize: 14,
          fontWeight: '600',
          marginLeft: 8,
        },
        drawerItemStyle: {
          borderRadius: 8,
          marginHorizontal: 12,
        }
      }}
    >
      <Drawer.Screen
        name="ModuleTabs"
        component={StudentTabs}
        initialParams={{ hideJobs }}
        options={{
          drawerItemStyle: { display: 'none' } // Hidden as CustomDrawerContent will manually inject the 6 items
        }}
      />
      <Drawer.Screen
        name="Skill Path"
        component={StudentPathScreen}
        options={{
          drawerIcon: ({ color, size }) => <Navigation color={color} size={size} />,
        }}
      />
      <Drawer.Screen
        name="Campus Drives"
        component={StudentCampusDrivesScreen}
        options={{
          drawerIcon: ({ color, size }) => <Building2 color={color} size={size} />
        }}
      />
      <Drawer.Screen
        name="Mentors"
        component={StudentMentorsScreen}
        options={{
          drawerIcon: ({ color, size }) => <UserSquare2 color={color} size={size} />,
        }}
      />
      <Drawer.Screen
        name="Shorts"
        component={StudentShortsScreen}
        options={{
          drawerIcon: ({ color, size }) => <Video color={color} size={size} />,
          headerShown: false,
        }}
      />
      <Drawer.Screen
        name="Community"
        component={StudentCommunityScreen}
        options={{
          drawerIcon: ({ color, size }) => <Users color={color} size={size} />
        }}
      />
      <Drawer.Screen
        name="Events"
        component={StudentEventsScreen}
        options={{
          drawerIcon: ({ color, size }) => <Calendar color={color} size={size} />,
        }}
      />

      <Drawer.Screen
        name="Plans"
        component={StudentPlansScreen}
        options={{
          drawerIcon: ({ color, size }) => <BookOpen color={color} size={size} />
        }}
      />
      <Drawer.Screen
        name="VentureLab"
        component={EntrepreneurDrawerNavigator}
        options={{
          headerShown: false,
          drawerIcon: ({ color, size }) => <Rocket color={color} size={size} />
        }}
      />
      <Drawer.Screen
        name="Entrepreneurship"
        component={EntrepreneurDrawerNavigator}
        options={{
          headerShown: false,
          drawerItemStyle: { display: 'none' }
        }}
      />
      <Drawer.Screen
        name="Resume"
        component={StudentProfileSettingsScreen}
        options={{
          drawerIcon: ({ color, size }) => <FileText color={color} size={size} />,
          drawerItemStyle: { display: 'none' }
        }}
      />
      <Drawer.Screen
        name="ResumePreview"
        component={StudentResumePreviewScreen}
        options={{
          drawerIcon: ({ color, size }) => <FileText color={color} size={size} />,
          drawerItemStyle: { display: 'none' }
        }}
      />
      <Drawer.Screen
        name="Support"
        component={SupportScreen}
        options={{
          title: 'Support & Suggestions',
          drawerLabel: 'Support & Suggestions',
          drawerIcon: ({ color, size }) => <HelpCircle color={color} size={size} />,
          drawerItemStyle: { display: 'none' }
        }}
      />
    </Drawer.Navigator>
  );
};
