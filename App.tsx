import React, { useState, useEffect, useRef } from 'react';
import { View } from 'react-native';
import TabBar from './src/components/TabBar';
import ThongTinScreen from './src/screens/ThongTinScreen';
import GiaPhaScreen from './src/screens/GiaPhaScreen';
import CaNhanScreen from './src/screens/CaNhanScreen';
import LichScreen from './src/screens/LichScreen';
import BlogScreen from './src/screens/BlogScreen';
import { globalStyles } from './src/styles/globalStyles';
import { WelcomeScreen } from './src/screens/auth/WelcomeScreen';
import { LoginScreen } from './src/screens/auth/LoginScreen';
import { RegisterScreen } from './src/screens/auth/RegisterScreen';
import HuongDanThucHanhScreen from './src/screens/HuongDanThucHanhScreen';
import HuongDanLoiKhanScreen from './src/screens/HuongDanLoiKhanScreen';
import DeXuatNhaBanHangScreen from './src/screens/DeXuatNhaBanHangScreen';
import TimThayCungScreen from './src/screens/TimThayCungScreen';
import TopUpScreen from './src/screens/TopUpScreen';
import HolidayDetailScreen from './src/screens/HolidayDetailScreen';
import ChatBot from './src/components/ChatBot';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { DeviceEventEmitter } from 'react-native';

const DEFAULT_BACKEND_LOCAL = 'https://wibu.tokyo/kinhle';
const BACKEND_BASE = global?.BACKEND_BASE || DEFAULT_BACKEND_LOCAL;

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authScreen, setAuthScreen] = useState<'welcome' | 'login' | 'register'>('welcome');
  const [activeTab, setActiveTab] = useState<string>('thongtin');
  const [screenHistory, setScreenHistory] = useState<{ screen: string; params?: any }[]>([{ screen: 'main' }]);

  const prevScreenRef = useRef<string>('');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    
    // Listen for logout event
    const logoutListener = DeviceEventEmitter.addListener('userLoggedOut', () => {
      if (isMountedRef.current) {
        setIsAuthenticated(false);
        setAuthScreen('welcome');
        setActiveTab('thongtin');
        setScreenHistory([{ screen: 'main' }]);
      }
    });
    (async () => {
      try {
        const token = await AsyncStorage.getItem('user_token');
        if (token) {
          try {
            const res = await axios.get(`${BACKEND_BASE}/api/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 6000,
            });
            // API returns {success: true, data: {user object}}
            const userData = res?.data?.data || res?.data;
            if (userData && isMountedRef.current) {
              await AsyncStorage.setItem('user', JSON.stringify(userData));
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
      logoutListener && logoutListener.remove && logoutListener.remove();
    };
  }, []);

  const navigateTo = (screen: string, params?: any) => {
    if (!isMountedRef.current) return;
    requestAnimationFrame(() => {
      setScreenHistory((prev) => [...prev, { screen, params }]);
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

  // NOTE: render ALL main tabs but hide those not active to keep them mounted.
  const currentScreenData = getCurrentScreen();
  const currentScreen = currentScreenData.screen;
  const screenParams = currentScreenData.params;

  const thongTinNode = (
    <View style={{ flex: 1, display: activeTab === 'thongtin' ? 'flex' : 'none' }}>
      {(() => {
        if (currentScreen === 'holidaydetail') {
          return (
            <HolidayDetailScreen
              key={`holidaydetail-${screenParams?.holidayId}`}
              onBack={goBack}
              onNavigate={navigateTo}
              holidayId={screenParams?.holidayId}
            />
          );
        }
        if (currentScreen === 'huongdanthuchhanh') {
          return (
            <HuongDanThucHanhScreen
              key="huongdanthuchhanh"
              onBack={goBack}
              onNavigate={navigateTo}
              festivalTitle={screenParams?.festivalTitle}
              festivalType={screenParams?.festivalType}
            />
          );
        }
        if (currentScreen === 'huongdanloikhan') {
          return (
            <HuongDanLoiKhanScreen
              key={`huongdanloikhan-${String(screenParams?.query || '')}`}
              onBack={goBack}
              onNavigate={navigateTo}
              initialQuery={screenParams?.query}
              categoryFilter={screenParams?.categoryFilter}
            />
          );
        }
        if (currentScreen === 'dexuatnhabanhang') {
          return <DeXuatNhaBanHangScreen key="dexuatnhabanhang" onBack={goBack} />;
        }
        if (currentScreen === 'timthaycung') {
          return <TimThayCungScreen key="timthaycung" onBack={goBack} />;
        }
        if (currentScreen === 'topup') {
          return <TopUpScreen key="topup" />;
        }
        return <ThongTinScreen key="thongtin-main" onNavigate={navigateTo} />;
      })()}
    </View>
  );

  const giaPhaNode = (
    <View style={{ flex: 1, display: activeTab === 'giapha' ? 'flex' : 'none' }}>
      <GiaPhaScreen key="giapha" />
    </View>
  );

  const caNhanNode = (
    <View style={{ flex: 1, display: activeTab === 'canhan' ? 'flex' : 'none' }}>
      <CaNhanScreen key="canhan" />
    </View>
  );

  const lichNode = (
    <View style={{ flex: 1, display: activeTab === 'lich' ? 'flex' : 'none' }}>
      <LichScreen key="lich" />
    </View>
  );

  const blogNode = (
    <View style={{ flex: 1, display: activeTab === 'blog' ? 'flex' : 'none' }}>
      <BlogScreen key="blog" />
    </View>
  );

  const tabs = [
    { id: 'thongtin', label: 'Thông tin', icon: '🏠', color: '#dc2626' },
    { id: 'giapha', label: 'Gia phả', icon: '👥', color: '#d97706' },
    { id: 'canhan', label: 'Cá nhân', icon: '👤', color: '#6366f1' },
    { id: 'lich', label: 'Lịch', icon: '📅', color: '#059669' },
    { id: 'blog', label: 'Blog', icon: '📚', color: '#a855f7' },
  ];

  const appPrimary =
    (globalStyles as any)?.primaryColor ||
    (globalStyles as any)?.primary ||
    '#4f46e5';

  return (
    <View style={globalStyles.appContainer}>
      <View style={globalStyles.screenContainer}>
        {thongTinNode}
        {giaPhaNode}
        {caNhanNode}
        {lichNode}
        {blogNode}
      </View>

      <ChatBot key="chatbot" activeTab={activeTab} primaryColor={appPrimary} avoidOnTabs={['blog']} />

      <TabBar
        activeTab={activeTab}
        tabs={tabs}
        onTabPress={handleTabPress}
      />
    </View>
  );
};

export default App;