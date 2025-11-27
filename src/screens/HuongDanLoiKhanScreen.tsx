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
  useWindowDimensions,
  ImageBackground,
  Platform,
} from 'react-native';
import RenderHtml from 'react-native-render-html';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Header from '../components/Header';
import Svg, { Rect, Path } from 'react-native-svg';
import API from '../api';

const BEIGE = '#F5E6D0';
const ACCENT = '#E0163D';
const GOLD = '#FBB03B';

const BALANCE_KEY = '@wallet_balance';
const SAVED_PRAYERS_KEY = '@saved_prayers';

// Prayer background image
const PRAYER_BG = require('../assets/khan.png');

const BookIcon = ({ size = 36, color = ACCENT }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="4" width="18" height="16" rx="2" stroke={color} strokeWidth="1.6" />
    <Path d="M7 8h10M7 12h10" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

const ModalContent = ({ viewModal, onClose }: any) => {
  const { width } = useWindowDimensions();
  
  if (!viewModal) return null;
  
  const htmlContent = viewModal.content || '';
  
  return (
    <ImageBackground 
      source={PRAYER_BG}
      style={{ flex: 1 }}
      resizeMode="cover"
    >
      {/* Semi-transparent overlay for better text readability */}
      <View style={{ 
        flex: 1, 
        backgroundColor: 'rgba(255, 248, 240, 0.85)' 
      }}>
        <SafeAreaView style={{ flex: 1 }}>
          {/* Close button only */}
          <View style={{ paddingTop: 16, paddingRight: 16, alignItems: 'flex-end' }}>
            <TouchableOpacity 
              onPress={onClose}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: 'rgba(255,255,255,0.9)',
                justifyContent: 'center',
                alignItems: 'center',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.2,
                shadowRadius: 4,
                elevation: 4,
              }}
            >
              <Text style={{ fontSize: 20, color: ACCENT, fontWeight: '600' }}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView 
            contentContainerStyle={{ 
              padding: 20,
              paddingTop: 80,
            }}
            showsVerticalScrollIndicator={false}
          >
            {/* Content container with traditional paper style */}
            <View style={{
              backgroundColor: 'rgba(255, 255, 255, 0.75)',
              borderRadius: 12,
              padding: 16,
              borderWidth: 1,
              borderColor: 'rgba(224, 22, 61, 0.2)',
            }}>
              <RenderHtml
                contentWidth={width - 72}
                source={{ html: htmlContent }}
                tagsStyles={{
                  body: { 
                    color: '#3B1E1E', 
                    lineHeight: 26, 
                    fontSize: 16,
                    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
                  },
                  p: { 
                    marginVertical: 10,
                    textAlign: 'justify',
                  },
                  h1: { 
                    color: ACCENT, 
                    fontSize: 22, 
                    fontWeight: 'bold', 
                    marginVertical: 14,
                    textAlign: 'center',
                  },
                  h2: { 
                    color: ACCENT, 
                    fontSize: 20, 
                    fontWeight: 'bold', 
                    marginVertical: 12,
                    textAlign: 'center',
                  },
                  h3: { 
                    color: '#5B3A3A', 
                    fontSize: 18, 
                    fontWeight: 'bold', 
                    marginVertical: 10,
                  },
                  strong: { 
                    fontWeight: 'bold', 
                    color: ACCENT,
                  },
                  em: { 
                    fontStyle: 'italic',
                    color: '#5B3A3A',
                  },
                  ul: { marginVertical: 10 },
                  ol: { marginVertical: 10 },
                  li: { 
                    marginVertical: 6,
                    color: '#3B1E1E',
                  },
                }}
              />
            </View>
            
            {/* Bottom spacing */}
            <View style={{ height: 20 }} />
          </ScrollView>
        </SafeAreaView>
      </View>
    </ImageBackground>
  );
};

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
  categoryFilter?: string | null;
}

const HuongDanLoiKhanScreen: React.FC<Props> = ({ onNavigate, onBack, initialQuery, categoryFilter }) => {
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
    console.log('[HuongDanLoiKhanScreen] Received categoryFilter:', categoryFilter);
  }, [initialQuery, categoryFilter]);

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
      console.log('[HuongDanLoiKhanScreen] API response:', JSON.stringify(remote, null, 2));
      if (Array.isArray(remote) && remote.length) {
        const mapped = remote.map((r: any, i: number) => {
          const title = r.title || r.name || r.heading || '';
          // Auto-detect category from title if not provided
          let category = r.category || '';
          if (!category) {
            const titleLower = title.toLowerCase();
            if (titleLower.includes('tết') || titleLower.includes('tất niên') || titleLower.includes('giao thừa') || titleLower.includes('mùng 1')) {
              category = 'tết';
            } else if (titleLower.includes('vu lan')) {
              category = 'vu lan';
            } else if (titleLower.includes('rằm')) {
              category = 'rằm';
            } else if (titleLower.includes('thanh minh')) {
              category = 'thanh minh';
            } else if (titleLower.includes('ông công') || titleLower.includes('ông táo') || titleLower.includes('23 tháng chạp')) {
              category = 'tết'; // Ông Táo liên quan đến Tết
            } else if (titleLower.includes('tổ tiên')) {
              category = 'tổ tiên';
            }
          }
          
          return {
            id: r.id ?? r._id ?? i,
            title,
            occasion: r.occasion || r.event || category || '',
            category,
            price: r.price ?? r.cost ?? 0,
            content: r.content || r.body || r.description || '',
          };
        });
        console.log('[HuongDanLoiKhanScreen] Mapped templates:', JSON.stringify(mapped.map(m => ({ title: m.title, category: m.category })), null, 2));
        setTemplates(mapped);
      } else {
        setTemplates([
          { id: 1, title: 'Lời khấn Tết chuẩn', occasion: 'Tết Nguyên Đán', category: 'tết', price: 10, content: 'Lời khấn Tết — nội dung mẫu chi tiết...' },
          { id: 2, title: 'Lời khấn cúng rằm', occasion: 'Rằm tháng', category: 'rằm', price: 6, content: 'Lời khấn cúng rằm — nội dung mẫu...' },
        ]);
      }
    } catch (err) {
      console.warn('Templates load failed, fallback to local', err);
      setTemplates([
        { id: 1, title: 'Lời khấn Tết chuẩn', occasion: 'Tết Nguyên Đán', category: 'tết', price: 10, content: 'Lời khấn Tết — nội dung mẫu chi tiết...' },
        { id: 2, title: 'Lời khấn cúng rằm', occasion: 'Rằm tháng', category: 'rằm', price: 6, content: 'Lời khấn cúng rằm — nội dung mẫu...' },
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
      // Deduct coins via API
      const res = await fetch(`https://wibu.tokyo/kinhle/api/user/deduct-coins`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: t.price * 1000, reason: `Mua lời khấn: ${t.title}` }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        Alert.alert('Lỗi', errData?.message || 'Không thể trừ coins. Vui lòng thử lại.');
        setPurchasing(false);
        return;
      }

      const data = await res.json();
      
      // Update balance from response
      if (data && data.balance !== undefined) {
        setBalance(data.balance);
      } else {
        const newBalance = balance - t.price;
        setBalance(newBalance);
      }

      // Add to saved prayers
      const s = await AsyncStorage.getItem(SAVED_PRAYERS_KEY);
      const arr = s ? JSON.parse(s) : [];
      if (!arr.find((a: any) => a.title === t.title)) {
        arr.unshift({ title: t.title, content: t.content });
        await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(arr));
        setSaved(arr);
      }

      Alert.alert('Mua thành công', `Bạn đã mua "${t.title}".`);
      setViewModal(t);
    } catch (err) {
      console.warn('purchase error', err);
      Alert.alert('Lỗi', 'Không thể kết nối đến server. Vui lòng thử lại.');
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
      const category = normalizeText(t.category || '');
      return vArr.some(v => title.includes(v) || occasion.includes(v) || content.includes(v) || category.includes(v));
    });
  }, [query, templates]);

  // Split prayers into related (matching categoryFilter) and others
  const relatedPrayers = useMemo(() => {
    if (!categoryFilter || categoryFilter.trim() === '') {
      console.log('[HuongDanLoiKhanScreen] No categoryFilter, returning empty array');
      return [];
    }
    const cat = normalizeText(categoryFilter);
    console.log('[HuongDanLoiKhanScreen] categoryFilter normalized:', cat);
    const result = filtered.filter((t) => {
      const tCat = normalizeText(t.category || '');
      const matches = tCat.includes(cat) || cat.includes(tCat);
      console.log(`[HuongDanLoiKhanScreen] Prayer "${t.title}" category "${tCat}" matches "${cat}":`, matches);
      return matches;
    });
    console.log('[HuongDanLoiKhanScreen] Related prayers count:', result.length);
    return result;
  }, [filtered, categoryFilter]);

  const otherPrayers = useMemo(() => {
    if (!categoryFilter || categoryFilter.trim() === '') return filtered;
    const relatedIds = new Set(relatedPrayers.map(p => p.id));
    const result = filtered.filter(t => !relatedIds.has(t.id));
    console.log('[HuongDanLoiKhanScreen] Other prayers count:', result.length);
    return result;
  }, [filtered, relatedPrayers, categoryFilter]);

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
        {/* Back button */}
        {onBack && (
          <View style={{ 
            paddingHorizontal: 16, 
            paddingTop: 12,
            paddingBottom: 8,
          }}>
            <TouchableOpacity 
              onPress={onBack}
              style={{
                width: 32,
                height: 32,
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 20, color: '#000' }}>←</Text>
            </TouchableOpacity>
          </View>
        )}
        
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
          {categoryFilter && categoryFilter.trim() !== '' && relatedPrayers.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Lời khấn liên quan đến {categoryFilter}</Text>
              {relatedPrayers.map(t => (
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
          )}

          {categoryFilter && categoryFilter.trim() !== '' && otherPrayers.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Các lời khấn khác</Text>
              {otherPrayers.map(t => (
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
          )}

          {(!categoryFilter || categoryFilter.trim() === '') && (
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
          )}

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
          <ModalContent viewModal={viewModal} onClose={() => setViewModal(null)} />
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