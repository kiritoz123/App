import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import API from '../api';

const ACCENT = '#FBA51C';
const SAMPLE_IMAGE = 'https://via.placeholder.com/1200x720.png?text=Ảnh+tham+khảo';
const FALLBACK_IMAGE = 'https://via.placeholder.com/800x400?text=No+Image';

const initialChecklist = {
  dungcu: [
    { id: 'd1', label: 'Bộ mâm/khay', checked: false },
    { id: 'd2', label: 'Dao/cắt, kéo', checked: false },
    { id: 'd3', label: 'Bình đựng nước', checked: false },
    { id: 'd4', label: 'Khăn sạch', checked: false },
  ],
  dole: [
    { id: 'l1', label: 'Vàng mã', checked: false },
    { id: 'l2', label: 'Nhang/nến', checked: false },
    { id: 'l3', label: 'Gạo, muối', checked: false },
    { id: 'l4', label: 'Rượu/ trà', checked: false },
  ],
  hoaqua: [
    { id: 'h1', label: 'Trái cây tươi (3-5 loại)', checked: false },
    { id: 'h2', label: 'Hoa tươi (2 bình)', checked: false },
  ],
  thit: [
    { id: 't1', label: 'Thịt lợn/bò tùy nghi', checked: false },
    { id: 't2', label: 'Đồ chín (nếu cần)', checked: false },
  ],
};

const cloneChecklist = () => JSON.parse(JSON.stringify(initialChecklist));

// enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const GroupPanel = ({ title, groupKey, items, openSection, setOpenSection, toggleItem, markAll, resetGroup, checkedCount }) => {
  const open = openSection === groupKey;
  return (
    <View style={styles.sectionRow}>
      <TouchableOpacity
        activeOpacity={0.8}
        style={styles.sectionToggle}
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setOpenSection(open ? null : groupKey);
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{checkedCount}/{items.length}</Text>
          </View>
        </View>
        <Text style={styles.toggleIcon}>{open ? '▾' : '▸'}</Text>
      </TouchableOpacity>

      {open && (
        <View style={styles.checklist}>
          {items.map((it) => (
            <TouchableOpacity key={it.id} style={styles.checkRow} onPress={() => toggleItem(groupKey, it.id)}>
              <View style={[styles.checkbox, it.checked && styles.checkboxChecked]}>
                {it.checked && <Text style={styles.checkboxMark}>✓</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.checkLabel}>{it.label}</Text>
                  {it.apiData?.isRequired && (
                    <Text style={{ color: '#ef4444', fontSize: 11, marginLeft: 6, fontWeight: '700' }}>*</Text>
                  )}
                </View>
                {it.apiData?.description && (
                  <Text style={{ color: '#6b7280', fontSize: 12, marginTop: 2 }}>{it.apiData.description}</Text>
                )}
              </View>
            </TouchableOpacity>
          ))}

          <View style={styles.rowActions}>
            <TouchableOpacity style={styles.smallBtn} onPress={() => markAll(groupKey)}>
              <Text style={styles.smallBtnText}>Chọn tất cả</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.smallBtn, styles.btnReset]} onPress={() => resetGroup(groupKey)}>
              <Text style={styles.smallBtnText}>Đặt lại</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const HuongDanThucHanhScreen = ({ onBack, onNavigate }) => {
  const [checklist, setChecklist] = useState(cloneChecklist());
  const [openSection, setOpenSection] = useState('dungcu');
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apiItems, setApiItems] = useState([]);

  // image states
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0); // used to force remount Image on retry

  useEffect(() => {
    loadItems();
  }, []);

  const loadItems = async () => {
    setLoading(true);
    try {
      const items = await API.getItems(); // Load all items
      if (Array.isArray(items) && items.length > 0) {
        setApiItems(items);
        // Convert API items to checklist format
        const newChecklist = convertApiItemsToChecklist(items);
        setChecklist(newChecklist);
      }
    } catch (err) {
      console.warn('[HuongDanThucHanhScreen] Failed to load items from API', err);
      // Keep default checklist if API fails
    } finally {
      setLoading(false);
    }
  };

  const convertApiItemsToChecklist = (items) => {
    // Group items by category based on name/description keywords
    const dungcu = [];
    const dole = [];
    const hoaqua = [];
    const thit = [];

    items.forEach((item, index) => {
      const nameLower = (item.name || '').toLowerCase();
      const descLower = (item.description || '').toLowerCase();
      
      const checkItem = {
        id: `api-${item.id}`,
        label: item.quantity ? `${item.name} (${item.quantity})` : item.name,
        checked: false,
        apiData: item,
      };

      // Categorize based on keywords
      if (nameLower.includes('mâm') || nameLower.includes('khay') || 
          nameLower.includes('dao') || nameLower.includes('kéo') ||
          nameLower.includes('bình') || nameLower.includes('khăn')) {
        dungcu.push(checkItem);
      } else if (nameLower.includes('vàng mã') || nameLower.includes('hương') || 
                 nameLower.includes('nhang') || nameLower.includes('nến') ||
                 nameLower.includes('gạo') || nameLower.includes('muối') ||
                 nameLower.includes('rượu') || nameLower.includes('trà') ||
                 nameLower.includes('nước')) {
        dole.push(checkItem);
      } else if (nameLower.includes('trái cây') || nameLower.includes('hoa') ||
                 nameLower.includes('quả') || nameLower.includes('ngũ quả')) {
        hoaqua.push(checkItem);
      } else if (nameLower.includes('thịt') || nameLower.includes('đồ chín')) {
        thit.push(checkItem);
      } else {
        // Default to dụng cụ if can't categorize
        dole.push(checkItem);
      }
    });

    return {
      dungcu: dungcu.length > 0 ? dungcu : cloneChecklist().dungcu,
      dole: dole.length > 0 ? dole : cloneChecklist().dole,
      hoaqua: hoaqua.length > 0 ? hoaqua : cloneChecklist().hoaqua,
      thit: thit.length > 0 ? thit : cloneChecklist().thit,
    };
  };

  const toggleItem = (groupKey, itemId) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setChecklist((prev) => {
      const group = (prev[groupKey] ?? []).map((it) => (it.id === itemId ? { ...it, checked: !it.checked } : it));
      return { ...prev, [groupKey]: group };
    });
  };

  const markAll = (groupKey) =>
    setChecklist((prev) => ({ ...prev, [groupKey]: (prev[groupKey] ?? []).map((it) => ({ ...it, checked: true })) }));

  const resetGroup = (groupKey) =>
    setChecklist((prev) => ({ ...prev, [groupKey]: (prev[groupKey] ?? []).map((it) => ({ ...it, checked: false })) }));

  const checkedCount = (groupKey) => {
    const arr = checklist[groupKey] ?? [];
    return Array.isArray(arr) ? arr.filter((i) => i.checked).length : 0;
  };

  const confirmReady = () => {
    const totalChecked =
      checkedCount('dungcu') + checkedCount('dole') + checkedCount('hoaqua') + checkedCount('thit');
    if (totalChecked === 0) {
      Alert.alert('Chưa chuẩn bị', 'Bạn chưa đánh dấu mục nào. Vui lòng chuẩn bị trước khi bắt đầu.');
      return;
    }
    Alert.alert('Sẵn sàng', 'Bạn đã chuẩn bị xong — có thể tiến hành theo các bước bên dưới.');
  };

  const syncChecklist = async () => {
    setSyncing(true);
    try {
      // Use API wrapper; API.client will include token if you set up interceptors
      await API.client.post('/api/public/checklist/save', { checklist });
      Alert.alert('Đồng bộ', 'Đã lưu trạng thái chuẩn bị lên server.');
    } catch (err) {
      console.warn('sync error', err);
      Alert.alert('Lỗi', 'Không thể lưu lên server. Vui lòng đăng nhập hoặc thử lại sau.');
    } finally {
      setSyncing(false);
    }
  };

  // retry helper: clear error and force remount to attempt reload
  const retryImage = () => {
    setImgError(false);
    setImgLoading(true);
    // bump key to remount Image component (ensures onLoadStart fires for the "new" Image)
    setReloadKey((k) => k + 1);
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backIcon}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Hướng dẫn thực hành</Text>
          <View style={styles.headerRightPlaceholder} />
        </View>

        <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
          {loading && (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={ACCENT} />
              <Text style={{ color: '#6b7280', marginTop: 8 }}>Đang tải danh sách chuẩn bị...</Text>
            </View>
          )}

          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Ảnh tham khảo</Text>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => {
                    // user-initiated retry: attempt reload
                    retryImage();
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Tải lại</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.imageOuter}>
              <Image
                // key forces remount on retry, avoiding stale internal state leading to flicker
                key={reloadKey}
                source={{ uri: imgError ? FALLBACK_IMAGE : SAMPLE_IMAGE }}
                style={styles.sampleImage}
                resizeMode="cover"
                onLoadStart={() => {
                  // do NOT reset imgError here to avoid toggle loop between placeholder and original image
                  setImgLoading(true);
                }}
                onLoadEnd={() => setImgLoading(false)}
                onError={() => {
                  // when actual network image fails, set error so we show fallback and stop retry loop
                  setImgLoading(false);
                  setImgError(true);
                }}
              />
              {imgLoading && (
                <View style={styles.imageLoader}>
                  <ActivityIndicator size="small" color="#fff" />
                </View>
              )}
              {imgError && (
                <View style={styles.imageError}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Ảnh không tải được</Text>
                </View>
              )}
            </View>

            <Text style={styles.caption}>Ảnh minh họa bố cục bàn thờ và sắp đặt lễ vật</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Chuẩn bị</Text>
            <Text style={styles.cardSub}>Đánh dấu các mục bạn đã chuẩn bị. Nhấn "Sẵn sàng" khi hoàn tất.</Text>

            <GroupPanel
              title="Dụng cụ"
              groupKey="dungcu"
              items={checklist.dungcu}
              openSection={openSection}
              setOpenSection={setOpenSection}
              toggleItem={toggleItem}
              markAll={markAll}
              resetGroup={resetGroup}
              checkedCount={checkedCount('dungcu')}
            />

            <GroupPanel
              title="Lễ vật"
              groupKey="dole"
              items={checklist.dole}
              openSection={openSection}
              setOpenSection={setOpenSection}
              toggleItem={toggleItem}
              markAll={markAll}
              resetGroup={resetGroup}
              checkedCount={checkedCount('dole')}
            />

            <GroupPanel
              title="Hoa & Trái cây"
              groupKey="hoaqua"
              items={checklist.hoaqua}
              openSection={openSection}
              setOpenSection={setOpenSection}
              toggleItem={toggleItem}
              markAll={markAll}
              resetGroup={resetGroup}
              checkedCount={checkedCount('hoaqua')}
            />

            <GroupPanel
              title="Thức ăn"
              groupKey="thit"
              items={checklist.thit}
              openSection={openSection}
              setOpenSection={setOpenSection}
              toggleItem={toggleItem}
              markAll={markAll}
              resetGroup={resetGroup}
              checkedCount={checkedCount('thit')}
            />

            <View style={{ marginTop: 14, flexDirection: 'row', justifyContent: 'space-between' }}>
              <TouchableOpacity style={styles.actionBtn} onPress={confirmReady}>
                <Text style={styles.actionBtnText}>Sẵn sàng</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.resetAllBtn]}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setChecklist(cloneChecklist());
                  Alert.alert('Đã đặt lại', 'Toàn bộ danh sách đã được đặt lại.');
                }}
              >
                <Text style={[styles.actionBtnText, { color: '#111827' }]}>Đặt lại toàn bộ</Text>
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: 12 }}>
              {/* <TouchableOpacity style={styles.syncBtn} onPress={syncChecklist} disabled={syncing}>
                {syncing ? <ActivityIndicator color="#fff" /> : <Text style={styles.syncText}>Đồng bộ lên server</Text>}
              </TouchableOpacity> */}
            </View>
          </View>

          {/* Steps / Notes - compact card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Các bước thực hiện nhanh</Text>
            <View style={styles.stepRow}>
              <View style={styles.stepIndex}><Text style={styles.stepIndexText}>1</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>Chuẩn bị vật dụng & lễ vật</Text>
                <Text style={styles.stepDesc}>Sắp xếp theo thứ tự: mâm, hoa, trái cây, nhang.</Text>
              </View>
            </View>
            <View style={styles.stepRow}>
              <View style={styles.stepIndex}><Text style={styles.stepIndexText}>2</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>Thắp nhang & khấn</Text>
                <Text style={styles.stepDesc}>Lưu ý đọc lời khấn mẫu phù hợp với nghi lễ.</Text>
              </View>
            </View>
          </View>

          {/* Utility Grid */}
          <View style={styles.utilityGrid}>
            <TouchableOpacity style={styles.utilityItem} onPress={() => onNavigate && onNavigate('dexuatnhabanhang')}>
              <View style={[styles.utilityIcon, { backgroundColor: '#DBEAFE' }]}>
                <Text style={styles.utilityEmoji}>🏪</Text>
              </View>
              <Text style={styles.utilityLabel}>Mua Sắm</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.utilityItem} onPress={() => onNavigate && onNavigate('timthaycung')}>
              <View style={[styles.utilityIcon, { backgroundColor: '#FCE7F3' }]}>
                <Text style={styles.utilityEmoji}>☯️</Text>
              </View>
              <Text style={styles.utilityLabel}>Tìm Thầy</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.utilityItem} onPress={() => onNavigate && onNavigate('topup')}>
              <View style={[styles.utilityIcon, { backgroundColor: '#D1FAE5' }]}>
                <Text style={styles.utilityEmoji}>💰</Text>
              </View>
              <Text style={styles.utilityLabel}>Nạp Coin</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
  
  // Utility Grid
  utilityGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginBottom: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  utilityItem: {
    alignItems: 'center',
    flex: 1,
  },
  utilityIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4 },
      android: { elevation: 3 },
    }),
  },
  utilityEmoji: {
    fontSize: 28,
  },
  utilityLabel: {
    fontSize: 11,
    color: '#374151',
    fontWeight: '500',
    textAlign: 'center',
  },
  
  header: {
    height: 56,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e6eef6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    justifyContent: 'space-between',
  },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  backIcon: { fontSize: 22, color: '#111827' },
  title: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  headerRightPlaceholder: { width: 40 },

  container: { flex: 1 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#eef2f7',
  },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardActions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { backgroundColor: ACCENT, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 8 },
  cardSub: { color: '#6b7280', marginBottom: 8 },
  imageOuter: { borderRadius: 10, overflow: 'hidden', backgroundColor: '#e5e7eb' },
  sampleImage: { width: '100%', height: 180, backgroundColor: '#e5e7eb' },
  imageLoader: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.24)' },
  imageError: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.36)' },
  caption: { color: '#6b7280', fontSize: 13, marginTop: 8 },

  sectionRow: { marginTop: 8 },
  sectionToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  toggleIcon: { fontSize: 18, color: '#6b7280' },
  badge: { backgroundColor: '#f1f5f9', marginLeft: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  badgeText: { color: '#0f172a', fontWeight: '700', fontSize: 12 },

  checklist: { marginTop: 8, paddingLeft: 6 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, paddingRight: 8 },
  checkbox: { width: 26, height: 26, borderRadius: 6, borderWidth: 1, borderColor: '#cbd5e1', justifyContent: 'center', alignItems: 'center', marginRight: 12, marginTop: 2 },
  checkboxChecked: { backgroundColor: ACCENT, borderColor: ACCENT },
  checkboxMark: { color: '#fff', fontWeight: '700' },
  checkLabel: { color: '#111827', fontSize: 15, fontWeight: '600' },

  rowActions: { flexDirection: 'row', marginTop: 6 },
  smallBtn: { backgroundColor: ACCENT, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginRight: 8 },
  btnReset: { backgroundColor: '#ef4444' },
  smallBtnText: { color: '#fff', fontWeight: '700' },

  actionBtn: { backgroundColor: ACCENT, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10 },
  actionBtnText: { color: '#fff', fontWeight: '700' },
  resetAllBtn: { backgroundColor: '#f3f4f6' },

  syncBtn: { alignSelf: 'flex-start', backgroundColor: '#0f172a', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  syncText: { color: '#fff', fontWeight: '700' },

  stepRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 12 },
  stepIndex: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#eef2f7', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  stepIndexText: { color: '#0f172a', fontWeight: '700' },
  stepTitle: { fontWeight: '700', color: '#0f172a' },
  stepDesc: { color: '#6b7280', marginTop: 4 },
});

export default HuongDanThucHanhScreen;