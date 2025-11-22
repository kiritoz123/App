import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Modal,
  Alert,
  DeviceEventEmitter,
  Animated,
  StyleSheet,
  TextInput,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { globalStyles } from '../styles/globalStyles';
import Header from '../components/Header';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TopUpScreen from './TopUpScreen';
import StoreSelectionScreen from './DeXuatNhaBanHangScreen';
import axios from 'axios';

type SavedPrayer = {
  title: string;
  content: string;
};

type User = {
  id?: string | number;
  name?: string;
  email?: string;
  walletBalance?: number;
  [k: string]: any;
};

// Brand / unified colors
const BEIGE = '#F5E6D0';
const PRIMARY = '#7F1313'; // brown-red requested
const GOLD = '#FBB03B';
const USER_KEY = 'user'; // local cached user
const SAVED_PRAYERS_KEY = '@saved_prayers';
const RATE_VND_PER_COIN = 1000;

const DEFAULT_BACKEND_LOCAL = 'https://wibu.tokyo/kinhle';
const BACKEND_BASE = (global as any)?.BACKEND_BASE || DEFAULT_BACKEND_LOCAL;

const CloseIcon = ({ size = 18, color = PRIMARY }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M18 6L6 18M6 6l12 12" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const WalletIcon = ({ size = 16, color = '#fff' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 7h15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3V7z" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M21 9v2" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M7 12h.01" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const NotificationBanner = ({ visible, message, onHide, type = 'success' }: { visible: boolean; message: string; onHide: () => void; type?: 'success' | 'error' }) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let t: any;
    if (visible) {
      Animated.timing(anim, { toValue: 1, duration: 250, useNativeDriver: true }).start();
      t = setTimeout(() => {
        Animated.timing(anim, { toValue: 0, duration: 250, useNativeDriver: true }).start(onHide);
      }, 3500);
    }
    return () => clearTimeout(t);
  }, [visible]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.notify,
        {
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }],
          backgroundColor: type === 'success' ? PRIMARY : '#ef4444',
        },
      ]}
    >
      <Text style={styles.notifyText}>{message}</Text>
    </Animated.View>
  );
};

const CaNhanScreen: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [balanceCoins, setBalanceCoins] = useState<number>(0);
  const [savedPrayers, setSavedPrayers] = useState<SavedPrayer[]>([]);
  const [viewPrayer, setViewPrayer] = useState<SavedPrayer | null>(null);
  const [showTopUpModal, setShowTopUpModal] = useState<boolean>(false);
  const [showSavedModal, setShowSavedModal] = useState<boolean>(false);

  // New: store modal
  const [showStoreModal, setShowStoreModal] = useState<boolean>(false);

  // New: create prayer modal
  const [showCreatePrayerModal, setShowCreatePrayerModal] = useState<boolean>(false);
  const [newPrayerTitle, setNewPrayerTitle] = useState<string>('');
  const [newPrayerContent, setNewPrayerContent] = useState<string>('');

  const [notify, setNotify] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({ visible: false, message: '', type: 'success' });

  useEffect(() => {
    loadUserAndPrayers();
    const sub = DeviceEventEmitter.addListener('userUpdated', async () => {
      console.log('[CaNhanScreen] userUpdated event received, reloading user data...');
      await loadUserAndPrayers();
    });
    return () => sub && sub.remove && sub.remove();
  }, []);

  // load user: prefer backend if token exists, otherwise fallback to local cached USER_KEY
  const loadUserAndPrayers = async () => {
    try {
      const s = await AsyncStorage.getItem(SAVED_PRAYERS_KEY);
      setSavedPrayers(s ? JSON.parse(s) : []);

      const token = await AsyncStorage.getItem('user_token');
      if (token) {
        try {
          const res = await axios.get(`${BACKEND_BASE}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 8000,
          });
          // API returns {success: true, data: {user object}}
          const u = res.data?.data || res.data;
          console.log('[CaNhanScreen] User data from /api/auth/me:', JSON.stringify(res.data, null, 2));
          if (u) {
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
            setUser(u);
            // Use 'balance' field from API response (in VND), convert to coins
            const balanceVND = Number(u.balance || u.walletBalance || 0);
            setBalanceCoins(Math.floor(balanceVND / RATE_VND_PER_COIN));
            console.log('[CaNhanScreen] Set user:', u.name, u.email, 'Balance coins:', Math.floor(balanceVND / RATE_VND_PER_COIN));
            return;
          }
        } catch (err) {
          console.warn('fetch /api/auth/me failed', (err && (err as any).response && (err as any).response.data) || (err as any).message || err);
        }
      }

      const raw = await AsyncStorage.getItem(USER_KEY);
      const uLocal = raw ? JSON.parse(raw) : null;
      console.log('[CaNhanScreen] Using cached user data:', uLocal?.name, uLocal?.email);
      setUser(uLocal);
      // Use 'balance' field from cached data (in VND), convert to coins
      const balanceVND = Number(uLocal?.balance || uLocal?.walletBalance || 0);
      setBalanceCoins(Math.floor(balanceVND / RATE_VND_PER_COIN));
    } catch (e) {
      console.warn('loadUserAndPrayers', e);
    }
  };

  const handleTxUpdate = async (tx: any) => {
    try {
      if (!tx) return;
      if (tx.status === 'confirmed') {
        // refresh user from backend if possible
        const token = await AsyncStorage.getItem('user_token');
        if (token) {
          try {
            const res = await axios.get(`${BACKEND_BASE}/api/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 8000,
            });
            // API returns {success: true, data: {user object}}
            const fresh = res.data?.data || res.data;
            if (fresh) {
              await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
              setUser(fresh);
              // Use 'balance' field from API (in VND), convert to coins
              const balanceVND = Number(fresh.balance || fresh.walletBalance || 0);
              setBalanceCoins(Math.floor(balanceVND / RATE_VND_PER_COIN));
            }
          } catch (err) {
            // fallback local
            console.warn('refresh user after tx failed', err);
            const raw = await AsyncStorage.getItem(USER_KEY);
            const u = raw ? JSON.parse(raw) : {};
            const credit = tx.coins || Math.floor(tx.amountVND / RATE_VND_PER_COIN);
            u.walletBalance = (u.walletBalance ? Number(u.walletBalance) : 0) + credit;
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
            setUser(u);
            setBalanceCoins(u.walletBalance);
          }
        } else {
          const raw = await AsyncStorage.getItem(USER_KEY);
          const u = raw ? JSON.parse(raw) : {};
          const credit = tx.coins || Math.floor(tx.amountVND / RATE_VND_PER_COIN);
          u.walletBalance = (u.walletBalance ? Number(u.walletBalance) : 0) + credit;
          await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
          setUser(u);
          setBalanceCoins(u.walletBalance);
        }

        setShowTopUpModal(false);
        setNotify({ visible: true, message: `Nạp thành công: +${tx.coins || Math.floor(tx.amountVND / RATE_VND_PER_COIN)} coin`, type: 'success' });
        DeviceEventEmitter.emit && DeviceEventEmitter.emit('userUpdated');
      } else if (tx.status === 'failed') {
        setNotify({ visible: true, message: `Thanh toán thất bại: ${tx.id}`, type: 'error' });
        Alert.alert('Thanh toán thất bại', `Giao dịch ${tx.id} không thành công.`);
      }
    } catch (err) {
      console.warn('handleTxUpdate error', err);
      setNotify({ visible: true, message: 'Lỗi khi cập nhật giao dịch', type: 'error' });
    }
  };

  const profileName = user?.email || user?.name || 'Khách';
  const initials = (user?.email || user?.name || 'KH').substring(0, 2).toUpperCase();

  // quick actions (UNIFIED color scheme: primary + subtle bg)
  const quickActions = [
    { label: 'Sự kiện', count: 3, icon: '📅', onPress: () => Alert.alert('Sự kiện', 'Mở Sự kiện (demo)') },
    { label: 'Yêu thích', count: 12, icon: '❤️', onPress: () => Alert.alert('Yêu thích', 'Mở Yêu thích (demo)') },
    { label: 'Album', count: 8, icon: '🖼️', onPress: () => Alert.alert('Album', 'Mở Album (demo)') },
    { label: 'Ghi âm', count: 5, icon: '🎤', onPress: () => Alert.alert('Ghi âm', 'Mở Ghi âm (demo)') },
  ];

  // saved prayers helpers
  const openPrayer = (p: SavedPrayer) => {
    setViewPrayer(p);
    setShowSavedModal(false);
  };

  const removePrayer = async (index: number) => {
    try {
      const next = [...savedPrayers];
      const removed = next.splice(index, 1);
      setSavedPrayers(next);
      await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(next));
      setNotify({ visible: true, message: `Đã xoá: ${removed[0]?.title || 'lời khấn'}`, type: 'success' });
    } catch (err) {
      console.warn('removePrayer', err);
      setNotify({ visible: true, message: 'Xoá không thành công', type: 'error' });
    }
  };

  const handleSavePrayer = async () => {
    try {
      const title = (newPrayerTitle || '').trim();
      const content = (newPrayerContent || '').trim();
      if (!title) {
        Alert.alert('Thiếu tiêu đề', 'Vui lòng nhập tiêu đề cho lời khấn.');
        return;
      }
      if (!content) {
        Alert.alert('Thiếu nội dung', 'Vui lòng nhập nội dung lời khấn.');
        return;
      }
      const next = [{ title, content }, ...savedPrayers];
      setSavedPrayers(next);
      await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(next));
      setNewPrayerTitle('');
      setNewPrayerContent('');
      setShowCreatePrayerModal(false);
      setNotify({ visible: true, message: 'Đã lưu lời khấn', type: 'success' });
      // open saved modal to show list
      setShowSavedModal(true);
    } catch (err) {
      console.warn('handleSavePrayer', err);
      setNotify({ visible: true, message: 'Lưu lời khấn thất bại', type: 'error' });
    }
  };

  // Logout handler: confirm, clear storage, reset state, emit event
  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi tài khoản ?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          try {
            await AsyncStorage.removeItem('user_token');
            await AsyncStorage.removeItem(USER_KEY);
            setUser(null);
            setBalanceCoins(0);
            setNotify({ visible: true, message: 'Bạn đã đăng xuất', type: 'success' });
            DeviceEventEmitter.emit && DeviceEventEmitter.emit('userLoggedOut');
          } catch (err) {
            console.warn('logout error', err);
            setNotify({ visible: true, message: 'Đăng xuất thất bại', type: 'error' });
          }
        },
      },
    ]);
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={BEIGE} />
      <SafeAreaView style={[globalStyles.container, { backgroundColor: BEIGE }]}>
        <Header onAccountPress={() => console.log('Account pressed')} onSearchPress={() => console.log('Search pressed')} />

        <NotificationBanner
          visible={notify.visible}
          message={notify.message}
          type={notify.type}
          onHide={() => setNotify((s) => ({ ...s, visible: false }))}
        />

        <ScrollView style={globalStyles.content} contentContainerStyle={{ paddingBottom: 20 }}>
          <View style={[globalStyles.profileCard, { marginTop: 16, backgroundColor: '#fff' }]}>
            <View style={[globalStyles.profileAvatar, { backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }]}>
              <View style={styles.avatarInner}>
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>
            </View>
            <Text style={[globalStyles.profileName, { color: PRIMARY }]}>{profileName}</Text>
            <Text style={globalStyles.profileEmail}>{user?.email || 'khach@example.com'}</Text>

            <View style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: 12, color: '#6b7280' }}>Số dư ví</Text>
              <Text style={styles.balanceNumber}>
                {balanceCoins.toLocaleString()} coin
              </Text>
              <View style={{ marginTop: 6, flexDirection: 'row' }}>
                <TouchableOpacity onPress={() => setShowTopUpModal(true)} style={[localStyles.walletBtn, { backgroundColor: PRIMARY }]}>
                  <View style={styles.walletBtnInner}>
                    <WalletIcon size={16} color="#fff" />
                    <Text style={styles.walletBtnText}>  Nạp</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => Alert.alert('Lịch sử', 'Tính năng lịch sử tạm (demo)')} style={[localStyles.walletBtn, { backgroundColor: '#f3f4f6' }]}>
                  <Text style={{ color: '#111827', fontWeight: '700' }}>Lịch sử</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={globalStyles.profileStats}>
              <View style={globalStyles.profileStat}>
                <Text style={globalStyles.profileStatNumber}>24</Text>
                <Text style={globalStyles.profileStatLabel}>Thành viên</Text>
              </View>
              <View style={[globalStyles.profileStat, globalStyles.profileStatBorder]}>
                <Text style={[globalStyles.profileStatNumber, { color: GOLD }]}>15</Text>
                <Text style={globalStyles.profileStatLabel}>Sự kiện</Text>
              </View>
              <View style={globalStyles.profileStat}>
                <Text style={[globalStyles.profileStatNumber, { color: PRIMARY }]}>48</Text>
                <Text style={globalStyles.profileStatLabel}>Kỷ niệm</Text>
              </View>
            </View>
          </View>

          <View style={[globalStyles.sectionHeader, { marginTop: 18 }]}>
            <View style={[globalStyles.sectionIndicator, { backgroundColor: PRIMARY }]} />
            <Text style={[globalStyles.sectionTitle, { color: PRIMARY }]}>Quản lý nhanh</Text>
          </View>

          <View style={globalStyles.quickActions}>
            {quickActions.map((action, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  globalStyles.quickActionButton,
                  {
                    backgroundColor: '#fff',
                    borderColor: 'rgba(127,19,19,0.06)',
                    shadowColor: 'transparent',
                    paddingVertical: 12,
                  },
                ]}
                onPress={action.onPress}
              >
                <View style={[styles.quickIconWrap, { backgroundColor: 'rgba(127,19,19,0.06)' }]}>
                  <Text style={[globalStyles.quickActionIcon, { color: PRIMARY, fontSize: 18 }]}>{action.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[globalStyles.quickActionTitle, { color: PRIMARY }]}>{action.label}</Text>
                  <Text style={[globalStyles.quickActionSubtitle, { color: '#6b7280' }]}>{action.count} mục</Text>
                </View>
                <View style={{ justifyContent: 'center' }}>
                  <Text style={{ color: '#9ca3af', fontSize: 12 }}>›</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[globalStyles.menuCard, { borderColor: 'rgba(127,19,19,0.06)' }]}>
            {[
              { label: 'Nạp tiền', action: () => setShowTopUpModal(true) },
              { label: 'Tạo lời khấn', action: () => setShowCreatePrayerModal(true) },
              { label: 'Lời khấn đã lưu', action: () => setShowSavedModal(true) },
              { label: 'Cửa hàng', action: () => setShowStoreModal(true) },
              { label: 'Thông báo', action: () => setNotify({ visible: true, message: 'Chưa có thông báo mới', type: 'success' }) },
            ].map((item, i) => (
              <TouchableOpacity key={i} style={[globalStyles.menuItem, { borderBottomColor: 'rgba(127,19,19,0.06)' }]} onPress={() => item.action && item.action()}>
                <View style={[globalStyles.menuIcon, { backgroundColor: 'rgba(127,19,19,0.03)' }]}>
                  <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M3 7h15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3V7z" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></Svg>
                </View>
                <Text style={[globalStyles.menuLabel, { color: PRIMARY }]}>{item.label}</Text>
                <View style={{ width: 20 }} />
              </TouchableOpacity>
            ))}

            {/* Logout item - separated visually */}
            <View style={{ height: 8 }} />
            <TouchableOpacity onPress={handleLogout} style={[globalStyles.menuItem, { borderBottomColor: 'transparent' }]}>
              <View style={[globalStyles.menuIcon, { backgroundColor: 'rgba(127,19,19,0.03)' }]}>
                <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M16 17l5-5-5-5" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /><Path d="M21 12H9" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /><Path d="M9 19H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              </View>
              <Text style={[globalStyles.menuLabel, { color: '#b91c1c', fontWeight: '800' }]}>Đăng xuất</Text>
              <View style={{ width: 20 }} />
            </TouchableOpacity>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>

      {/* TopUp Modal */}
      <Modal visible={showTopUpModal} animationType="slide" onRequestClose={() => setShowTopUpModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Nạp tiền</Text>
            <TouchableOpacity onPress={() => setShowTopUpModal(false)}><CloseIcon /></TouchableOpacity>
          </View>
          <TopUpScreen userId={user?.id || null} onTxUpdate={(tx: any) => handleTxUpdate(tx)} backendBase={BACKEND_BASE} />
        </SafeAreaView>
      </Modal>

      {/* Create Prayer Modal (NEW) */}
      <Modal visible={showCreatePrayerModal} animationType="slide" onRequestClose={() => setShowCreatePrayerModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Tạo lời khấn mới</Text>
            <TouchableOpacity onPress={() => setShowCreatePrayerModal(false)}><CloseIcon /></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <Text style={{ marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Tiêu đề</Text>
            <TextInput placeholder="Ví dụ: Lời khấn cúng giỗ" value={newPrayerTitle} onChangeText={setNewPrayerTitle} style={styles.input} placeholderTextColor="#9CA3AF" />

            <Text style={{ marginTop: 12, marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Nội dung</Text>
            <TextInput
              placeholder="Nhập nội dung lời khấn..."
              value={newPrayerContent}
              onChangeText={setNewPrayerContent}
              style={[styles.input, { height: 140, textAlignVertical: 'top' }]}
              placeholderTextColor="#9CA3AF"
              multiline
            />

            <View style={{ flexDirection: 'row', marginTop: 18, justifyContent: 'space-between' }}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: PRIMARY }]} onPress={handleSavePrayer}>
                <Text style={[styles.actionBtnText, { color: '#fff' }]}>Lưu</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F3F4F6' }]} onPress={() => { setShowCreatePrayerModal(false); }}>
                <Text style={[styles.actionBtnText, { color: '#111827' }]}>Hủy</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Saved prayers modal */}
      <Modal visible={showSavedModal} animationType="slide" onRequestClose={() => setShowSavedModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Lời khấn đã lưu</Text>
            <TouchableOpacity onPress={() => setShowSavedModal(false)}><CloseIcon /></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            {savedPrayers.length === 0 ? (
              <View style={{ padding: 16, backgroundColor: '#fff', borderRadius: 12 }}>
                <Text style={{ color: PRIMARY }}>Bạn chưa lưu lời khấn nào.</Text>
                <TouchableOpacity style={[styles.addEventBtnModal, { marginTop: 12, backgroundColor: PRIMARY }]} onPress={() => { setShowSavedModal(false); setShowCreatePrayerModal(true); }}>
                  <Text style={[styles.addEventBtnText]}>Tạo lời khấn mới</Text>
                </TouchableOpacity>
              </View>
            ) : (
              savedPrayers.map((p, i) => (
                <View key={`${p.title}-${i}`} style={[localStyles.savedPrayerCard, { borderColor: 'rgba(127,19,19,0.12)' }]}>
                  <TouchableOpacity style={{ flex: 1 }} onPress={() => openPrayer(p)}>
                    <Text style={{ fontWeight: '700', color: PRIMARY }}>{p.title}</Text>
                    <Text numberOfLines={1} style={{ color: '#6b7280', marginTop: 4 }}>{p.content}</Text>
                  </TouchableOpacity>
                  <View style={{ justifyContent: 'center' }}>
                    <TouchableOpacity onPress={() => removePrayer(i)} style={{ padding: 6 }}>
                      <Text style={{ color: PRIMARY, fontWeight: '700' }}>Xoá</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* View prayer modal */}
      <Modal visible={!!viewPrayer} animationType="slide" onRequestClose={() => setViewPrayer(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>{viewPrayer?.title}</Text>
            <TouchableOpacity onPress={() => setViewPrayer(null)}><CloseIcon /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <Text style={{ color: '#374151', lineHeight: 22 }}>{viewPrayer?.content}</Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Store modal (NEW) - opens provided StoreSelectionScreen inside a modal */}
      <Modal visible={showStoreModal} animationType="slide" onRequestClose={() => setShowStoreModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Cửa hàng</Text>
            <TouchableOpacity onPress={() => setShowStoreModal(false)}><CloseIcon /></TouchableOpacity>
          </View>

          <StoreSelectionScreen navigation={{ navigate: (_: string, __?: any) => {}, goBack: () => setShowStoreModal(false) } as any} />
        </SafeAreaView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  avatarInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: { fontSize: 22, fontWeight: '800', color: '#fff' },
  balanceNumber: { fontSize: 28, fontWeight: '800', color: PRIMARY, marginTop: 6 },
  walletBtnInner: { flexDirection: 'row', alignItems: 'center' },
  walletBtnText: { color: '#fff', fontWeight: '700' },

  walletBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 8,
  },

  savedPrayerCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },

  topUpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(127,19,19,0.06)',
    backgroundColor: 'rgba(127,19,19,0.03)',
    alignItems: 'center',
  },
  topUpTitle: { fontSize: 18, fontWeight: '700', color: PRIMARY },

  notify: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    zIndex: 50,
    elevation: 50,
  },
  notifyText: { color: '#fff', fontWeight: '700', textAlign: 'center' },

  addEventBtnModal: {
    marginTop: 8,
    backgroundColor: '#0EA5A4',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  addEventBtnText: { color: '#fff', fontWeight: '700' },

  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    color: '#0f172a',
  },

  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
    flex: 1,
    marginHorizontal: 6,
    alignItems: 'center',
  },

  quickIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
});

const localStyles = {
  savedPrayerCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  walletBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 8,
  },
};

export default CaNhanScreen;