import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Image,
  Dimensions,
  useWindowDimensions,
} from 'react-native';
import { globalStyles } from '../styles/globalStyles';
import Header from '../components/Header';
import Svg, { Rect, Path } from 'react-native-svg';
import RenderHtml from 'react-native-render-html';
import API from '../api';

const { width } = Dimensions.get('window');
const IMAGE_HEIGHT = Math.round((width - 32) * 0.5); // responsive
const BEIGE = '#F5E6D0';
const ACCENT = '#E0163D';
const GOLD = '#FBB03B';

const BookIcon = ({ size = 40, color = ACCENT }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="4" width="18" height="16" rx="2" stroke={color} strokeWidth="1.6" />
    <Path d="M7 8h10M7 12h10" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

const safeParseDate = (v) => {
  if (!v) return null;
  if (v instanceof Date) return v;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const formatGregorianVerbose = (v) => {
  const d = safeParseDate(v);
  if (!d) return '';
  try {
    return d.toLocaleDateString('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return d.toDateString();
  }
};

const HolidayDetailScreen = ({ onBack, onNavigate, holidayId }) => {
  const [holiday, setHoliday] = useState(null);
  const [loading, setLoading] = useState(true);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { width: contentWidth } = useWindowDimensions();

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        if (holidayId) {
          const data = await API.getFestivalById(holidayId);
          if (mounted && data) setHoliday(data);
        } else {
          const all = await API.getFestivals();
          if (mounted && Array.isArray(all) && all.length) setHoliday(all[0]);
        }
      } catch (err) {
        console.warn('holiday detail load failed', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [holidayId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={ACCENT} />
      </SafeAreaView>
    );
  }

  if (!holiday) {
    return (
      <SafeAreaView style={styles.center}>
        <Text>Không tìm thấy thông tin ngày lễ.</Text>
      </SafeAreaView>
    );
  }

  const title = holiday.title || holiday.name || '';
  
  // Auto-detect category from title since API doesn't provide it
  let category = (holiday.category || '').toLowerCase();
  if (!category || category.trim() === '') {
    const titleLower = title.toLowerCase();
    if (titleLower.includes('tết') || titleLower.includes('nguyên đán') || 
        titleLower.includes('giao thừa') || titleLower.includes('mùng 1')) {
      category = 'tết';
    } else if (titleLower.includes('vu lan')) {
      category = 'vu lan';
    } else if (titleLower.includes('rằm')) {
      category = 'rằm';
    } else if (titleLower.includes('thanh minh')) {
      category = 'thanh minh';
    }
  }
  
  console.log('[HolidayDetailScreen] Holiday data:', { title, category, rawCategory: holiday.category });
  const greg = formatGregorianVerbose(holiday.date || holiday.formattedDate);
  const lunar = holiday.lunarDate || holiday.lunar || holiday.raw?.lunarDate || '';

  // ensure stable imageUri and fallback image
  const FALLBACK_IMAGE = 'https://via.placeholder.com/800x400?text=No+Image';
  const imageUri = holiday.image || holiday.cover || holiday.raw?.image || FALLBACK_IMAGE;

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={BEIGE} />
      <SafeAreaView style={[styles.safeArea, { backgroundColor: BEIGE }]}>
        <Header onAccountPress={() => onNavigate('account')} onSearchPress={() => onNavigate('search')} />

        <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
          {/* Image header with loading and error states */}
          <View style={styles.imageWrap}>
            <Image
              source={{ uri: imgError ? FALLBACK_IMAGE : imageUri }}
              style={styles.headerImage}
              resizeMode="cover"
              onLoadStart={() => {
                // only set loading true; DON'T reset imgError here.
                setImgLoading(true);
              }}
              onLoadEnd={() => setImgLoading(false)}
              onError={() => {
                // if the network image errors, set error flag so we show fallback and stop retrying original
                setImgLoading(false);
                setImgError(true);
              }}
            />
            {imgLoading && (
              <View style={styles.imageLoader}>
                <ActivityIndicator size="small" color="#fff" />
              </View>
            )}

            <TouchableOpacity onPress={onBack} style={styles.imageBack}>
              <Text style={styles.backIcon}>←</Text>
            </TouchableOpacity>

            {/* Title overlay */}
            <View style={styles.titleOverlay}>
              <Text style={styles.titleText} numberOfLines={2}>{title}</Text>
              <View style={styles.dateRow}>
                {greg ? <Text style={styles.gregText}>{greg}</Text> : null}
                {lunar ? <Text style={styles.lunarText}>  ·  {lunar}</Text> : null}
              </View>
            </View>
          </View>

          {/* Content */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <BookIcon color={GOLD} />
              <Text style={styles.sectionTitle}>Ý nghĩa</Text>
            </View>
            {holiday.description && holiday.description.trim().startsWith('<') ? (
              <RenderHtml
                contentWidth={contentWidth - 64}
                source={{ html: holiday.description }}
                tagsStyles={{
                  p: { 
                    fontSize: 15, 
                    color: '#374151', 
                    lineHeight: 18,
                    marginBottom: 6,
                  },
                  h1: { 
                    fontSize: 20, 
                    fontWeight: '700', 
                    color: '#111827',
                    marginBottom: 6,
                  },
                  h2: { 
                    fontSize: 18, 
                    fontWeight: '700', 
                    color: '#111827',
                    marginBottom: 4,
                  },
                  h3: { 
                    fontSize: 16, 
                    fontWeight: '600', 
                    color: '#374151',
                    marginBottom: 2,
                  },
                  ul: { 
                    marginBottom: 6,
                  },
                  ol: { 
                    marginBottom: 6,
                  },
                  li: { 
                    fontSize: 15, 
                    color: '#374151',
                    lineHeight: 18,
                    marginBottom: 2,
                  },
                  strong: { 
                    fontWeight: '700',
                    color: '#111827',
                  },
                  em: { 
                    fontStyle: 'italic',
                    color: '#6b7280',
                  },
                  a: {
                    color: ACCENT,
                    textDecorationLine: 'underline',
                  },
                }}
                baseStyle={{
                  fontSize: 15,
                  color: '#374151',
                  lineHeight: 18,
                }}
              />
            ) : (
              <Text style={styles.description}>
                {holiday.description || `${title} là ngày lễ quan trọng.`}
              </Text>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Chuẩn bị</Text>
            {(holiday.checklist && holiday.checklist.length) ? (
              holiday.checklist.map((it, idx) => (
                <View key={idx} style={styles.checklistItem}>
                  <View style={styles.checkBoxSmall}><Text style={styles.checkMark}>✓</Text></View>
                  <Text style={styles.checklistText}>{it}</Text>
                </View>
              ))
            ) : (
              <>
                <View style={styles.checklistItem}><View style={styles.checkBoxSmall}><Text style={styles.checkMark}>✓</Text></View><Text style={styles.checklistText}>Dọn dẹp nhà cửa</Text></View>
                <View style={styles.checklistItem}><View style={styles.checkBoxSmall}><Text style={styles.checkMark}>✓</Text></View><Text style={styles.checklistText}>Chuẩn bị mâm ngũ quả</Text></View>
              </>
            )}

            <TouchableOpacity style={styles.nextButton} onPress={() => onNavigate('huongdanthuchhanh', {
              festivalTitle: holiday?.title,
              festivalType: holiday?.category
            })}>
              <Text style={styles.nextButtonText}>Xem hướng dẫn thực hành</Text>
              <Text style={styles.nextButtonIcon}>→</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Lời khấn mẫu</Text>
            <View style={styles.templateCard}>
              <View style={styles.templateLeft}>
                <View style={styles.templateIcon}><BookIcon color={ACCENT} /></View>
              </View>
              <View style={styles.templateInfo}>
                <Text style={styles.templateTitle}>Mẫu lời khấn tiêu biểu</Text>
                <Text style={styles.templateOccasion}>Dành cho {title}</Text>
              </View>
              <TouchableOpacity style={styles.readButton} onPress={() => {
                console.log('[HolidayDetailScreen] Navigate to huongdanloikhan with categoryFilter:', category);
                onNavigate('huongdanloikhan', { categoryFilter: category });
              }}>
                <Text style={styles.readButtonText}>Xem</Text>
              </TouchableOpacity>
            </View>
          </View>


        </ScrollView>
      </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F8F7F6' },

  imageWrap: {
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#e5e7eb',
  },
  headerImage: {
    width: '100%',
    height: IMAGE_HEIGHT,
    backgroundColor: '#e5e7eb',
  },
  imageLoader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: IMAGE_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  imageBack: {
    position: 'absolute',
    left: 12,
    top: 12,
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 20,
  },
  backIcon: { fontSize: 20, color: '#111827' },

  titleOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    backgroundColor: 'rgba(0,0,0,0.32)',
    padding: 12,
    borderRadius: 8,
  },
  titleText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  dateRow: { flexDirection: 'row', marginTop: 6, alignItems: 'center' },
  gregText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  lunarText: { color: '#fff', fontSize: 12, opacity: 0.9 },

  section: { padding: 16, backgroundColor: '#fff', marginTop: 8, marginHorizontal: 12, borderRadius: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  description: { fontSize: 15, color: '#374151', lineHeight: 22 },
  checklistItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  checkBoxSmall: { width: 28, height: 28, borderRadius: 6, backgroundColor: '#eef2f7', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  checkMark: { color: ACCENT, fontWeight: '700' },
  checklistText: { fontSize: 15, color: '#374151' },

  nextButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: ACCENT, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, marginTop: 12 },
  nextButtonText: { color: '#fff', fontSize: 15, fontWeight: '700', marginRight: 8 },
  nextButtonIcon: { color: '#fff', fontSize: 18 },

  templateCard: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: '#F9F7F5', borderRadius: 12 },
  templateLeft: { marginRight: 12 },
  templateIcon: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
  templateInfo: { flex: 1 },
  templateTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  templateOccasion: { fontSize: 12, color: '#6b7280' },
  readButton: { backgroundColor: GOLD, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  readButtonText: { color: '#fff', fontWeight: '700' },

  storeCard: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: '#F9F7F5', borderRadius: 12 },
  storeImage: { width: 56, height: 56, backgroundColor: '#fff', borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { fontSize: 20, color: ACCENT, fontWeight: '800' },
  storeInfo: { flex: 1 },
  storeName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  storeDistance: { fontSize: 12, color: '#6b7280' },
  storeRating: { fontSize: 12, color: GOLD },
  directionButton: { backgroundColor: ACCENT, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  directionText: { color: '#fff', fontWeight: '700' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});

export default HolidayDetailScreen;