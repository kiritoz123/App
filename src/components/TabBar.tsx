import React from 'react';
import { View, Text, TouchableOpacity, DeviceEventEmitter } from 'react-native';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { globalStyles } from '../styles/globalStyles';

// SVG Icons
const HomeIcon = ({ size = 24, color = '#9ca3af' }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 12L5 10M5 10L12 3L19 10M5 10V20C5 20.5523 5.44772 21 6 21H9M19 10L21 12M19 10V20C19 20.5523 18.5523 21 18 21H15M9 21C9.55228 21 10 20.5523 10 20V16C10 15.4477 10.4477 15 11 15H13C13.5523 15 14 15.4477 14 16V20C14 20.5523 14.4477 21 15 21M9 21H15" 
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>
);

const FamilyIcon = ({ size = 24, color = '#9ca3af' }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M17 21V19C17 17.9391 16.5786 16.9217 15.8284 16.1716C15.0783 15.4214 14.0609 15 13 15H5C3.93913 15 2.92172 15.4214 2.17157 16.1716C1.42143 16.9217 1 17.9391 1 19V21" 
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <Circle cx="9" cy="7" r="4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <Path d="M23 21V19C22.9993 18.1137 22.7044 17.2528 22.1614 16.5523C21.6184 15.8519 20.8581 15.3516 20 15.13" 
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <Path d="M16 3.13C16.8604 3.35031 17.623 3.85071 18.1676 4.55232C18.7122 5.25392 19.0078 6.11683 19.0078 7.005C19.0078 7.89318 18.7122 8.75608 18.1676 9.45769C17.623 10.1593 16.8604 10.6597 16 10.88" 
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>
);

const UserIcon = ({ size = 24, color = '#9ca3af' }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" 
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <Circle cx="12" cy="7" r="4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>
);

const CalendarIcon = ({ size = 24, color = '#9ca3af' }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="4" width="18" height="18" rx="2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <Path d="M16 2V6M8 2V6M3 10H21" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>
);

const BookIcon = ({ size = 24, color = '#9ca3af' }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4 19.5C4 18.837 4.26339 18.2011 4.73223 17.7322C5.20107 17.2634 5.83696 17 6.5 17H20" 
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <Path d="M6.5 2H20V22H6.5C5.83696 22 5.20107 21.7366 4.73223 21.2678C4.26339 20.7989 4 20.163 4 19.5V4.5C4 3.83696 4.26339 3.20107 4.73223 2.73223C5.20107 2.26339 5.83696 2 6.5 2V2Z" 
      stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>
);

const getIconComponent = (iconName: string) => {
  switch (iconName) {
    case 'home':
    case '🏠':
      return HomeIcon;
    case 'family':
    case '👥':
      return FamilyIcon;
    case 'user':
    case '👤':
      return UserIcon;
    case 'calendar':
    case '📅':
      return CalendarIcon;
    case 'book':
    case '📚':
      return BookIcon;
    default:
      return HomeIcon;
  }
};

// Interface cho props
interface Tab {
  id: string;
  label: string;
  icon: string;
  color: string;
}

interface TabBarProps {
  activeTab: string;
  tabs: Tab[];
  onTabPress: (tabId: string) => void;
}

const TabBar: React.FC<TabBarProps> = ({ activeTab, tabs, onTabPress }) => {
  const handleTabPress = (tabId: string) => {
    onTabPress(tabId);
    // Emit event when tab is changed
    DeviceEventEmitter.emit('tabChanged', tabId);
  };

  return (
    <View style={globalStyles.tabBar}>
      {tabs.map((tab: Tab, index: number) => {
        const isActive: boolean = activeTab === tab.id;
        const isCenter: boolean = index === 2;
        const IconComponent = getIconComponent(tab.icon);
        const iconColor = isActive ? '#dc2626' : '#9ca3af'; // Red when active

        if (isCenter) {
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => handleTabPress(tab.id)}
              style={globalStyles.centerTab}
            >
              <View style={[
                globalStyles.centerTabButton,
                { backgroundColor: isActive ? '#dc2626' : '#9ca3af' }
              ]}>
                <IconComponent size={26} color="#fff" />
              </View>
              <Text style={[
                globalStyles.tabLabel,
                { color: isActive ? '#dc2626' : '#9ca3af' }
              ]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity
            key={tab.id}
            onPress={() => handleTabPress(tab.id)}
            style={globalStyles.tab}
          >
            <IconComponent size={24} color={iconColor} />
            <Text style={[
              globalStyles.tabLabel,
              { color: isActive ? '#dc2626' : '#9ca3af' }
            ]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export default TabBar;