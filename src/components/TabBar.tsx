import React from 'react';
import { View, Text, TouchableOpacity, DeviceEventEmitter } from 'react-native';
import { globalStyles } from '../styles/globalStyles';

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

        if (isCenter) {
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => handleTabPress(tab.id)}
              style={globalStyles.centerTab}
            >
              <View style={[
                globalStyles.centerTabButton,
                { backgroundColor: isActive ? '#6366f1' : '#9ca3af' }
              ]}>
                <Text style={globalStyles.centerTabIcon}>{tab.icon}</Text>
              </View>
              <Text style={[
                globalStyles.tabLabel,
                { color: isActive ? '#6366f1' : '#9ca3af' }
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
            <Text style={[
              globalStyles.tabIcon,
              { opacity: isActive ? 1 : 0.5 }
            ]}>
              {tab.icon}
            </Text>
            <Text style={[
              globalStyles.tabLabel,
              { color: isActive ? tab.color : '#9ca3af' }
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