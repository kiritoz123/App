import React, { useState, useEffect, useRef } from 'react';
import { View } from 'react-native';
import TabBar from './src/components/TabBar';
import ThongTinScreen from './src/screens/ThongTinScreen';
import GiaPhaScreen from './src/screens/GiaPhaScreen';
import CaNhanScreen from './src/screens/CaNhanScreen';
import LichScreen from './src/screens/LichScreen';
import BlogScreen from './src/screens/BlogScreen';
import { globalStyles } from './src/styles/globalStyles';

// Import màn hình auth
import { WelcomeScreen } from './src/screens/auth/WelcomeScreen';
import { LoginScreen } from './src/screens/auth/LoginScreen';
import { RegisterScreen } from './src/screens/auth/RegisterScreen';

// Import các màn hình con
import HuongDanThucHanhScreen from './src/screens/HuongDanThucHanhScreen';
import HuongDanLoiKhanScreen from './src/screens/HuongDanLoiKhanScreen';
import DeXuatNhaBanHangScreen from './src/screens/DeXuatNhaBanHangScreen';
import TimThayCungScreen from './src/screens/TimThayCungScreen';
import HolidayDetailScreen from './src/screens/HolidayDetailScreen';

// Import ChatBot component
import ChatBot from './src/components/ChatBot';

import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

// Backend base used for validating token on startup (optional)
const DEFAULT_BACKEND_LOCAL = 'http://54.91.74.62:4000';
const BACKEND_BASE = global?.BACKEND_BASE || DEFAULT_BACKEND_LOCAL;

interface Tab {
  id: string;
  label: string;
  icon: string;
  color: string;
}

interface ScreenHistoryItem {
  screen: string;
  params?: any;
}

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authScreen, setAuthScreen] = useState<'welcome' | 'login' | 'register'>('welcome');
  const [activeTab, setActiveTab] = useState<string>('thongtin');
  const [screenHistory, setScreenHistory] = useState<ScreenHistoryItem[]>([{ screen: 'main' }]);
  
  // Track previous screen to force unmount when switching
  const prevScreenRef = useRef<string>('');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    // On app start check whether user is already logged in
    (async () => {
      if (!isMountedRef.current) return;

      try {
        const token = await AsyncStorage.getItem('user_token');
        if (token) {
          try {
            const res = await axios.get(`${BACKEND_BASE}/api/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 6000,
            });
            if (res?.data && isMountedRef.current) {
              await AsyncStorage.setItem('user', JSON.stringify(res.data));
              setIsAuthenticated(true);
              setActiveTab('thongtin');
              setAuthScreen('welcome');
              return;
            }
          } catch (err) {
            console.warn('auth validation failed', err?.response?.data || err.message || err);
            const raw = await AsyncStorage.getItem('user');
            if (raw && isMountedRef.current) {
              setIsAuthenticated(true);
              setActiveTab('thongtin');
              return;
            }
          }
        } else {
          const raw = await AsyncStorage.getItem('user');
          if (raw && isMountedRef.current) {
            setIsAuthenticated(true);
            setActiveTab('thongtin');
            return;
          }
        }
      } catch (e) {
        console.warn('startup auth check error', e);
      }
    })();

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const navigateTo = (screen: string, params?: any) => {
    if (!isMountedRef.current) return;
    // Force a small delay to allow previous screen to cleanup
    requestAnimationFrame(() => {
      setScreenHistory([...screenHistory, { screen, params }]);
    });
  };

  const goBack = () => {
    if (!isMountedRef.current) return;
    if (screenHistory.length > 1) {
      requestAnimationFrame(() => {
        const newHistory = [...screenHistory];
        newHistory.pop();
        setScreenHistory(newHistory);
      });
    }
  };

  const handleTabPress = (tabId: string) => {
    if (!isMountedRef.current) return;
    // Force cleanup by resetting history before switching tabs
    requestAnimationFrame(() => {
      setActiveTab(tabId);
      setScreenHistory([{ screen: 'main' }]);
      prevScreenRef.current = '';
    });
  };

  const handleLoginSuccess = async (user?: any, token?: string) => {
    if (!isMountedRef.current) return;
    try {
      if (token) {
        await AsyncStorage.setItem('user_token', token);
      }
      if (user) {
        await AsyncStorage.setItem('user', JSON.stringify(user));
      }
    } catch (e) {
      console.warn('persist login info', e);
    }
    setIsAuthenticated(true);
    setActiveTab('thongtin');
    setScreenHistory([{ screen: 'main' }]);
  };

  const handleSkipLogin = () => {
    if (!isMountedRef.current) return;
    setIsAuthenticated(true);
    setActiveTab('thongtin');
    setScreenHistory([{ screen: 'main' }]);
  };

  const handleGoToRegister = () => {
    if (!isMountedRef.current) return;
    setAuthScreen('register');
  };

  const handleGoToLogin = () => {
    if (!isMountedRef.current) return;
    setAuthScreen('login');
  };

  const handleBackToWelcome = () => {
    if (!isMountedRef.current) return;
    setAuthScreen('welcome');
  };

  const getCurrentScreen = () => {
    return screenHistory[screenHistory.length - 1];
  };

  // Render màn hình auth if not authenticated
  if (!isAuthenticated) {
    switch (authScreen) {
      case 'login':
        return (
          <LoginScreen
            onLoginSuccess={(user?: any, token?: string) => handleLoginSuccess(user, token)}
            onGoToRegister={handleGoToRegister}
            onBack={handleBackToWelcome}
            onSkip={handleSkipLogin}
          />
        );
      case 'register':
        return (
          <RegisterScreen
            onRegisterSuccess={(user?: any, token?: string) => handleLoginSuccess(user, token)}
            onGoToLogin={handleGoToLogin}
            onBack={handleBackToWelcome}
            onSkip={handleSkipLogin}
          />
        );
      default:
        return (
          <WelcomeScreen
            onLogin={() => setAuthScreen('login')}
            onRegister={() => setAuthScreen('register')}
            onSkip={handleSkipLogin}
          />
        );
    }
  }

  // Render app when authenticated (or trial)
  const renderScreen = (): React.ReactNode => {
    const currentScreenData = getCurrentScreen();
    const currentScreen = currentScreenData.screen;
    const screenParams = currentScreenData.params;

    // Track screen changes to force cleanup
    const screenKey = `${activeTab}-${currentScreen}`;
    if (prevScreenRef.current !== screenKey) {
      prevScreenRef.current = screenKey;
    }

    // Render màn hình con của tab Thông tin
    if (activeTab === 'thongtin') {
      switch (currentScreen) {
        case 'holidaydetail':
          return (
            <HolidayDetailScreen
              key={`holidaydetail-${screenParams?.holidayId}`}
              onBack={goBack}
              onNavigate={navigateTo}
              holidayId={screenParams?.holidayId}
            />
          );
        case 'huongdanthuchhanh':
          return (
            <HuongDanThucHanhScreen
              key="huongdanthuchhanh"
              onBack={goBack}
              onNavigate={navigateTo}
            />
          );
        case 'huongdanloikhan':
          return (
            <HuongDanLoiKhanScreen
              key="huongdanloikhan"
              onBack={goBack}
              onNavigate={navigateTo}
            />
          );
        case 'dexuatnhabanhang':
          return <DeXuatNhaBanHangScreen key="dexuatnhabanhang" onBack={goBack} />;
        case 'timthaycung':
          return <TimThayCungScreen key="timthaycung" onBack={goBack} />;
        default:
          return <ThongTinScreen key="thongtin-main" onNavigate={navigateTo} />;
      }
    }

    // Render các tab khác với unique keys để force remount
    switch (activeTab) {
      case 'giapha':
        return <GiaPhaScreen key="giapha" />;
      case 'canhan':
        return <CaNhanScreen key="canhan" />;
      case 'lich':
        return <LichScreen key="lich" />;
      case 'blog':
        return <BlogScreen key="blog" />;
      default:
        return <CaNhanScreen key="canhan-default" />;
    }
  };

  const tabs: Tab[] = [
    { id: 'thongtin', label: 'Thông tin', icon: '🏠', color: '#dc2626' },
    { id: 'giapha', label: 'Gia phả', icon: '👥', color: '#d97706' },
    { id: 'canhan', label: 'Cá nhân', icon: '👤', color: '#6366f1' },
    { id: 'lich', label: 'Lịch', icon: '📅', color: '#059669' },
    { id: 'blog', label: 'Blog', icon: '📚', color: '#a855f7' },
  ];

  return (
    <View style={globalStyles.appContainer}>
      <View style={globalStyles.screenContainer}>
        {renderScreen()}
      </View>

      <ChatBot key="chatbot" />

      <TabBar
        activeTab={activeTab}
        tabs={tabs}
        onTabPress={handleTabPress}
      />
    </View>
  );
};

export default App;