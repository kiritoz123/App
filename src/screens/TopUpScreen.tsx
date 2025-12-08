// TopUpScreen.tsx (updated)
// - sends Authorization header when available
// - on confirmed tx: attempts POST /api/wallet/complete then GET /api/auth/me to refresh and persist user

// Polyfill for TextEncoder (required by react-native-qrcode-svg)
import 'text-encoding';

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

type ApiTransaction = {
  id: number;
  amount: number;
  currency: string;
  method: string;
  status: string;
  orderCode: string;
  description: string;
  type: string;
  createdAt: string;
  updatedAt: string;
};

const TX_KEY = '@wallet_txs';
const USER_KEY = 'user';
const RATE_DEFAULT = 1000;

const DEFAULT_BACKEND_LOCAL = 'https://wibu.tokyo/kinhle';

// Helper to generate unique order code
const generateOrderCode = () => {
  return Date.now();
};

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
  const [apiTransactions, setApiTransactions] = useState<ApiTransaction[]>([]);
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
      // Try to fetch fresh data from backend first
      try {
        const headers = await getAuthHeaders();
        if (headers.Authorization) {
          const response = await axios.get(`${BACKEND_BASE}/api/auth/me`, { 
            headers, 
            timeout: 8000 
          });
          
          if (response.data?.success && response.data?.data) {
            const userData = response.data.data;
            console.log('User data from API:', userData);
            
            // Save user data to storage
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(userData));
            
            // Set balance from API (balance field is in VND, convert to coins)
            const balanceVND = userData.balance || 0;
            const balanceCoins = vndToCoins(balanceVND);
            
            setBalanceCoins(balanceCoins);
            balanceRef.current = balanceCoins;
            
            console.log('Balance updated from API:', { balanceVND, balanceCoins });
            
            // Load API transactions
            await loadApiTransactions();
          } else {
            // Fallback to local storage
            await loadWalletFromStorage();
          }
        } else {
          // No token, load from storage
          await loadWalletFromStorage();
        }
      } catch (apiError) {
        console.warn('Failed to fetch user from API, loading from storage:', apiError);
        await loadWalletFromStorage();
      }

      // Load transaction history (local)
      const t = await AsyncStorage.getItem(TX_KEY);
      const parsedTxs = t ? JSON.parse(t) : [];
      setTxs(parsedTxs);
      txsRef.current = parsedTxs || [];
    } catch (e) {
      console.warn('loadWallet error', e);
    }
  };

  const loadApiTransactions = async () => {
    try {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) {
        console.log('No token, skipping API transactions load');
        return;
      }

      console.log('🔍 Loading API transactions...');
      console.log('Request URL:', `${BACKEND_BASE}/api/user/transactions?limit=10&offset=0`);
      console.log('Request Headers:', headers);

      const response = await axios.get(`${BACKEND_BASE}/api/user/transactions`, {
        params: { limit: 10, offset: 0 },
        headers,
        timeout: 8000,
      });
      
      console.log('✅ API Transactions Response:', JSON.stringify(response.data, null, 2));
      
      if (response.data?.success && Array.isArray(response.data?.data?.transactions)) {
        console.log('✅ Setting apiTransactions:', response.data.data.transactions.length, 'transactions');
        setApiTransactions(response.data.data.transactions);
      } else if (response.data?.success && Array.isArray(response.data?.data)) {
        console.log('✅ Setting apiTransactions (data array):', response.data.data.length, 'transactions');
        setApiTransactions(response.data.data);
      } else if (Array.isArray(response.data)) {
        console.log('✅ Setting apiTransactions (direct array):', response.data.length, 'transactions');
        setApiTransactions(response.data);
      } else {
        console.log('⚠️ Unexpected response format:', response.data);
      }
    } catch (e) {
      console.error('❌ Failed to load API transactions:', e);
      if (axios.isAxiosError(e)) {
        console.error('Response status:', e.response?.status);
        console.error('Response data:', e.response?.data);
      }
    }
  };

  const loadWalletFromStorage = async () => {
    try {
      const userRaw = await AsyncStorage.getItem(USER_KEY);
      const user = userRaw ? JSON.parse(userRaw) : null;
      
      if (user) {
        // Check for balance field (in VND from API)
        if (typeof user.balance !== 'undefined') {
          const balanceCoins = vndToCoins(user.balance);
          setBalanceCoins(balanceCoins);
          balanceRef.current = balanceCoins;
        } else if (typeof user.walletBalance !== 'undefined') {
          // Fallback to old walletBalance field
          setBalanceCoins(Number(user.walletBalance || 0));
          balanceRef.current = Number(user.walletBalance || 0);
        } else {
          const b = await AsyncStorage.getItem('@wallet_balance');
          const parsedBalance = b ? Number(b) : 0;
          setBalanceCoins(parsedBalance);
          balanceRef.current = parsedBalance;
        }
      }
    } catch (e) {
      console.warn('loadWalletFromStorage error', e);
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
      
      // Update balance display based on API response
      if (typeof u.balance !== 'undefined') {
        // Balance from API is in VND, convert to coins
        const balanceCoins = vndToCoins(u.balance);
        setBalanceCoins(balanceCoins);
        balanceRef.current = balanceCoins;
      } else if (typeof u.walletBalance !== 'undefined') {
        // Fallback to old field
        setBalanceCoins(Number(u.walletBalance));
        balanceRef.current = Number(u.walletBalance);
      }
    } catch (e) { 
      console.warn('saveUserLocal error:', e); 
    }
  };

  const vndToCoins = (vnd: number) => Math.floor(vnd / rate);

  // helper to get auth headers
  const getAuthHeaders = async () => {
    try {
      const token = await AsyncStorage.getItem('user_token');
      console.log('Token retrieved:', token ? 'Token exists' : 'No token found');
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch (err) {
      console.warn('getAuthHeaders error:', err);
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

  const startPolling = (orderCodeStr: string) => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }

    // Check immediately first
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const r = await axios.get(`${BACKEND_BASE}/api/payment/status/${orderCodeStr}`, { headers, timeout: 5000 });
        console.log('Payment status check (immediate):', r.data);
        
        if (r.data?.success && r.data?.data) {
          await handlePaymentStatus(r.data.data, orderCodeStr);
        }
      } catch (err) {
        console.warn('poll immediate error', (err as any).response?.data || (err as Error).message || err);
      }
    })();

    // Poll every 3 seconds
    pollRef.current = setInterval(async () => {
      try {
        const headers = await getAuthHeaders();
        const r = await axios.get(`${BACKEND_BASE}/api/payment/status/${orderCodeStr}`, { headers, timeout: 5000 });
        console.log('Payment status check (polling):', r.data);
        
        if (r.data?.success && r.data?.data) {
          await handlePaymentStatus(r.data.data, orderCodeStr);
        }
      } catch (err) {
        console.warn('poll error', (err as any).response?.data || (err as Error).message || err);
      }
    }, 3000);

    // Timeout after 5 minutes
    setTimeout(() => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
        
        // Check if still pending
        const currentTx = txsRef.current.find(t => t.id === orderCodeStr);
        if (currentTx && currentTx.status === 'pending') {
          setQrModalVisible(false);
          setPendingOrderId(null);
          Alert.alert('Hết thời gian', 'Hết thời gian thanh toán. Vui lòng thử lại.');
        }
      }
    }, 5 * 60 * 1000);
  };

  const handlePaymentStatus = async (paymentData: any, orderCode: string) => {
    console.log('[handlePaymentStatus] Called with:', { paymentData, orderCode });
    
    const status = paymentData.status;
    
    if (status === 'completed' || status === 'PAID' || status === 'SUCCESS') {
      // Stop polling
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
        countdownRef.current = null;
      }

      const amount = paymentData.amount || paymentData.amountVND || 0;
      const coins = vndToCoins(amount);

      // Update transaction status
      const updatedTx: Tx = {
        id: orderCode,
        amountVND: amount,
        coins: coins,
        createdAt: Date.now(),
        status: 'confirmed',
      };

      const newTxs = [updatedTx, ...txsRef.current.filter(t => t.id !== orderCode)];
      await saveTxs(newTxs);

      // Update user balance from backend
      try {
        const headers = await getAuthHeaders();
        const resp = await axios.get(`${BACKEND_BASE}/api/auth/me`, { headers, timeout: 8000 });
        
        if (resp?.data?.success && resp?.data?.data) {
          console.log('Updated user data after payment:', resp.data.data);
          await saveUserLocal(resp.data.data);
        } else {
          // Fallback: add coins locally
          console.warn('API response invalid, updating balance locally');
          const raw = await AsyncStorage.getItem(USER_KEY);
          const u = raw ? JSON.parse(raw) : {};
          
          // Update balance field (in VND)
          const currentBalanceVND = u.balance || 0;
          u.balance = currentBalanceVND + amount;
          
          await saveUserLocal(u);
        }
      } catch (err) {
        console.warn('Failed to fetch user from backend, updating locally', err);
        // Fallback: add coins locally
        const raw = await AsyncStorage.getItem(USER_KEY);
        const u = raw ? JSON.parse(raw) : {};
        
        // Update balance field (in VND)
        const currentBalanceVND = u.balance || 0;
        u.balance = currentBalanceVND + amount;
        
        await saveUserLocal(u);
      }

      // Close modal and show success
      setPendingOrderId(null);
      setQrModalVisible(false);
      Alert.alert(
        '✅ Thanh toán thành công!', 
        `Bạn đã nhận được ${coins.toLocaleString()} coin(s) từ ${amount.toLocaleString()} VNĐ`
      );
      
      if (onTxUpdate) onTxUpdate(updatedTx);
      
    } else if (status === 'failed' || status === 'FAILED' || status === 'cancelled' || status === 'CANCELLED') {
      // Stop polling
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
        countdownRef.current = null;
      }

      // Update transaction as failed
      const failedTx: Tx = {
        id: orderCode,
        amountVND: paymentData.amount || 0,
        coins: 0,
        createdAt: Date.now(),
        status: 'failed',
        note: 'Payment failed or cancelled',
      };

      const newTxs = [failedTx, ...txsRef.current.filter(t => t.id !== orderCode)];
      await saveTxs(newTxs);

      setPendingOrderId(null);
      setQrModalVisible(false);
      Alert.alert('❌ Thanh toán thất bại', 'Giao dịch không thành công hoặc đã bị hủy.');
      
      if (onTxUpdate) onTxUpdate(failedTx);
    }
    // If status is still 'pending' or 'PENDING', continue polling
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

    try {
      setLoading(true);
      
      // Get user info and token
      const headers = await getAuthHeaders();
      console.log('Headers for payment creation:', headers.Authorization ? 'Has token' : 'No token');
      
      const userRaw = await AsyncStorage.getItem(USER_KEY);
      const user = userRaw ? JSON.parse(userRaw) : null;
      const buyerName = user?.name || user?.fullName || user?.username || 'Khách hàng';

      // Check if user is logged in
      if (!headers.Authorization) {
        Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để tạo giao dịch nạp tiền.');
        setLoading(false);
        return;
      }

      // Generate unique order code
      const orderCode = generateOrderCode();

      // Calculate coins for description
      const coins = vndToCoins(vnd);

      // Call new API endpoint: POST /api/payment/create
      const payload = {
        orderCode: orderCode,
        amount: vnd,
        description: `${buyerName} nạp ${coins} coin`,
        buyerName: buyerName,
      };

      console.log('Creating payment with payload:', payload);
      
      const r = await axios.post(
        `${BACKEND_BASE}/api/payment/create`, 
        payload,
        { headers, timeout: 10000 }
      );

      console.log('Payment API response:', r.data);

      const responseData = r.data;

      // Check response code
      if (responseData.code !== '00') {
        throw new Error(responseData.desc || 'Tạo thanh toán thất bại');
      }

      const data = responseData.data;

      // Extract payment info from response
      const payUrl = data.checkoutUrl || null;
      const qrCode = data.qrCode || null;
      const amount = data.amount || vnd;
      const expiredAt = data.expiredAt || null;
      
      // Calculate expire seconds (expiredAt is unix timestamp)
      let expireSeconds = 600; // default 10 minutes
      if (expiredAt) {
        const now = Math.floor(Date.now() / 1000);
        expireSeconds = Math.max(0, expiredAt - now);
      }

      // Create transaction record using the original orderCode (not paymentLinkId)
      const tx: Tx = {
        id: String(orderCode),
        amountVND: amount,
        coins: vndToCoins(amount),
        createdAt: Date.now(),
        status: 'pending',
      };
      
      await saveTxs([tx, ...txsRef.current]);
      setPendingOrderId(String(orderCode));

      // Show QR modal with payment info
      setQrPayload(qrCode || payUrl || null);
      setQrExpireSeconds(expireSeconds);
      setQrModalVisible(true);
      startCountdown(expireSeconds);
      // IMPORTANT: Use the original orderCode (number) for polling
      startPolling(String(orderCode));

      console.log('Payment created successfully:', {
        orderCode,
        amount,
        qrCode: qrCode ? 'Generated' : 'None',
        expireSeconds,
      });

    } catch (err) {
      console.error('create-payment error:', (err as any).response?.data || (err as Error).message || err);
      const serverData = (err as any).response?.data;
      const statusCode = (err as any).response?.status;
      const message = serverData?.desc || serverData?.error || serverData?.message || (err as any).message || 'Lỗi tạo đơn thanh toán';
      
      // Check if it's an authentication error
      if (statusCode === 401 || statusCode === 403) {
        Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để tạo giao dịch nạp tiền.');
      } else {
        Alert.alert('Lỗi tạo đơn thanh toán', message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCancelPending = async (orderId: string) => {
    const newTxs = txsRef.current.map(t => t.id === orderId ? { ...t, status: 'failed' as const, note: 'cancelled by user' } : t);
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
          <Text style={styles.cardTitle}>Lịch sử giao dịch</Text>
          {apiTransactions.length === 0 ? (
            <Text style={styles.helperText}>Chưa có giao dịch</Text>
          ) : (
            apiTransactions.map((t) => {
              const isDeposit = t.type === 'deposit' || t.method === 'bank_transfer';
              const displayAmount = Math.abs(t.amount);
              const displayCoins = vndToCoins(displayAmount);
              
              return (
                <View key={t.id} style={styles.txRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txTitle}>
                      {isDeposit ? '+ ' : '- '}{displayCoins} coin(s) • {displayAmount.toLocaleString()} VND
                    </Text>
                    <Text style={styles.txMeta}>
                      {new Date(t.createdAt).toLocaleString()} • {t.status}
                      {t.description ? ` • ${t.description}` : ''}
                    </Text>
                  </View>
                  <View style={{ justifyContent: 'center', alignItems: 'flex-end' }}>
                    <View style={[
                      styles.txStatusBadge,
                      t.status === 'PAID' && { backgroundColor: '#dcfce7' },
                      t.status === 'PENDING' && { backgroundColor: '#fef3c7' },
                      t.status === 'CANCELLED' && { backgroundColor: '#fee2e2' },
                    ]}>
                      <Text style={[
                        styles.txStatusText,
                        t.status === 'PAID' && { color: '#16a34a' },
                        t.status === 'PENDING' && { color: '#ca8a04' },
                        t.status === 'CANCELLED' && { color: '#dc2626' },
                      ]}>
                        {t.status === 'PAID' ? '✓' : t.status === 'PENDING' ? '⏳' : '✗'}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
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
                    <View style={{ marginTop: 16, width: '100%' }}>
                      <Text style={{ fontSize: 13, color: '#374151', marginBottom: 6, fontWeight: '600' }}>
                        Liên kết thanh toán:
                      </Text>
                      <TouchableOpacity 
                        onPress={() => {
                          if (qrPayload) {
                            Linking.openURL(qrPayload).catch(err => {
                              console.error('Failed to open URL:', err);
                              Alert.alert('Lỗi', 'Không thể mở liên kết thanh toán');
                            });
                          }
                        }}
                        style={{ 
                          backgroundColor: '#eff6ff', 
                          padding: 12, 
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: '#3b82f6',
                        }}
                      >
                        <Text style={{ color: '#2563eb', fontSize: 13, textAlign: 'center', fontWeight: '600' }}>
                          🌐 Mở trang thanh toán
                        </Text>
                      </TouchableOpacity>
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
  txStatusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  txStatusText: { fontSize: 12, fontWeight: '700' },

  qrModalSafe: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  qrModalContainer: { width: '92%', backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center' },
  qrModalTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  qrBox: { backgroundColor: '#fff', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#f3f4f6' },
  qrDesc: { fontSize: 13, color: '#6b7280', marginTop: 8 },

  notify: { position: 'absolute', top: 12, left: 16, right: 16, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, zIndex: 50, elevation: 50 },
  notifyText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
});

export default TopUpScreen;