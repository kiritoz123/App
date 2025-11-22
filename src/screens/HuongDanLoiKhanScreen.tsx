import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Header from '../components/Header';
import Svg, { Rect, Path } from 'react-native-svg';
import API from '../api';

const BEIGE = '#F5E6D0';
const ACCENT = '#E0163D';
const GOLD = '#FBB03B';

const BALANCE_KEY = '@wallet_balance';
const SAVED_PRAYERS_KEY = '@saved_prayers';

const BookIcon = ({ size = 36, color = ACCENT }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="4" width="18" height="16" rx="2" stroke={color} strokeWidth="1.6" />
    <Path d="M7 8h10M7 12h10" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

const normalizeText = (v?: string) => {
  if (!v) return '';
  try {
    return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  } catch {
    return String(v).toLowerCase();
  }
};

interface Props {
  onNavigate?: (screen: string, params?: any) => void;
  onBack?: () => void;
  initialQuery?: string | null;
}

const HuongDanLoiKhanScreen: React.FC<Props> = ({ onNavigate, initialQuery }) => {
  const [balance, setBalance] = useState(0);
  const [saved, setSaved] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [templates, setTemplates] = useState<any[]>([]);
  const [viewModal, setViewModal] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);

  useEffect(() => {
    loadLocal();
    loadRemoteTemplates();
  }, []);

  // When initialQuery param arrives, set query so results are filtered immediately
  useEffect(() => {
    if (initialQuery && initialQuery.trim().length > 0) {
      setQuery(initialQuery.trim());
    }
  }, [initialQuery]);

  const loadLocal = async () => {
    try {
      const b = await AsyncStorage.getItem(BALANCE_KEY);
      setBalance(b ? Number(b) : 0);
      const s = await AsyncStorage.getItem(SAVED_PRAYERS_KEY);
      setSaved(s ? JSON.parse(s) : []);
    } catch (e) {
      console.warn('load error', e);
    }
  };

  const loadRemoteTemplates = async () => {
    setLoading(true);
    try {
      const remote = await API.getPrayerTemplates();
      if (Array.isArray(remote) && remote.length) {
        const mapped = remote.map((r: any, i: number) => ({
          id: r.id ?? r._id ?? i,
          title: r.title || r.name || r.heading || '',
          occasion: r.occasion || r.event || r.category || '',
          price: r.price ?? r.cost ?? 0,
          content: r.content || r.body || r.description || '',
        }));
        setTemplates(mapped);
      } else {
        setTemplates([
          { id: 1, title: 'Lời khấn Tết chuẩn', occasion: 'Tết Nguyên Đán', price: 10, content: 'Lời khấn Tết — nội dung mẫu chi tiết...' },
          { id: 2, title: 'Lời khấn cúng rằm', occasion: 'Rằm tháng', price: 6, content: 'Lời khấn cúng rằm — nội dung mẫu...' },
        ]);
      }
    } catch (err) {
      console.warn('Templates load failed, fallback to local', err);
      setTemplates([
        { id: 1, title: 'Lời khấn Tết chuẩn', occasion: 'Tết Nguyên Đán', price: 10, content: 'Lời khấn Tết — nội dung mẫu chi tiết...' },
        { id: 2, title: 'Lời khấn cúng rằm', occasion: 'Rằm tháng', price: 6, content: 'Lời khấn cúng rằm — nội dung mẫu...' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const isPurchased = (t: any) => saved.some(s => s.title === t.title);

  const promptLogin = () => {
    Alert.alert(
      'Cần đăng nhập',
      'Bạn cần đăng nhập để mua mẫu lời khấn. Muốn đăng nhập ngay bây giờ?',
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => onNavigate && onNavigate('login') },
      ]
    );
  };

  const purchaseTemplate = async (t: any) => {
    if (!t.price || t.price <= 0) {
      setViewModal(t);
      return;
    }

    const token = await AsyncStorage.getItem('user_token');
    if (!token) {
      promptLogin();
      return;
    }

    setPurchasing(true);
    try {
      const res = await API.purchaseTemplate(t.id);
      if (res && res.balance !== undefined) {
        setBalance(res.balance);
      }
      if (res && Array.isArray(res.saved)) {
        setSaved(res.saved);
        await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(res.saved));
      } else {
        const s = await AsyncStorage.getItem(SAVED_PRAYERS_KEY);
        const arr = s ? JSON.parse(s) : [];
        if (!arr.find((a: any) => a.title === t.title)) {
          arr.unshift({ title: t.title, content: t.content });
          await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(arr));
        }
        const b = await AsyncStorage.getItem(BALANCE_KEY);
        const current = b ? Number(b) : 0;
        const newBalance = current - (t.price || 0);
        await AsyncStorage.setItem(BALANCE_KEY, String(newBalance));
        setBalance(newBalance);
      }
      Alert.alert('Mua thành công', `Bạn đã mua "${t.title}".`);
      setViewModal(t);
    } catch (err) {
      console.warn('purchase error', err);
      try {
        const b = await AsyncStorage.getItem(BALANCE_KEY);
        const current = b ? Number(b) : 0;
        if (current < (t.price || 0)) {
          Alert.alert('Không đủ coin', `Bạn cần ${t.price} coin để mua "${t.title}". Hiện có ${current} coin.`);
          return;
        }
        const newBalance = current - (t.price || 0);
        await AsyncStorage.setItem(BALANCE_KEY, String(newBalance));
        const s = await AsyncStorage.getItem(SAVED_PRAYERS_KEY);
        const arr = s ? JSON.parse(s) : [];
        if (!arr.find((a: any) => a.title === t.title)) {
          arr.unshift({ title: t.title, content: t.content });
          await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(arr));
        }
        setBalance(newBalance);
        setSaved(arr);
        Alert.alert('Mua thành công (offline)', `Bạn đã mua "${t.title}".`);
        setViewModal(t);
      } catch (e) {
        Alert.alert('Lỗi', 'Không thể mua. Vui lòng thử lại.');
      }
    } finally {
      setPurchasing(false);
    }
  };

  // small synonyms map so "văn khấn" matches "Lời khấn"
  const filtered = useMemo(() => {
    const q = normalizeText((query || '').trim());
    if (!q) return templates;

    const tokens = q.split(/\s+/).filter(Boolean);
    const synonyms: Record<string, string[]> = { van: ['loi'], loi: ['van'] };
    const variants = new Set<string>();
    tokens.forEach((tk) => {
      variants.add(tk);
      if (synonyms[tk]) synonyms[tk].forEach(s => variants.add(s));
    });
    const vArr = Array.from(variants);

    return templates.filter((t) => {
      const title = normalizeText(t.title);
      const occasion = normalizeText(t.occasion);
      const content = normalizeText(t.content);
      return vArr.some(v => title.includes(v) || occasion.includes(v) || content.includes(v));
    });
  }, [query, templates]);

  const openSavedPrayer = (title: string) => {
    const p = saved.find(s => s.title === title);
    if (p) setViewModal({ id: -1, title: p.title, occasion: '', price: 0, content: p.content });
  };

  // handle header search submit: if query present => setQuery, else navigate to global search
  const handleHeaderSearch = (q?: string) => {
    if (typeof q === 'string' && q.trim().length > 0) {
      setQuery(q.trim());
    } else {
      onNavigate && onNavigate('search');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={ACCENT} />
      </SafeAreaView>
    );
  }

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={BEIGE} />
      <SafeAreaView style={[styles.safeArea, { backgroundColor: BEIGE }]}>
        <Header
          onAccountPress={() => onNavigate && onNavigate('account')}
          // keep header local search behavior: submit here updates query in this screen
          onSearchPress={handleHeaderSearch}
          onSearchChange={(q?: string) => {
            setQuery(q ? q : '');
          }}
        />

        <View style={{ padding: 12 }}>
          <TextInput
            placeholder="Tìm kiếm lời khấn hoặc dịp..."
            value={query}
            onChangeText={setQuery}
            style={styles.searchInput}
            placeholderTextColor="#9CA3AF"
          />
        </View>

        <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 140 }}>
          <View style={styles.section}>
            {filtered.map(t => (
              <View key={t.id} style={styles.templateCard}>
                <View style={styles.templateIcon}><BookIcon /></View>
                <View style={styles.templateInfo}>
                  <Text style={styles.templateTitle}>{t.title}</Text>
                  <Text style={styles.templateOccasion}>{t.occasion}</Text>
                </View>
                <View style={{ justifyContent: 'center' }}>
                  {isPurchased(t) || (t.price === 0) ? (
                    <TouchableOpacity style={[styles.buyButton, { backgroundColor: ACCENT }]} onPress={() => setViewModal(t)}>
                      <Text style={styles.buyButtonText}>Xem</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={[styles.buyButton, { backgroundColor: GOLD }]} onPress={() => purchaseTemplate(t)}>
                      {purchasing ? <ActivityIndicator color="#111" /> : <Text style={[styles.buyButtonText, { color: '#111827' }]}>Mua {t.price} coin</Text>}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>

          <View style={[styles.section, { marginTop: 8 }]}>
            <Text style={styles.sectionTitle}>Đã lưu</Text>
            {saved.length === 0 ? (
              <View style={{ padding: 12 }}><Text style={{ color: '#6b7280' }}>Không có lời khấn đã lưu</Text></View>
            ) : (
              saved.map((s, i) => (
                <TouchableOpacity key={`${s.title}-${i}`} style={styles.savedRow} onPress={() => openSavedPrayer(s.title)}>
                  <Text style={{ fontWeight: '700' }}>{s.title}</Text>
                  <Text style={{ color: '#6b7280', marginTop: 6 }} numberOfLines={1}>{s.content}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        </ScrollView>

        <Modal visible={!!viewModal} animationType="slide" onRequestClose={() => setViewModal(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{viewModal?.title}</Text>
              <TouchableOpacity onPress={() => setViewModal(null)}><Text style={styles.closeIcon}>✕</Text></TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <Text style={{ color: '#374151', lineHeight: 22 }}>{viewModal?.content}</Text>
            </ScrollView>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F8F7F6' },
  section: { padding: 16, backgroundColor: '#fff', marginBottom: 12 },

  searchInput: { backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' },

  templateCard: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: '#F7F6F5', borderRadius: 12, marginBottom: 12 },
  templateIcon: { width: 56, height: 56, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  templateInfo: { flex: 1 },
  templateTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  templateOccasion: { fontSize: 12, color: '#6b7280' },

  buyButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  buyButtonText: { color: '#fff', fontWeight: '700' },

  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8, color: '#111827' },
  savedRow: { backgroundColor: '#fff', padding: 12, borderRadius: 12, marginBottom: 8 },

  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  closeIcon: { fontSize: 20, color: '#111827' },
});

export default HuongDanLoiKhanScreen;