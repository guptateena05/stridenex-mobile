import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Platform, View, Alert } from 'react-native';
import { colors } from '@/theme/colors';
import { Lock } from 'lucide-react-native';

const Tab = createBottomTabNavigator();

export type TabConfig = {
  name: string;
  label?: string;
  component: React.ComponentType<any>;
  icon: React.ElementType;
  hide?: boolean;
  initialParams?: any;
};

export type SharedBottomTabsProps = {
  tabs: TabConfig[];
  activeTintColor?: string;
  isLocked?: boolean;
  initialRouteName?: string;
};

export const SharedBottomTabs = ({
  tabs,
  activeTintColor = colors.accent.DEFAULT,
  isLocked = false,
  initialRouteName,
}: SharedBottomTabsProps) => {
  return (
    <Tab.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: activeTintColor,
        tabBarInactiveTintColor: colors.text.secondary,
        tabBarStyle: {
          height: Platform.OS === 'ios' ? 85 : 70,
          paddingBottom: Platform.OS === 'ios' ? 25 : 10,
          paddingTop: 10,
          borderTopWidth: 0,
          backgroundColor: '#ffffff',
          elevation: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.08,
          shadowRadius: 16,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          position: 'absolute',
        },
        tabBarLabelStyle: {
          fontSize: 9.5,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarAllowFontScaling: false,
        tabBarItemStyle: {
          paddingHorizontal: 0,
          paddingVertical: 2,
        }
      }}
    >
      {tabs.map((tab) => {
        if (tab.hide) return null;
        
        return (
          <Tab.Screen
            key={tab.name}
            name={tab.name}
            component={tab.component}
            initialParams={tab.initialParams}
            listeners={({ navigation }) => ({
              tabPress: (e) => {
                if (tab.name === 'Entrepreneurship' || tab.name === 'VentureLab') {
                  e.preventDefault();
                  const parent = navigation?.getParent?.();
                  if (parent) {
                    try {
                      parent.navigate('VentureLab');
                    } catch {
                      parent.navigate('Entrepreneurship');
                    }
                  } else {
                    try {
                      navigation.navigate('VentureLab');
                    } catch {
                      navigation.navigate('Entrepreneurship');
                    }
                  }
                  return;
                }
                if (isLocked) {
                  e.preventDefault();
                  const parent = navigation?.getParent?.();
                  if (parent) {
                    parent.navigate('Plans');
                  } else {
                    navigation.navigate('Plans');
                  }
                }
              }
            })}
            options={{
              tabBarLabel: tab.label ?? tab.name,
              tabBarIcon: ({ color, focused }) => {
                const IconComponent = tab.icon;
                return (
                  <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
                    <IconComponent color={color} size={focused ? 24 : 22} strokeWidth={focused ? 2.5 : 2} />
                    {isLocked && (
                      <View style={{
                        position: 'absolute',
                        top: -3,
                        right: -6,
                        backgroundColor: '#FEF3C7',
                        borderRadius: 6,
                        padding: 1.5,
                        borderWidth: 0.5,
                        borderColor: '#F59E0B'
                      }}>
                        <Lock size={9} color="#D97706" />
                      </View>
                    )}
                  </View>
                );
              }
            }}
          />
        );
      })}
    </Tab.Navigator>
  );
};
