import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { IndustryDashboardScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryDashboardScreen';
import { IndustryCompanyProfileScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryCompanyProfileScreen';
import { IndustryFindTalentScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryFindTalentScreen';
import { IndustryPipelineScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryPipelineScreen';
import { IndustryProjectsScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryProjectsScreen';
import { IndustryInternshipsScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryInternshipsScreen';
import { IndustryJobsScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryJobsScreen';
import { IndustryBlueCollarJobsScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryBlueCollarJobsScreen';
import { IndustryFeedbackScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryFeedbackScreen';
import { IndustryAnalyticsScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryAnalyticsScreen';
import { IndustryPlansScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryPlansScreen';
import { IndustryCommunityScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryCommunityScreen';
import { CustomDrawerContent } from '@/components/dashboard/CustomDrawerContent';
import { colors } from '@/theme/colors';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import {
  LayoutDashboard,
  Building2,
  Briefcase,
  HardHat,
  Mail,
  FolderGit2,
  UserCheck,
  Star,
  Calendar,
  School,
  Settings,
  Users,
  CreditCard,
  Rocket,
  HelpCircle
} from 'lucide-react-native';
import { SupportScreen } from '@/screens/Dashboards/Shared/SupportScreen';
import { EntrepreneurDrawerNavigator } from './EntrepreneurDrawerNavigator';
import { IndustrySettingsScreen } from '@/screens/Dashboards/IndustryDashboard/IndustrySettingsScreen';
import { IndustryProjectPipelineScreen } from '@/screens/Dashboards/IndustryDashboard/IndustryProjectPipelineScreen';
import { SharedBottomTabs, TabConfig } from './SharedBottomTabs';

const Drawer = createDrawerNavigator();

const IndustryTabs = () => {
  const tabs: TabConfig[] = [
    { name: "Overview", component: IndustryDashboardScreen, icon: LayoutDashboard },
    { name: "Pipeline", component: IndustryPipelineScreen, icon: Mail },
    { name: "Projects", component: IndustryProjectsScreen, icon: FolderGit2 },
    { name: "Internships", component: IndustryInternshipsScreen, icon: UserCheck },
    { name: "Job Profiles", component: IndustryJobsScreen, icon: Briefcase },
    { name: "VentureLab", component: IndustryDashboardScreen, icon: Rocket }
  ];
  return <SharedBottomTabs tabs={tabs} activeTintColor={colors.purple[600]} />;
};

export const IndustryDrawerNavigator = () => {
  return (
    <Drawer.Navigator
      initialRouteName="ModuleTabs"
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        header: () => <DashboardHeader />,
        drawerActiveBackgroundColor: 'rgba(10, 128, 153, 0.1)', // #0A8099 with 10% opacity
        drawerActiveTintColor: colors.purple[600],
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
        component={IndustryTabs}
        options={{ drawerItemStyle: { display: 'none' } }}
      />
      <Drawer.Screen
        name="Blue-Collar Jobs"
        component={IndustryBlueCollarJobsScreen}
        options={{
          drawerIcon: ({ color, size }) => <HardHat color={color} size={size} />,
          drawerItemStyle: { display: 'none' }
        }}
      />
      <Drawer.Screen
        name="Company Profile"
        component={IndustryCompanyProfileScreen}
        options={{
          drawerIcon: ({ color, size }) => <Building2 color={color} size={size} />
        }}
      />
      <Drawer.Screen
        name="Community"
        component={IndustryCommunityScreen}
        options={{
          drawerIcon: ({ color, size }) => <Users color={color} size={size} />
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
        name="Settings"
        component={IndustrySettingsScreen}
        options={{
          drawerIcon: ({ color, size }) => <Settings color={color} size={size} />
        }}
      />
      {/* Hidden Screens */}
      <Drawer.Screen
        name="Find Talent"
        component={IndustryFindTalentScreen}
        options={{
          drawerIcon: ({ color, size }) => <Briefcase color={color} size={size} />,
          drawerItemStyle: { display: 'none' }
        }}
      />
      <Drawer.Screen
        name="Plans"
        component={IndustryPlansScreen}
        options={{
          drawerIcon: ({ color, size }) => <CreditCard color={color} size={size} />
        }}
      />
      <Drawer.Screen
        name="Project Pipeline"
        component={IndustryProjectPipelineScreen}
        options={{
          drawerItemStyle: { display: 'none' }
        }}
      />
      <Drawer.Screen
        name="Support"
        component={SupportScreen}
        options={{
          drawerIcon: ({ color, size }) => <HelpCircle color={color} size={size} />,
          drawerItemStyle: { display: 'none' }
        }}
      />
    </Drawer.Navigator>
  );
};
