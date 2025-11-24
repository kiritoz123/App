import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Image,
  Switch,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  ImageBackground,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { globalStyles } from '../styles/globalStyles';
import Header from '../components/Header';
import VideoEmbed from '../components/VideoEmbed';
import NotificationPopup from '../components/NotificationPopup';
import API from '../api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const H_PADDING = 16;
const SLIDE_WIDTH = SCREEN_WIDTH - H_PADDING * 2;
const SLIDE_HEIGHT = Math.round(SLIDE_WIDTH * 0.44);

const BEIGE = '#F5E6D0';
const PRIMARY = '#7F1313';
const GOLD = '#FBB03B';

const FALLBACK_BANNERS = [
  {
    id: 'b1',
    title: 'Chúc mừng năm mới 2025',
    subtitle: 'Kính chúc quý đạo hữu một năm an khang',
    image: 'https://images.unsplash.com/photo-1542736667-069246bdbc76?q=80&w=1200',
  },
  {
    id: 'b2',
    title: 'Vu Lan - Lễ báo hiếu',
    subtitle: 'Tìm hiểu ý nghĩa và nghi thức',
    image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?q=80&w=1200',
  },
];

const FALLBACK_HOLIDAYS = [
  {
    id: 1,
    title: 'Tết Nguyên Đán',
    date: new Date().toISOString(),
    lunarDate: '1/1 ÂL',
    image:
      'https://external-content.duckduckgo.com/iu/?u=https%3A%2F%2Fmedia.loveitopcdn.com%2F1635%2Fhinh-anh-chuc-tet.jpg&f=1&nofb=1',
    color: ['#ef4444', '#ec4899'],
  },
  {
    id: 2,
    title: 'Vu Lan',
    date: new Date().toISOString(),
    lunarDate: '15/7 ÂL',
    image:
      'https://external-content.duckduckgo.com/iu/?u=https%3A%2F%2Ftourtrungquoc.vn%2Fwp-content%2Fuploads%2F2021%2F08%2Ftet-thanh-minh-3.jpg&f=1&nofb=1',
    color: ['#10b981', '#14b8a6'],
  },
];

const safeParseDate = (v) => {
  if (!v) return null;
  try {
    if (v instanceof Date) return v;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  } catch {
    return null;
  }
};

const formatGregorian = (v) => {
  const d = safeParseDate(v);
  if (!d) return v || '';
  try {
    return d.toLocaleDateString('vi-VN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return d.toDateString();
  }
};

const DateBlock = ({ gregorian, lunar }) => (
  <View style={localStyles.dateBlock}>
    {gregorian ? <Text style={localStyles.gregorianText}>{gregorian}</Text> : null}
    {lunar ? <Text style={localStyles.lunarText}>Âm lịch: {lunar}</Text> : null}
  </View>
);

const BannerSlider = ({ banners }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (!banners || banners.length <= 1) return undefined;
    const interval = setInterval(() => {
      const next = (currentIndex + 1) % banners.length;
      setCurrentIndex(next);
      scrollRef.current?.scrollTo({ x: next * SLIDE_WIDTH, animated: false });
    }, 3000);

    return () => clearInterval(interval);
  }, [currentIndex, banners]);

  return (
    <View style={{ width: SLIDE_WIDTH, alignSelf: 'center' }}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center' }}
        onMomentumScrollEnd={(e) => {
          const index = Math.round(e.nativeEvent.contentOffset.x / SLIDE_WIDTH);
          setCurrentIndex(index);
        }}
      >
        {banners.map((b) => (
          <TouchableOpacity key={b.id} activeOpacity={0.9} style={localStyles.slideWrap}>
            <ImageBackground
              source={{ uri: b.image }}
              style={localStyles.slideImage}
              imageStyle={localStyles.slideImageStyle}
              resizeMode="contain"
            >
              <View style={localStyles.slideOverlay} />
              <View style={localStyles.slideTextWrap}>
                <Text style={localStyles.slideTitle} numberOfLines={2}>{b.title}</Text>
                {b.subtitle ? <Text style={localStyles.slideSubtitle} numberOfLines={2}>{b.subtitle}</Text> : null}
              </View>
            </ImageBackground>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={localStyles.dots}>
        {banners.map((_, i) => (
          <View
            key={i}
            style={[
              localStyles.dot,
              { width: i === currentIndex ? 18 : 8, opacity: i === currentIndex ? 1 : 0.4 }
            ]}
          />
        ))}
      </View>
    </View>
  );
};

const NOTIF_SHOWN_KEY = 'ThongTinScreen:notificationShown:v1';

const ThongTinScreen = ({ onNavigate }) => {
  const [showVideoInline, setShowVideoInline] = useState(false);
  const [notifVisible, setNotifVisible] = useState(false);
  const [banners, setBanners] = useState(FALLBACK_BANNERS);
  const [holidays, setHolidays] = useState(FALLBACK_HOLIDAYS);
  const [prayers, setPrayers] = useState([]);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const checkAndShow = async () => {
      try {
        const shown = await AsyncStorage.getItem(NOTIF_SHOWN_KEY);
        if (!shown && active && isMountedRef.current) {
          setTimeout(async () => {
            if (!active || !isMountedRef.current) return;
            setNotifVisible(true);
            try {
              await AsyncStorage.setItem(NOTIF_SHOWN_KEY, '1');
            } catch (e) {
              console.warn('AsyncStorage set error', e);
            }
          }, 700);
        }
      } catch (e) {
        console.warn('AsyncStorage get error', e);
      }
    };
    checkAndShow();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const [b, f, p, s] = await Promise.all([
          API.getBanners().catch(() => []),
          API.getFestivals().catch(() => []),
          API.getPrayerTemplates().catch(() => []),
          API.getShops().catch(() => []),
        ]);
        if (!mounted) return;

        if (Array.isArray(b) && b.length) {
          const mapped = b.map((x: any, i: number) => ({
            id: x.id?.toString?.() || String(Math.random()),
            title: x.title || x.name || '',
            subtitle: x.subtitle || '',
            image: x.image || x.cover || FALLBACK_BANNERS[i % FALLBACK_BANNERS.length].image,
          }));
          setBanners(mapped);
        } else {
          setBanners(FALLBACK_BANNERS);
        }

        if (Array.isArray(f) && f.length) {
          const mappedH = f.map((h: any, i: number) => {
            const title = h.title || h.name || '';
            // Auto-detect category from title
            let category = h.category || '';
            if (!category) {
              const titleLower = title.toLowerCase();
              if (titleLower.includes('tết') || titleLower.includes('nguyên đán')) {
                category = 'tết';
              } else if (titleLower.includes('vu lan')) {
                category = 'vu lan';
              } else if (titleLower.includes('rằm')) {
                category = 'rằm';
              } else if (titleLower.includes('thanh minh')) {
                category = 'thanh minh';
              }
            }
            
            return {
              id: h.id ?? i,
              title,
              date: h.date || h.formattedDate || new Date().toISOString(),
              lunarDate: h.lunarDate || h.lunar || '',
              category,
              image: h.image || h.cover || FALLBACK_HOLIDAYS[i % FALLBACK_HOLIDAYS.length].image,
              color: h.color || FALLBACK_HOLIDAYS[i % FALLBACK_HOLIDAYS.length].color,
              raw: h,
            };
          });
          console.log('[ThongTinScreen] Mapped holidays with categories:', mappedH.map(h => ({ title: h.title, category: h.category })));
          setHolidays(mappedH);
        } else {
          setHolidays(FALLBACK_HOLIDAYS);
        }

        if (Array.isArray(p) && p.length) {
          const mappedP = p.map((prayer: any) => ({
            id: prayer.id ?? prayer._id,
            title: prayer.title || prayer.name || '',
            category: prayer.category || '',
            price: prayer.price ?? 0,
            content: prayer.content || '',
          }));
          setPrayers(mappedP);
        }

        // Load and sort shops by rating (highest first)
        if (Array.isArray(s) && s.length) {
          const sortedShops = s.sort((a: any, b: any) => {
            const ratingA = Number(a.rating) || 0;
            const ratingB = Number(b.rating) || 0;
            return ratingB - ratingA; // Descending order
          });
          setShops(sortedShops.slice(0, 4)); // Show top 4 shops
        }
      } catch (e) {
        console.warn('Load banners/festivals/prayers/shops error:', e);
        setBanners(FALLBACK_BANNERS);
        setHolidays(FALLBACK_HOLIDAYS);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={globalStyles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={BEIGE} />
        <Header
          onAccountPress={() => onNavigate && onNavigate('account')}
          onSearchPress={(q?: string) => {
            // nếu có từ khóa thì điều hướng tới HuongDanLoiKhanScreen với query param
            if (q && q.trim().length > 0) {
              onNavigate && onNavigate('huongdanloikhan', { query: q.trim() });
            } else {
              // nếu không có từ khóa, điều hướng tới huongdanloikhan rỗng (hoặc màn tìm chung nếu bạn muốn)
              onNavigate && onNavigate('huongdanloikhan', { query: '' });
            }
          }}
        />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={BEIGE} />
      {/* CHỈ 1 HEADER DUY NHẤT */}
      <Header
        onAccountPress={() => onNavigate && onNavigate('account')}
        onSearchPress={(q?: string) => {
          // Khi người dùng submit tìm từ Header ở màn Thông tin,
          // điều hướng tới màn HuongDanLoiKhan và truyền param { query: '...' }.
          const trimmed = typeof q === 'string' ? q.trim() : '';
          onNavigate && onNavigate('huongdanloikhan', { query: trimmed });
        }}
      />
      
      <ScrollView style={globalStyles.scrollContainer}>
        <View style={[globalStyles.sectionHeader, { marginTop: 6 }]}>
          <View style={[globalStyles.sectionIndicator, { backgroundColor: PRIMARY }]} />
          <Text style={globalStyles.sectionTitle}>Tin nổi bật</Text>
        </View>

        <BannerSlider banners={banners} />

        <View style={[globalStyles.sectionHeader, { marginTop: 24 }]}>
          <View style={[globalStyles.sectionIndicator, { backgroundColor: PRIMARY }]} />
          <Text style={globalStyles.sectionTitle}>Ngày lễ sắp tới</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
          {holidays.map(holiday => {
            const title = holiday.title;
            const greg = formatGregorian(holiday.date);
            const lunar = holiday.lunarDate || '';
            return (
              <TouchableOpacity key={holiday.id} activeOpacity={0.92} style={localStyles.holidayCard} onPress={() => onNavigate('holidaydetail', { holidayId: holiday.id })}>
                <View style={localStyles.holidayImageWrap}>
                  {holiday.image ? (
                    <Image
                      source={{ uri: holiday.image }}
                      style={localStyles.holidayImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={localStyles.holidayPlaceholder}>
                      <Text style={localStyles.holidayPlaceholderText}>{title}</Text>
                    </View>
                  )}
                </View>

                <View style={localStyles.holidayBody}>
                  <Text style={localStyles.holidayTitle} numberOfLines={2}>{title}</Text>
                  <DateBlock gregorian={greg} lunar={lunar} />
                  <Text style={localStyles.linkText}>Xem chi tiết</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={[globalStyles.sectionHeader, { marginTop: 24 }]}>
          <View style={[globalStyles.sectionIndicator, { backgroundColor: PRIMARY }]} />
          <Text style={globalStyles.sectionTitle}>Văn khấn mẫu</Text>
          <TouchableOpacity 
            style={{ marginLeft: 'auto', paddingHorizontal: 12, paddingVertical: 6 }}
            onPress={() => onNavigate && onNavigate('huongdanloikhan')}
          >
            <Text style={{ color: PRIMARY, fontWeight: '600', fontSize: 13 }}>Xem tất cả →</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
          {prayers.length > 0 ? (
            prayers.slice(0, 3).map((prayer) => (
              <TouchableOpacity 
                key={prayer.id}
                activeOpacity={0.92} 
                style={localStyles.prayerCard}
                onPress={() => onNavigate && onNavigate('huongdanloikhan', { query: prayer.category || prayer.title })}
              >
                <View style={localStyles.prayerIconWrap}>
                  <Text style={localStyles.prayerIcon}>
                    {prayer.category?.toLowerCase().includes('tết') ? '📿' : 
                     prayer.category?.toLowerCase().includes('rằm') ? '🙏' : '📖'}
                  </Text>
                </View>
                <View style={localStyles.prayerBody}>
                  <Text style={localStyles.prayerTitle} numberOfLines={2}>{prayer.title}</Text>
                  <Text style={localStyles.prayerOccasion}>{prayer.category}</Text>
                  {prayer.price > 0 && <Text style={localStyles.prayerPrice}>{prayer.price} coin</Text>}
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <>
              <TouchableOpacity 
                activeOpacity={0.92} 
                style={localStyles.prayerCard}
                onPress={() => onNavigate && onNavigate('huongdanloikhan', { query: 'Tết' })}
              >
                <View style={localStyles.prayerIconWrap}>
                  <Text style={localStyles.prayerIcon}>📿</Text>
                </View>
                <View style={localStyles.prayerBody}>
                  <Text style={localStyles.prayerTitle} numberOfLines={2}>Lời khấn Tết Nguyên Đán</Text>
                  <Text style={localStyles.prayerOccasion}>Dành cho ngày Tết</Text>
                  <Text style={localStyles.prayerPrice}>10 coin</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity 
                activeOpacity={0.92} 
                style={localStyles.prayerCard}
                onPress={() => onNavigate && onNavigate('huongdanloikhan', { query: 'Rằm' })}
              >
                <View style={localStyles.prayerIconWrap}>
                  <Text style={localStyles.prayerIcon}>🙏</Text>
                </View>
                <View style={localStyles.prayerBody}>
                  <Text style={localStyles.prayerTitle} numberOfLines={2}>Lời khấn cúng rằm</Text>
                  <Text style={localStyles.prayerOccasion}>Cúng rằm hàng tháng</Text>
                  <Text style={localStyles.prayerPrice}>6 coin</Text>
                </View>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>

        <View style={[globalStyles.sectionHeader, { marginTop: 24 }]}>
          <View style={[globalStyles.sectionIndicator, { backgroundColor: GOLD }]} />
          <Text style={globalStyles.sectionTitle}>Đề xuất nhà cung cấp</Text>
          <TouchableOpacity 
            style={{ marginLeft: 'auto', paddingHorizontal: 12, paddingVertical: 6 }}
            onPress={() => onNavigate && onNavigate('dexuatnhabanhang')}
          >
            <Text style={{ color: GOLD, fontWeight: '600', fontSize: 13 }}>Xem tất cả →</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
          {shops.length > 0 ? (
            shops.map((shop: any) => {
              const rating = shop.rating ? Number(shop.rating) : 5.0;
              return (
                <TouchableOpacity 
                  key={shop.id}
                  activeOpacity={0.92} 
                  style={localStyles.storeCard}
                  onPress={() => onNavigate && onNavigate('dexuatnhabanhang')}
                >
                  <Image 
                    source={{ uri: shop.logo || 'https://via.placeholder.com/400x400?text=Shop' }}
                    style={localStyles.storeImage}
                    resizeMode="cover"
                  />
                  <View style={localStyles.storeBody}>
                    <Text style={localStyles.storeTitle} numberOfLines={1}>{shop.name}</Text>
                    <Text style={localStyles.storeAddress} numberOfLines={2}>{shop.address}</Text>
                    <Text style={localStyles.storeNote}>⭐ {rating.toFixed(1)} • {shop.owner}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <>
              <TouchableOpacity 
                activeOpacity={0.92} 
                style={localStyles.storeCard}
                onPress={() => onNavigate && onNavigate('dexuatnhabanhang')}
              >
                <Image 
                  source={{ uri: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?q=80&w=400' }}
                  style={localStyles.storeImage}
                  resizeMode="cover"
                />
                <View style={localStyles.storeBody}>
                  <Text style={localStyles.storeTitle} numberOfLines={1}>Cửa hàng Lễ Tâm</Text>
                  <Text style={localStyles.storeAddress} numberOfLines={2}>123 Hoàng Quốc Việt, Hà Nội</Text>
                  <Text style={localStyles.storeNote}>⭐ Uy tín - giao hàng toàn quốc</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity 
                activeOpacity={0.92} 
                style={localStyles.storeCard}
                onPress={() => onNavigate && onNavigate('dexuatnhabanhang')}
              >
                <Image 
                  source={{ uri: 'https://images.unsplash.com/photo-1601372112438-0b8d9a0bf8ad?q=80&w=400' }}
                  style={localStyles.storeImage}
                  resizeMode="cover"
                />
                <View style={localStyles.storeBody}>
                  <Text style={localStyles.storeTitle} numberOfLines={1}>Nhà bán Tâm An</Text>
                  <Text style={localStyles.storeAddress} numberOfLines={2}>45 Trần Phú, TP. Hồ Chí Minh</Text>
                  <Text style={localStyles.storeNote}>🎁 Đặt trước giảm 10%</Text>
                </View>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>

        <View style={[globalStyles.sectionHeader, { marginTop: 24 }]}>
          <View style={[globalStyles.sectionIndicator, { backgroundColor: GOLD }]} />
          <Text style={globalStyles.sectionTitle}>Khám phá thêm</Text>

          <View style={{ marginLeft: 12, marginTop: 2, flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ color: '#374151', fontWeight: '600', marginRight: 8 }}>Video trong trang</Text>
            <Switch value={showVideoInline} onValueChange={setShowVideoInline} trackColor={{ false: '#ddd', true: GOLD }} thumbColor={showVideoInline ? '#fff' : '#fff'} />
          </View>
        </View>

        <View style={globalStyles.videoCard}>
          {showVideoInline ? (
            <VideoEmbed url="https://www.youtube.com/embed/0C3X9ZFXi6s" height={220} />
          ) : (
            <View style={[globalStyles.videoThumbnail, { height: 160, justifyContent: 'center', alignItems: 'center' }]}>
              <TouchableOpacity style={{ backgroundColor: PRIMARY, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 }} onPress={() => setShowVideoInline(true)}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Bật video</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={globalStyles.videoInfo}>
            <Text style={globalStyles.videoTitle}>Tìm hiểu về các ngày lễ</Text>
            <Text style={globalStyles.videoDesc}>Khám phá ý nghĩa và cách chuẩn bị cho từng ngày lễ quan trọng</Text>
          </View>
        </View>

        {/* Utility Grid */}
        <View style={[globalStyles.sectionHeader, { marginTop: 24 }]}>
          <View style={[globalStyles.sectionIndicator, { backgroundColor: GOLD }]} />
          <Text style={globalStyles.sectionTitle}>Tiện ích</Text>
        </View>
        
        <View style={localStyles.utilityGrid}>
          <TouchableOpacity style={localStyles.utilityItem} onPress={() => onNavigate && onNavigate('dexuatnhabanhang')}>
            <View style={[localStyles.utilityIcon, { backgroundColor: '#DBEAFE' }]}>
              <Text style={localStyles.utilityEmoji}>🏪</Text>
            </View>
            <Text style={localStyles.utilityLabel}>Mua Sắm</Text>
          </TouchableOpacity>

          <TouchableOpacity style={localStyles.utilityItem} onPress={() => onNavigate && onNavigate('timthaycung')}>
            <View style={[localStyles.utilityIcon, { backgroundColor: '#FCE7F3' }]}>
              <Text style={localStyles.utilityEmoji}>☯️</Text>
            </View>
            <Text style={localStyles.utilityLabel}>Tìm Thầy</Text>
          </TouchableOpacity>

          <TouchableOpacity style={localStyles.utilityItem} onPress={() => onNavigate && onNavigate('topup')}>
            <View style={[localStyles.utilityIcon, { backgroundColor: '#D1FAE5' }]}>
              <Text style={localStyles.utilityEmoji}>💰</Text>
            </View>
            <Text style={localStyles.utilityLabel}>Nạp Coin</Text>
          </TouchableOpacity>
        </View>

        <View style={{ paddingHorizontal: 4, marginTop: 8 }}>
          <TouchableOpacity onPress={() => setNotifVisible(true)} style={{ backgroundColor: PRIMARY, paddingVertical: 10, borderRadius: 12, alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Hiển thị thông báo mẫu</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      <NotificationPopup
        visible={notifVisible}
        title="Tin mới: Hướng dẫn chuẩn bị Tết"
        message="Bài viết mới đã được đăng — Xem ngay hướng dẫn chuẩn bị mâm cúng và nghi thức."
        onClose={() => setNotifVisible(false)}
        onView={() => {
          setNotifVisible(false);
          onNavigate('blogdetail', { id: 'new-tet-guide' });
        }}
      />
    </SafeAreaView>
  );
};

const localStyles = StyleSheet.create({
  slideWrap: {
    width: SLIDE_WIDTH,
    height: SLIDE_HEIGHT,
    marginRight: 12,
    borderRadius: 14,
    overflow: 'hidden',
  },
  slideImage: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  slideImageStyle: {
    borderRadius: 14,
  },
  slideOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.24)',
  },
  slideTextWrap: {
    padding: 16,
  },
  slideTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  slideSubtitle: {
    color: '#fff',
    fontSize: 13,
    opacity: 0.95,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
  },
  dot: {
    height: 8,
    borderRadius: 6,
    backgroundColor: PRIMARY,
    marginHorizontal: 4,
  },

  holidayCard: {
    width: 160,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    marginRight: 8,
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.06, shadowRadius: 12 },
      android: { elevation: 2 },
    }),
  },
  holidayImageWrap: {
    width: '100%',
    height: 110,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#eee',
    marginBottom: 8,
  },
  holidayImage: {
    width: '100%',
    height: '100%',
  },
  holidayPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#cfcfcf' },
  holidayPlaceholderText: { color: '#fff', fontWeight: '800', opacity: 0.9 },

  holidayBody: { paddingHorizontal: 2 },
  holidayTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  dateBlock: { marginTop: 6 },
  gregorianText: { fontSize: 13, color: '#374151', fontWeight: '600' },
  lunarText: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  linkText: { color: PRIMARY, marginTop: 8, fontWeight: '700', fontSize: 13, textAlign: 'left' },

  // Utility Grid
  utilityGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  utilityItem: {
    alignItems: 'center',
    flex: 1,
  },
  utilityIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4 },
      android: { elevation: 3 },
    }),
  },
  utilityEmoji: {
    fontSize: 32,
  },
  utilityLabel: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '500',
    textAlign: 'center',
  },

  // Prayer cards
  prayerCard: {
    width: 180,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    marginRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  prayerIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFF8F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  prayerIcon: { fontSize: 24 },
  prayerBody: { flex: 1 },
  prayerTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  prayerOccasion: { fontSize: 11, color: '#6b7280', marginTop: 2 },
  prayerPrice: { fontSize: 13, fontWeight: '700', color: GOLD, marginTop: 4 },

  // Store cards
  storeCard: {
    width: 240,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    marginRight: 12,
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  storeImage: {
    width: '100%',
    height: 120,
    borderRadius: 10,
    backgroundColor: '#eee',
    marginBottom: 8,
  },
  storeBody: { paddingHorizontal: 4 },
  storeTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  storeAddress: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  storeNote: { fontSize: 12, color: PRIMARY, marginTop: 6, fontWeight: '600' },
});

export default ThongTinScreen;