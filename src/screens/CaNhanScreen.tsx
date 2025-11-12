// account-screen.js (updated)
// - load user from backend GET /api/auth/me when token present
// - opens TopUpScreen and passes backendBase
import React, { useEffect, useState, useRef } from 'react';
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
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { globalStyles } from '../styles/globalStyles';
import Header from '../components/Header';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TopUpScreen from './TopUpScreen';
import axios from 'axios';

const BEIGE = '#F5E6D0';
const PRIMARY = '#7F1313';
const GOLD = '#FBB03B';
const USER_KEY = 'user'; // local cached user
const SAVED_PRAYERS_KEY = '@saved_prayers';
const RATE_VND_PER_COIN = 1000;

const DEFAULT_BACKEND_LOCAL = 'http://54.91.74.62:4000';
const BACKEND_BASE = global?.BACKEND_BASE || DEFAULT_BACKEND_LOCAL;

const CloseIcon = ({ size = 18, color = PRIMARY }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M18 6L6 18M6 6l12 12" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const WalletIcon = ({ size = 16, color = '#fff' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 7h15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3V7z" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M21 9v2" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M7 12h.01" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const NotificationBanner = ({ visible, message, onHide, type = 'success' }) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let t;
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

const CaNhanScreen = () => {
  const [user, setUser] = useState(null);
  const [balanceCoins, setBalanceCoins] = useState(0);
  const [savedPrayers, setSavedPrayers] = useState([]);
  const [viewPrayer, setViewPrayer] = useState(null);
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [showSavedModal, setShowSavedModal] = useState(false);

  const [notify, setNotify] = useState({ visible: false, message: '', type: 'success' });

  useEffect(() => {
    loadUserAndPrayers();
    const sub = DeviceEventEmitter.addListener('userUpdated', async () => {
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
          const u = res.data;
          if (u) {
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
            setUser(u);
            setBalanceCoins(Number(u.walletBalance || 0));
            return;
          }
        } catch (err) {
          console.warn('fetch /api/auth/me failed', (err && err.response && err.response.data) || err.message || err);
        }
      }

      const raw = await AsyncStorage.getItem(USER_KEY);
      const uLocal = raw ? JSON.parse(raw) : null;
      setUser(uLocal);
      setBalanceCoins(Number(uLocal?.walletBalance || 0));
    } catch (e) {
      console.warn('loadUserAndPrayers', e);
    }
  };

  const handleTxUpdate = async (tx) => {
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
            const fresh = res.data;
            if (fresh) {
              await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
              setUser(fresh);
              setBalanceCoins(Number(fresh.walletBalance || 0));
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

  const profileName = user?.name || (user?.email ? user.email.split('@')[0] : 'Khách');
  const initials = profileName.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();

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
            {/* quick actions kept as before */}
          </View>

          <View style={[globalStyles.menuCard, { borderColor: 'rgba(127,19,19,0.06)' }]}>
            {[
              { label: 'Nạp tiền', action: () => setShowTopUpModal(true) },
              { label: 'Lời khấn đã lưu', action: () => setShowSavedModal(true) },
              { label: 'Thông báo', action: () => setNotify({ visible: true, message: 'Chưa có thông báo mới', type: 'success' }) },
            ].map((item, i) => (
              <TouchableOpacity key={i} style={[globalStyles.menuItem, { borderBottomColor: 'rgba(127,19,19,0.06)' }]} onPress={() => item.action && item.action()}>
                <View style={[globalStyles.menuIcon, { backgroundColor: 'rgba(127,19,19,0.06)' }]}>
                  <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M3 7h15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3V7z" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></Svg>
                </View>
                <Text style={[globalStyles.menuLabel, { color: PRIMARY }]}>{item.label}</Text>
                <View style={{ width: 20 }} />
              </TouchableOpacity>
            ))}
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
          <TopUpScreen userId={user?.id || null} onTxUpdate={(tx) => handleTxUpdate(tx)} backendBase={BACKEND_BASE} />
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