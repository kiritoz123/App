// TopUpScreen.tsx (updated)
// - sends Authorization header when available
// - on confirmed tx: attempts POST /api/wallet/complete then GET /api/auth/me to refresh and persist user
import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import SvgQRCode from 'react-native-qrcode-svg';

type Tx = {
  id: string;
  amountVND: number;
  coins: number;
  createdAt: number;
  status: 'pending' | 'confirmed' | 'failed';
  note?: string;
};

const TX_KEY = '@wallet_txs';
const USER_KEY = 'user';
const RATE_DEFAULT = 1000;

const DEFAULT_BACKEND_LOCAL = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

interface Props {
  userId?: string | null;
  onTxUpdate?: (tx: Tx) => void;
  backendBase?: string;
}

const TopUpScreen: React.FC<Props> = ({ userId = null, onTxUpdate, backendBase }) => {
  const BACKEND_BASE = backendBase || DEFAULT_BACKEND_LOCAL;
  const [balanceCoins, setBalanceCoins] = useState<number>(0);
  const [rate] = useState<number>(RATE_DEFAULT);
  const [amountVND, setAmountVND] = useState<string>('50000');
  const [loading, setLoading] = useState<boolean>(true);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [qrPayload, setQrPayload] = useState<string | null>(null);
  const [qrExpireSeconds, setQrExpireSeconds] = useState<number>(120);
  const [countdown, setCountdown] = useState<number>(0);

  const pollRef = useRef<any>(null);
  const countdownRef = useRef<any>(null);
  const txsRef = useRef<Tx[]>([]);
  const balanceRef = useRef<number>(0);

  useEffect(() => {
    (async () => {
      await loadWallet();
      setLoading(false);
    })();

    const handleOpenURL = (event: { url: string }) => {
      try {
        const url = event.url;
        const parsed = new URL(url);
        const oid = parsed.searchParams.get('orderId') || parsed.pathname.split('/').pop() || null;
        if (oid) {
          setPendingOrderId(oid);
          startPolling(oid);
        }
      } catch (e) {
        console.warn('handleOpenURL parse error', e);
      }
    };

    Linking.getInitialURL().then((initialUrl) => {
      if (initialUrl) handleOpenURL({ url: initialUrl });
    }).catch((e) => console.warn('getInitialURL error', e));

    const listener = Linking.addEventListener ? Linking.addEventListener('url', handleOpenURL) : Linking.addListener('url', handleOpenURL);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
      if (listener && (listener as any).remove) {
        (listener as any).remove();
      } else if (Linking.removeEventListener) {
        Linking.removeEventListener('url', handleOpenURL);
      }
    };
  }, []);

  const loadWallet = async () => {
    try {
      // try to load saved user first
      const userRaw = await AsyncStorage.getItem(USER_KEY);
      const user = userRaw ? JSON.parse(userRaw) : null;
      if (user && typeof user.walletBalance !== 'undefined') {
        setBalanceCoins(Number(user.walletBalance || 0));
        balanceRef.current = Number(user.walletBalance || 0);
      } else {
        const b = await AsyncStorage.getItem('@wallet_balance');
        const parsedBalance = b ? Number(b) : 0;
        setBalanceCoins(parsedBalance);
        balanceRef.current = parsedBalance;
      }

      const t = await AsyncStorage.getItem(TX_KEY);
      const parsedTxs = t ? JSON.parse(t) : [];
      setTxs(parsedTxs);
      txsRef.current = parsedTxs || [];
    } catch (e) {
      console.warn('loadWallet error', e);
    }
  };

  const saveTxs = async (newTxs: Tx[]) => {
    try {
      await AsyncStorage.setItem(TX_KEY, JSON.stringify(newTxs));
      setTxs(newTxs);
      txsRef.current = newTxs;
    } catch (e) { console.warn(e); }
  };

  const saveUserLocal = async (u: any) => {
    try {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
      if (typeof u.walletBalance !== 'undefined') {
        setBalanceCoins(Number(u.walletBalance));
        balanceRef.current = Number(u.walletBalance);
      }
    } catch (e) { console.warn(e); }
  };

  const vndToCoins = (vnd: number) => Math.floor(vnd / rate);

  // helper to get auth headers
  const getAuthHeaders = async () => {
    try {
      const token = await AsyncStorage.getItem('user_token');
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  };

  const processTxResponse = async (txResp: any) => {
    if (!txResp) return;
    const updatedTx: Tx = {
      id: txResp.id || txResp.orderId || txResp.paymentLinkId || String(Date.now()),
      amountVND: (txResp.amountVND || txResp.amount || txResp.amount_vnd || 0),
      coins: (typeof txResp.coins === 'number' ? txResp.coins : vndToCoins(txResp.amountVND || txResp.amount || 0)),
      createdAt: txResp.createdAt || Date.now(),
      status: txResp.status || 'pending',
      note: txResp.note,
    };

    const newTxs = [updatedTx, ...txsRef.current.filter(t => t.id !== updatedTx.id)];
    await saveTxs(newTxs);

    if (updatedTx.status === 'confirmed') {
      // inform backend to finalize/credit if API exists, then refresh user from backend
      try {
        const headers = await getAuthHeaders();
        // optional: call POST /api/wallet/complete to ensure backend credited (backend should already do this upon payment)
        try {
          await axios.post(`${BACKEND_BASE}/api/wallet/complete`, { orderId: updatedTx.id }, { headers, timeout: 5000 });
        } catch (err) {
          // ignore if 404 or not implemented
          // console.warn('complete endpoint failed', err.response?.data || err.message || err);
        }

        // fetch updated user from backend
        try {
          const headers2 = await getAuthHeaders();
          const resp = await axios.get(`${BACKEND_BASE}/api/auth/me`, { headers: headers2, timeout: 8000 });
          if (resp?.data) {
            await saveUserLocal(resp.data);
          } else {
            // fallback: credit locally
            const currentBal = balanceRef.current || 0;
            const newBalance = currentBal + (updatedTx.coins || vndToCoins(updatedTx.amountVND || 0));
            await saveUserLocal({ ...(await AsyncStorage.getItem(USER_KEY) ? JSON.parse(await AsyncStorage.getItem(USER_KEY)!) : {}), walletBalance: newBalance });
          }
        } catch (err) {
          // fallback local credit
          const raw = await AsyncStorage.getItem(USER_KEY);
          const u = raw ? JSON.parse(raw) : {};
          const add = updatedTx.coins || vndToCoins(updatedTx.amountVND || 0);
          u.walletBalance = (u.walletBalance ? Number(u.walletBalance) : 0) + add;
          await saveUserLocal(u);
        }
      } catch (err) {
        console.warn('processTxResponse error', err);
      }

      // cleanup polling, modal
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      setPendingOrderId(null);
      setQrModalVisible(false);
      Alert.alert('Thành công', `Giao dịch đã xác nhận. Bạn nhận được ${updatedTx.coins} coin(s).`);
      onTxUpdate && onTxUpdate(updatedTx);
    } else if (updatedTx.status === 'failed') {
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      setPendingOrderId(null);
      setQrModalVisible(false);
      Alert.alert('Thanh toán thất bại', 'Giao dịch không thành công.');
      onTxUpdate && onTxUpdate(updatedTx);
    }
  };

  const startPolling = (orderId: string) => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }

    (async () => {
      try {
        const headers = await getAuthHeaders();
        const r = await axios.get(`${BACKEND_BASE}/api/wallet/tx/${orderId}`, { headers, timeout: 5000 });
        const tx = r.data;
        if (tx) await processTxResponse(tx);
      } catch (err) {
        console.warn('poll immediate error', (err as any).response?.data || (err as Error).message || err);
      }
    })();

    pollRef.current = setInterval(async () => {
      try {
        const headers = await getAuthHeaders();
        const r = await axios.get(`${BACKEND_BASE}/api/wallet/tx/${orderId}`, { headers, timeout: 5000 });
        const tx = r.data;
        if (tx) await processTxResponse(tx);
      } catch (err) {
        console.warn('poll error', (err as any).response?.data || (err as Error).message || err);
      }
    }, 3000);
  };

  const startCountdown = (seconds: number) => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    setCountdown(seconds);
    countdownRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          if (countdownRef.current) { clearInterval(countdownRef.current); countdownRef.current = null; }
          setQrModalVisible(false);
          setPendingOrderId(null);
          if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
          Alert.alert('Hết hạn', 'Mã QR đã hết hạn. Vui lòng tạo lại giao dịch.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleCreatePayment = async () => {
    const vnd = Number(amountVND.toString().replace(/[^0-9]/g, '')) || 0;
    if (vnd < 1000) {
      Alert.alert('Lỗi', 'Số tiền tối thiểu là 1.000 VND');
      return;
    }

    if (!userId) {
      Alert.alert('Lỗi', 'Không có userId. Vui lòng đăng nhập lại.');
      return;
    }

    try {
      setLoading(true);
      const headers = await getAuthHeaders();
      const r = await axios.post(`${BACKEND_BASE}/api/wallet/create-payment`, { userId, amountVND: vnd }, { headers, timeout: 10000 });
      const data = r.data;

      let orderId: string | null = null;
      let payUrl: string | null = null;
      let qrCode: string | null = null;
      let expireSeconds: number | null = null;
      let amountFromResp: number | null = null;

      // normalize response (support multiple backends)
      orderId = data?.orderId || data?.data?.orderId || data?.data?.paymentLinkId || `local-${Date.now()}`;
      payUrl = data?.payUrl || data?.data?.checkoutUrl || null;
      qrCode = data?.qrPayload || data?.data?.qrCode || payUrl || null;
      expireSeconds = data?.expireSeconds || data?.data?.expireSeconds || 120;
      amountFromResp = data?.amountVND || data?.data?.amount || vnd;

      const tx: Tx = {
        id: orderId!,
        amountVND: amountFromResp,
        coins: vndToCoins(amountFromResp),
        createdAt: Date.now(),
        status: 'pending',
      };
      await saveTxs([tx, ...txsRef.current]);
      setPendingOrderId(orderId);

      setQrPayload(qrCode);
      setQrExpireSeconds(expireSeconds ?? 120);
      setQrModalVisible(true);
      startCountdown(expireSeconds ?? 120);
      startPolling(orderId!);
    } catch (err) {
      console.error('create-payment error:', (err as any).response?.data || (err as Error).message || err);
      const serverData = (err as any).response?.data;
      const message = serverData?.error || serverData?.message || (err as any).message || 'Lỗi tạo đơn thanh toán';
      Alert.alert('Lỗi tạo đơn thanh toán', String(message));
    } finally {
      setLoading(false);
    }
  };

  const handleCancelPending = async (orderId: string) => {
    const newTxs = txsRef.current.map(t => t.id === orderId ? { ...t, status: 'failed', note: 'cancelled by user' } : t);
    await saveTxs(newTxs);
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    if (countdownRef.current) { clearInterval(countdownRef.current); countdownRef.current = null; }
    setPendingOrderId(null);
    setQrModalVisible(false);
    Alert.alert('Đã hủy', 'Giao dịch đã được hủy (local).');
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.containerCentered}>
        <ActivityIndicator size="large" color="#7F1313" />
      </SafeAreaView>
    );
  }

  const isProbablyUrl = (s?: string | null) => {
    if (!s) return false;
    return /^https?:\/\//i.test(s) || /^www\./i.test(s) || /^[a-zA-Z0-9+.-]+:\/\//.test(s);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Nạp tiền</Text>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Số dư trong app</Text>
          <Text style={styles.balanceCoins}>{balanceCoins.toLocaleString()} coin</Text>
          <Text style={styles.balanceSub}>{(balanceCoins * rate).toLocaleString()} VND (quy đổi)</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Nạp VNĐ (QR)</Text>
          <Text style={styles.helperText}>Nhập số tiền VNĐ bạn muốn nạp. Tỷ lệ: 1 coin = {rate.toLocaleString()} VND</Text>

          <View style={styles.row}>
            <TextInput
              keyboardType="number-pad"
              style={styles.input}
              value={amountVND}
              onChangeText={setAmountVND}
              placeholder="Số tiền (VND)"
            />
            <TouchableOpacity style={styles.btnPrimary} onPress={handleCreatePayment}>
              <Text style={styles.btnPrimaryText}>Tạo QR</Text>
            </TouchableOpacity>
          </View>

          {pendingOrderId && (
            <View style={{ marginTop: 12 }}>
              <Text style={{ color: '#6b7280' }}>Giao dịch đang chờ xác nhận: {pendingOrderId}</Text>
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                <TouchableOpacity style={[styles.btnPrimary, { flex: 1, marginRight: 8 }]} onPress={() => { /* Manual re-check triggers polling */ startPolling(pendingOrderId); }}>
                  <Text style={styles.btnPrimaryText}>Kiểm tra</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnSecondary} onPress={() => handleCancelPending(pendingOrderId)}>
                  <Text style={styles.btnSecondaryText}>Hủy</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Lịch sử giao dịch (local)</Text>
          {txs.length === 0 ? (
            <Text style={styles.helperText}>Chưa có giao dịch</Text>
          ) : (
            txs.map((t) => (
              <View key={t.id} style={styles.txRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txTitle}>{t.coins} coin(s) • {t.amountVND.toLocaleString()} VND</Text>
                  <Text style={styles.txMeta}>{new Date(t.createdAt).toLocaleString()} • {t.status}</Text>
                </View>
                <View style={{ justifyContent: 'center', alignItems: 'flex-end' }}>
                  {t.status === 'pending' && (
                    <TouchableOpacity style={styles.txAction} onPress={() => { setPendingOrderId(t.id); startPolling(t.id); }}>
                      <Text style={styles.txActionText}>Theo dõi</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))
          )}
        </View>

        <View style={{ height: 40 }} />

        <Modal visible={qrModalVisible} animationType="slide" transparent onRequestClose={() => { setQrModalVisible(false); }}>
          <SafeAreaView style={styles.qrModalSafe}>
            <View style={styles.qrModalContainer}>
              <Text style={styles.qrModalTitle}>Quét mã QR để thanh toán</Text>
              {qrPayload ? (
                <>
                  <View style={styles.qrBox}>
                    <SvgQRCode value={qrPayload} size={220} />
                  </View>
                  <Text style={styles.qrDesc}>Giao dịch: {pendingOrderId}</Text>
                  <Text style={styles.qrDesc}>Thời gian còn lại: {Math.max(0, countdown)}s</Text>

                  {isProbablyUrl(qrPayload) && (
                    <View style={{ marginTop: 8, width: '100%' }}>
                      <Text style={{ fontSize: 13, color: '#374151', marginBottom: 6 }}>Liên kết thanh toán (có thể quét hoặc sao chép):</Text>
                      <Text selectable style={{ color: '#2563eb' }}>{qrPayload}</Text>
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', marginTop: 12 }}>
                    <TouchableOpacity style={[styles.btnSecondary, { flex: 1 }]} onPress={() => { setQrModalVisible(false); }}>
                      <Text style={styles.btnSecondaryText}>Đóng</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <ActivityIndicator />
              )}
            </View>
          </SafeAreaView>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 16, paddingBottom: 48 },
  containerCentered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 12 },
  balanceCard: { backgroundColor: '#f3f4f6', borderRadius: 12, padding: 16, marginBottom: 12, alignItems: 'center' },
  balanceLabel: { color: '#6b7280', fontSize: 13 },
  balanceCoins: { fontSize: 28, fontWeight: '800', color: '#7F1313', marginTop: 6 },
  balanceSub: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  helperText: { fontSize: 13, color: '#6b7280', marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  input: { flex: 1, borderWidth: 1, borderColor: '#e5e7eb', padding: 12, borderRadius: 10, fontSize: 16, marginRight: 8 },
  btnPrimary: { backgroundColor: '#7F1313', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  btnPrimaryText: { color: '#fff', fontWeight: '700' },
  btnSecondary: { borderWidth: 1, borderColor: '#e5e7eb', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  btnSecondaryText: { color: '#111827', fontWeight: '600' },
  txRow: { flexDirection: 'row', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  txTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  txMeta: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  txAction: { backgroundColor: '#f3f4f6', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  txActionText: { color: '#7F1313', fontWeight: '700' },

  qrModalSafe: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  qrModalContainer: { width: '92%', backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center' },
  qrModalTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  qrBox: { backgroundColor: '#fff', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#f3f4f6' },
  qrDesc: { fontSize: 13, color: '#6b7280', marginTop: 8 },

  notify: { position: 'absolute', top: 12, left: 16, right: 16, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, zIndex: 50, elevation: 50 },
  notifyText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
});

export default TopUpScreen;