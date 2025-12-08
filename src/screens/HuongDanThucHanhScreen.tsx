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
  useWindowDimensions,
} from 'react-native';
import RenderHTML from 'react-native-render-html';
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

const HuongDanThucHanhScreen = ({ onBack, onNavigate, festivalTitle, festivalType }) => {
  console.log('[HuongDanThucHanhScreen] Props received:', { festivalTitle, festivalType });
  
  const { width } = useWindowDimensions();
  const [checklist, setChecklist] = useState(cloneChecklist());
  const [openSection, setOpenSection] = useState('dungcu');
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apiItems, setApiItems] = useState<any[]>([]);
  const [practices, setPractices] = useState<any[]>([]);
  const [selectedFestival, setSelectedFestival] = useState('');
  // image states
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    loadItems();
    loadPractices();
  }, [festivalTitle, festivalType]);

  // Reset image state when practices change
  useEffect(() => {
    setImgError(false);
    setReloadKey(prev => prev + 1);
  }, [practices]);

  const loadPractices = async () => {
    try {
      const data = await API.getPractices();
      if (Array.isArray(data) && data.length > 0) {
        let filtered = data;
        
        // Nếu có festivalTitle thì filter chính xác theo title khớp hoàn toàn
        if (festivalTitle) {
          filtered = data.filter(practice => {
            const practiceTitleLower = (practice.title || '').toLowerCase().trim();
            const festivalTitleLower = festivalTitle.toLowerCase().trim();
            
            console.log('[Filter Debug]', {
              practiceTitle: practice.title,
              practiceTitleLower,
              festivalTitle,
              festivalTitleLower,
              isMatch: practiceTitleLower === festivalTitleLower
            });
            
            // Chỉ lấy những practice có title khớp chính xác với festivalTitle
            return practiceTitleLower === festivalTitleLower;
          });
          
          console.log('[HuongDanThucHanhScreen] Filtered by exact title:', {
            festivalTitle,
            totalPractices: data.length,
            filteredCount: filtered.length,
            allTitles: data.map(p => p.title),
            matchedTitles: filtered.map(p => p.title)
          });
        }
        // Nếu không có festivalTitle nhưng có festivalType thì filter theo type
        else if (festivalType) {
          filtered = data.filter(practice => {
            const practiceTypeLower = (practice.festivalType || '').toLowerCase().trim();
            const festivalTypeLower = festivalType.toLowerCase().trim();
            
            return practiceTypeLower === festivalTypeLower;
          });
          
          console.log('[HuongDanThucHanhScreen] Filtered by type:', {
            festivalType,
            totalPractices: data.length,
            filteredCount: filtered.length
          });
        }
        
        setPractices(filtered);
      }
    } catch (err) {
      console.warn('[HuongDanThucHanhScreen] Failed to load practices from API', err);
    }
  };

  const loadItems = async () => {
    setLoading(true);
    try {
      const items = await API.getItems();
      if (Array.isArray(items) && items.length > 0) {
        setApiItems(items);
        const newChecklist = convertApiItemsToChecklist(items);
        setChecklist(newChecklist);
      }
    } catch (err) {
      console.warn('[HuongDanThucHanhScreen] Failed to load items from API', err);
    } finally {
      setLoading(false);
    }
  };

  const convertApiItemsToChecklist = (items) => {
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
      
      if (
        nameLower.includes('mâm') ||
        nameLower.includes('khay') ||
        nameLower.includes('dao') ||
        nameLower.includes('kéo') ||
        nameLower.includes('bình') ||
        nameLower.includes('khăn')
      ) {
        dungcu.push(checkItem);
      } else if (
        nameLower.includes('vàng mã') ||
        nameLower.includes('hương') ||
        nameLower.includes('nhang') ||
        nameLower.includes('nến') ||
        nameLower.includes('gạo') ||
        nameLower.includes('muối') ||
        nameLower.includes('rượu') ||
        nameLower.includes('trà') ||
        nameLower.includes('nước')
      ) {
        dole.push(checkItem);
      } else if (
        nameLower.includes('trái cây') ||
        nameLower.includes('hoa') ||
        nameLower.includes('quả') ||
        nameLower.includes('ngũ quả')
      ) {
        hoaqua.push(checkItem);
      } else if (nameLower.includes('thịt') || nameLower.includes('đồ chín')) {
        thit.push(checkItem);
      } else {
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
    setChecklist((prev) => ({
      ...prev,
      [groupKey]: (prev[groupKey] ?? []).map((it) => ({ ...it, checked: true })),
    }));

  const resetGroup = (groupKey) =>
    setChecklist((prev) => ({
      ...prev,
      [groupKey]: (prev[groupKey] ?? []).map((it) => ({ ...it, checked: false })),
    }));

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
      await API.client.post('/api/public/checklist/save', { checklist });
      Alert.alert('Đồng bộ', 'Đã lưu trạng thái chuẩn bị lên server.');
    } catch (err) {
      console.warn('sync error', err);
      Alert.alert('Lỗi', 'Không thể lưu lên server. Vui lòng đăng nhập hoặc thử lại sau.');
    } finally {
      setSyncing(false);
    }
  };

  const retryImage = () => {
    setImgError(false);
    setImgLoading(true);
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
        <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 120 + 48 }}>
          {loading && (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={ACCENT} />
              <Text style={{ color: '#6b7280', marginTop: 8 }}>Đang tải danh sách chuẩn bị...</Text>
            </View>
          )}
          
          {/* Hiển thị tên ngày lễ đang xem */}
          {festivalTitle && (
            <View style={styles.festivalBanner}>
              <Text style={styles.festivalBannerTitle}>📅 {festivalTitle}</Text>
              <Text style={styles.festivalBannerTitle}>Hướng dẫn thực hành chi tiết</Text>
            </View>
          )}
          
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Ảnh tham khảo</Text>
              <View style={styles.cardActions}>
              </View>
            </View>
            <View style={styles.imageOuter}>
              {(() => {
                // Tìm ảnh phù hợp theo thứ tự ưu tiên
                let customImage = null;
                if (practices && practices.length > 0) {
                  // 1. Ưu tiên practice có title khớp với festivalTitle được chọn
                  let match = null;
                  if (festivalTitle) {
                    match = practices.find(p => {
                      const titleLower = (p.title || '').toLowerCase().trim();
                      const festivalLower = festivalTitle.toLowerCase().trim();
                      return (titleLower === festivalLower || titleLower.includes(festivalLower)) && p.imageUrl;
                    });
                  }
                  
                  // 2. Nếu không tìm thấy, lấy bất kỳ practice nào có imageUrl
                  if (!match) {
                    match = practices.find(p => p.imageUrl);
                  }
                  
                  if (match) customImage = match.imageUrl;
                }
                return (
                  <Image
                    key={`${reloadKey}-${customImage || 'default'}`}
                    source={{ uri: imgError ? FALLBACK_IMAGE : (customImage || SAMPLE_IMAGE) }}
                    style={styles.sampleImage}
                    resizeMode="cover"
                    onLoadStart={() => { setImgLoading(true); }}
                    onLoadEnd={() => setImgLoading(false)}
                    onError={() => { 
                      setImgLoading(false); 
                      // Chỉ set error nếu không phải là ảnh fallback
                      if (!imgError) setImgError(true);
                    }}
                  />
                );
              })()}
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
              items={checklist.dungcu && checklist.dungcu.length > 0 ? checklist.dungcu : cloneChecklist().dungcu}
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
              items={checklist.dole && checklist.dole.length > 0 ? checklist.dole : cloneChecklist().dole}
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
              items={checklist.hoaqua && checklist.hoaqua.length > 0 ? checklist.hoaqua : cloneChecklist().hoaqua}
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
              items={checklist.thit && checklist.thit.length > 0 ? checklist.thit : cloneChecklist().thit}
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
          </View>
          
          {/* Steps / Notes - compact card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Các bước thực hành
            </Text>
            {loading ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={ACCENT} />
                <Text style={{ color: '#6b7280', marginTop: 8 }}>Đang tải hướng dẫn...</Text>
              </View>
            ) : practices.length === 0 ? (
              <View style={{ padding: 20, alignItems: 'center', backgroundColor: '#FEF3C7', borderRadius: 8 }}>
                <Text style={{ fontSize: 32, marginBottom: 8 }}>📋</Text>
                <Text style={{ color: '#92400E', fontWeight: '600', fontSize: 15, textAlign: 'center' }}>
                  {festivalTitle 
                    ? `Chưa có hướng dẫn thực hành cho "${festivalTitle}"` 
                    : 'Chưa có hướng dẫn thực hành nào'}
                </Text>
                <Text style={{ color: '#B45309', fontSize: 13, marginTop: 4, textAlign: 'center' }}>
                  Vui lòng quay lại sau hoặc xem các ngày lễ khác
                </Text>
              </View>
            ) : (
              practices.map((practice, index) => (
                <View key={practice.id} style={{ marginBottom: 24, paddingBottom: 16, borderBottomWidth: index < practices.length - 1 ? 1 : 0, borderBottomColor: '#e5e7eb' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                    <View style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: ACCENT,
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginRight: 10
                    }}>
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{index + 1}</Text>
                    </View>
                    <Text style={[styles.stepTitle, { marginBottom: 0, lineHeight: 20, flex: 1 }]}>{practice.title}</Text>
                  </View>
                  
                  {/* Ảnh đã được hiển thị ở phần ảnh tham khảo phía trên */}
                  <View style={{ paddingHorizontal: 4 }}>
                    <RenderHTML
                      contentWidth={width - 48}
                      source={{ html: practice.content || '<p></p>' }}
                      tagsStyles={{
                        body: { 
                          color: '#374151', 
                          fontSize: 15, 
                          lineHeight: 22,
                          margin: 0, 
                          padding: 0, 
                          textAlign: 'left' 
                        },
                        p: { 
                          marginVertical: 6,
                          lineHeight: 22, 
                          textAlign: 'left' 
                        },
                        li: { marginVertical: 3, lineHeight: 22, textAlign: 'left' },
                        ul: { marginVertical: 6, paddingLeft: 20, textAlign: 'left' },
                        ol: { marginVertical: 6, paddingLeft: 20, textAlign: 'left' },
                        h1: { marginVertical: 10, marginBottom: 8, lineHeight: 24, textAlign: 'left', fontSize: 18, fontWeight: '700' },
                        h2: { marginVertical: 8, marginBottom: 6, lineHeight: 22, textAlign: 'left', fontSize: 16, fontWeight: '700' },
                        h3: { marginVertical: 6, marginBottom: 4, lineHeight: 20, textAlign: 'left', fontSize: 15, fontWeight: '600' },
                        div: { marginVertical: 4, lineHeight: 22, textAlign: 'left' },
                      }}
                    />
                  </View>
                </View>
              ))
            )}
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
  festivalBanner: {
    backgroundColor: '#FFF8F0',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: ACCENT,
  },
  festivalBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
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
  stepTitle: { fontWeight: '700', color: '#0f172a', fontSize: 16 },
  stepDesc: { color: '#6b7280', marginTop: 4 },
});

export default HuongDanThucHanhScreen;