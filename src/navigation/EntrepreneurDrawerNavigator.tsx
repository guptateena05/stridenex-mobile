import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { VentureLabDashboardScreen } from '@/screens/Dashboards/EntrepreneurDashboard/VentureLabDashboardScreen';
import { VentureLabVenturesScreen } from '@/screens/Dashboards/EntrepreneurDashboard/VentureLabVenturesScreen';
import { IdeaDiscoveryScreen } from '@/screens/Dashboards/EntrepreneurDashboard/IdeaDiscoveryScreen';
import { BusinessModelCanvasScreen } from '@/screens/Dashboards/EntrepreneurDashboard/BusinessModelCanvasScreen';
import { MarketIntelligenceScreen } from '@/screens/Dashboards/EntrepreneurDashboard/MarketIntelligenceScreen';
import { TeamCollaborationScreen } from '@/screens/Dashboards/EntrepreneurDashboard/TeamCollaborationScreen';
import { ExecutionHubScreen } from '@/screens/Dashboards/EntrepreneurDashboard/ExecutionHubScreen';
import { SupportScreen } from '@/screens/Dashboards/Shared/SupportScreen';
import { CustomDrawerContent } from '@/components/dashboard/CustomDrawerContent';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import {
  LayoutDashboard,
  Folder,
  Lightbulb,
  Layers,
  Sliders,
  Users,
  HelpCircle,
} from 'lucide-react-native';
import { SharedBottomTabs, TabConfig } from './SharedBottomTabs';

const Drawer = createDrawerNavigator();

const EntrepreneurTabs = () => {
  const tabs: TabConfig[] = [
    { name: "Overview", component: VentureLabDashboardScreen, icon: LayoutDashboard },
    { name: "My Ventures", component: VentureLabVenturesScreen, icon: Folder },
    { name: "Discovery", component: IdeaDiscoveryScreen, icon: Lightbulb },
    { name: "Canvas", component: BusinessModelCanvasScreen, icon: Layers },
    { name: "Execution", component: ExecutionHubScreen, icon: Sliders },
    { name: "Team", component: TeamCollaborationScreen, icon: Users },
  ];
  return <SharedBottomTabs tabs={tabs} activeTintColor="#0F0FBD" initialRouteName="Overview" />;
};

export const EntrepreneurDrawerNavigator = () => {
  return (
    <Drawer.Navigator
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        header: () => <DashboardHeader title="VentureLab" />,
        drawerActiveBackgroundColor: '#EEF2FF', // var(--b) soft background
        drawerActiveTintColor: '#0F0FBD',
        drawerInactiveTintColor: '#475569',
        drawerLabelStyle: {
          fontSize: 14,
          fontWeight: '600',
          marginLeft: 8,
        },
        drawerItemStyle: {
          borderRadius: 8,
          marginHorizontal: 12,
        },
      }}
    >
      <Drawer.Screen
        name="ModuleTabs"
        component={EntrepreneurTabs}
        options={{ drawerItemStyle: { display: 'none' } }}
      />

      {/* 1. Overview */}
      <Drawer.Screen
        name="Overview"
        component={VentureLabDashboardScreen}
        options={{
          drawerIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} />,
        }}
      />

      {/* 2. My Ventures */}
      <Drawer.Screen
        name="My Ventures"
        component={VentureLabVenturesScreen}
        options={{
          drawerIcon: ({ color, size }) => <Folder color={color} size={size} />,
        }}
      />

      {/* 3. Idea Discovery */}
      <Drawer.Screen
        name="Idea Discovery"
        component={IdeaDiscoveryScreen}
        options={{
          drawerIcon: ({ color, size }) => <Lightbulb color={color} size={size} />,
        }}
      />

      {/* 4. Business Model Canvas */}
      <Drawer.Screen
        name="Business Model Canvas"
        component={BusinessModelCanvasScreen}
        options={{
          drawerIcon: ({ color, size }) => <Layers color={color} size={size} />,
        }}
      />

      {/* 5. Execution Hub */}
      <Drawer.Screen
        name="Execution Hub"
        component={ExecutionHubScreen}
        options={{
          drawerIcon: ({ color, size }) => <Sliders color={color} size={size} />,
        }}
      />

      {/* 6. Team & Collaboration */}
      <Drawer.Screen
        name="Team & Collaboration"
        component={TeamCollaborationScreen}
        options={{
          drawerIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />

      {/* Support */}
      <Drawer.Screen
        name="Support"
        component={SupportScreen}
        initialParams={{ isVentureLab: true }}
        options={{
          title: 'Support & Suggestions',
          drawerLabel: 'Support & Suggestions',
          drawerIcon: ({ color, size }) => <HelpCircle color={color} size={size} />,
        }}
      />
    </Drawer.Navigator>
  );
};
