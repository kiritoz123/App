import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ImageBackground,
  Image,
  Modal,
  Dimensions,
  StyleSheet,
  ActivityIndicator,
  Linking,
  useWindowDimensions,
} from 'react-native';
import RenderHtml from 'react-native-render-html';
import { globalStyles } from '../styles/globalStyles';
import Header from '../components/Header';
import Svg, { Rect, Path } from 'react-native-svg';
import API from '../api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const BEIGE = '#F5E6D0';
const PRIMARY = '#7F1313'; // brand color requested
const ACCENT = PRIMARY;
const GOLD = '#FBB03B';
const MUTED = '#6b7280';

const BookIcon = ({ size = 44, color = ACCENT }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="4" width="18" height="16" rx="2" stroke={color} strokeWidth="1.6" />
    <Path d="M7 8h10M7 12h10" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

function hexToRgba(hex: string, alpha = 1) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const bigint = parseInt(full, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function stripHtml(html?: string) {
  if (!html) return '';
  return html.replace(/<\/?[^>]+(>|$)/g, '').replace(/\s+/g, ' ').trim();
}

function shortExcerpt(text: string, max = 140) {
  if (!text) return '';
  const t = text.length > max ? text.slice(0, max).trim() + '…' : text;
  return t;
}

const BlogScreen: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [selectedBlog, setSelectedBlog] = useState<any | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [blogs, setBlogs] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const { width } = useWindowDimensions();

  const categories = ['Tất cả', 'Tin tức', 'Hướng dẫn', 'Chia sẻ', 'Sự kiện', 'Ngày lễ'];

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        // API.getBlogs() should GET /api/public/blogs and return the array of blogs
        const data = await API.getBlogs();
        // If your API returns { data: [...] } change accordingly:
        // const arr = Array.isArray(data) ? data : data.data || [];
        const arr = Array.isArray(data) ? data : (data && Array.isArray((data as any).data) ? (data as any).data : []);
        const mapped = arr.map((b: any) => {
          const rawContent = b.content || '';
          const plain = stripHtml(rawContent);
          // If slug is an URL it's probably an image (based on your sample). If not, no image.
          const maybeImage = typeof b.slug === 'string' && /^https?:\/\//.test(b.slug) ? b.slug : undefined;
          return {
            id: b.id,
            title: b.title,
            image: maybeImage,
            category: b.category || 'Tin tức',
            date: b.createdAt ? new Date(b.createdAt).toLocaleDateString('vi-VN') : '',
            excerpt: shortExcerpt(plain, 140),
            full: plain,
            htmlContent: rawContent, // Keep original HTML content
            raw: b,
          };
        });
        if (mounted) setBlogs(mapped);
      } catch (e: any) {
        console.warn('Failed to load blogs', e);
        if (mounted) setError('Không thể tải bài viết. Vui lòng thử lại.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const visibleBlogs = blogs.filter(b => selectedCategory === 'Tất cả' ? true : b.category === selectedCategory);

  const openDetail = (b: any) => {
    setSelectedBlog(b);
    setModalVisible(true);
  };

  const openExternal = async (b: any) => {
    // If raw.slug points to the full article or external URL, open it. Otherwise do nothing.
    const url = b?.raw?.slug;
    if (typeof url === 'string' && /^https?:\/\//.test(url)) {
      const supported = await Linking.canOpenURL(url);
      if (supported) Linking.openURL(url);
    }
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={BEIGE} />
      <SafeAreaView style={[globalStyles.container, { backgroundColor: BEIGE }]}>
        <Header onAccountPress={() => console.log('Account pressed')} onSearchPress={() => console.log('Search pressed')} />

        {loading ? (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={PRIMARY} />
            <Text style={{ marginTop: 12, color: MUTED }}>Đang tải bài viết...</Text>
          </View>
        ) : error ? (
          <View style={{ padding: 16 }}>
            <Text style={{ color: 'red' }}>{error}</Text>
          </View>
        ) : null}

        {/* Large banner / hero using first blog (full-bleed within padding) */}
        {blogs.length > 0 && (
          <View style={localStyles.heroWrap}>
            <ImageBackground
              source={{ uri: blogs[0].image || 'https://via.placeholder.com/800x400?text=Blog' }}
              style={localStyles.heroImage}
              imageStyle={localStyles.heroImageStyle}
              resizeMode="cover"
            >
              <View style={localStyles.heroOverlay} />
              <View style={localStyles.heroTextWrap}>
                <Text style={localStyles.heroCategory}>{blogs[0].category}</Text>
                <Text style={localStyles.heroTitle} numberOfLines={2}>{blogs[0].title}</Text>
                <Text style={localStyles.heroDate}>{blogs[0].date}</Text>
              </View>
            </ImageBackground>
          </View>
        )}

        {/* categories */}
        <View style={globalStyles.categories}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }}>
            {categories.map((cat: string, i: number) => (
              <TouchableOpacity
                key={i}
                style={[
                  globalStyles.categoryButton,
                  selectedCategory === cat ? { backgroundColor: PRIMARY } : { backgroundColor: '#fff' },
                  { marginRight: 10 },
                ]}
                onPress={() => setSelectedCategory(cat)}
                activeOpacity={0.85}
              >
                <Text style={[globalStyles.categoryText, selectedCategory === cat ? { color: '#fff' } : { color: PRIMARY }]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <ScrollView style={globalStyles.content} contentContainerStyle={{ paddingBottom: 28 }}>
          {visibleBlogs.map((blog: any) => (
            <TouchableOpacity
              key={blog.id}
              style={[globalStyles.blogCard, { backgroundColor: '#fff' }]}
              activeOpacity={0.9}
              onPress={() => openDetail(blog)}
            >
              <View style={localStyles.cardContent}>
                <View style={[localStyles.left, { backgroundColor: hexToRgba(PRIMARY, 0.04) }]}>
                  {blog.image ? (
                    <Image source={{ uri: blog.image }} style={localStyles.thumb} resizeMode="cover" />
                  ) : (
                    <View style={localStyles.bookWrap}><BookIcon color={PRIMARY} /></View>
                  )}
                  <View style={[localStyles.categoryPill, { backgroundColor: hexToRgba(PRIMARY, 0.08) }]}>
                    <Text style={[localStyles.categoryText, { color: PRIMARY }]}>{blog.category}</Text>
                  </View>
                </View>

                <View style={localStyles.right}>
                  <Text style={localStyles.title} numberOfLines={2}>{blog.title}</Text>
                  <Text style={localStyles.excerpt} numberOfLines={3}>{blog.excerpt}</Text>

                  <View style={localStyles.footerRow}>
                    <Text style={localStyles.dateText}>{blog.date}</Text>
                    <TouchableOpacity onPress={() => openDetail(blog)}>
                      <Text style={localStyles.readMore}>Đọc thêm ›</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}

          <TouchableOpacity style={[globalStyles.addButton, { backgroundColor: PRIMARY }]} onPress={() => console.log('Load more')}>
            <Text style={globalStyles.addButtonText}>Xem thêm bài viết</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>

      {/* Blog Detail Modal */}
      <Modal visible={modalVisible} animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={localStyles.detailHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={localStyles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {selectedBlog && (
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <Image source={{ uri: selectedBlog.image || 'https://via.placeholder.com/800x400?text=Blog' }} style={localStyles.detailImage} resizeMode="cover" />
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={localStyles.detailCategory}>{selectedBlog.category}</Text>
                  <Text style={localStyles.detailDate}>{selectedBlog.date}</Text>
                </View>

                <Text style={localStyles.detailTitle}>{selectedBlog.title}</Text>
                
                {/* Render HTML content */}
                {selectedBlog.htmlContent ? (
                  <RenderHtml
                    contentWidth={width - 32}
                    source={{ html: selectedBlog.htmlContent }}
                    tagsStyles={{
                      body: { color: '#374151', fontSize: 15, lineHeight: 22, margin: 0, padding: 0 },
                      p: { margin: 0, marginBottom: 6 },
                      h1: { fontSize: 24, fontWeight: '900', color: '#0f172a', margin: 0, marginTop: 8, marginBottom: 8 },
                      h2: { fontSize: 20, fontWeight: '800', color: '#0f172a', margin: 0, marginTop: 6, marginBottom: 6 },
                      h3: { fontSize: 18, fontWeight: '700', color: '#0f172a', margin: 0, marginTop: 6, marginBottom: 6 },
                      strong: { fontWeight: '700', color: '#0f172a' },
                      em: { fontStyle: 'italic' },
                      img: { margin: 0, marginVertical: 8, borderRadius: 8 },
                      a: { color: PRIMARY, textDecorationLine: 'underline' },
                      ul: { margin: 0, marginVertical: 4, paddingLeft: 16 },
                      ol: { margin: 0, marginVertical: 4, paddingLeft: 16 },
                      li: { margin: 0, marginBottom: 2 },
                      blockquote: { margin: 0, marginVertical: 6, paddingLeft: 12, borderLeftWidth: 3, borderLeftColor: PRIMARY },
                      div: { margin: 0 },
                      span: { margin: 0 },
                    }}
                  />
                ) : (
                  <Text style={localStyles.detailFull}>{selectedBlog.full}</Text>
                )}

                <View style={{ height: 40 }} />

              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </>
  );
};

const localStyles = StyleSheet.create({
  heroWrap: {
    paddingHorizontal: 16,
    marginTop: 12,
  },
  heroImage: {
    width: SCREEN_WIDTH - 32,
    height: Math.round((SCREEN_WIDTH - 32) * 0.42),
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroImageStyle: { borderRadius: 12 },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  heroTextWrap: {
    padding: 14,
  },
  heroCategory: {
    color: '#fff',
    backgroundColor: hexToRgba('#000', 0.12),
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 8,
    fontWeight: '700',
  },
  heroTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  heroDate: { color: '#fff', marginTop: 6, opacity: 0.9 },

  cardContent: { flexDirection: 'row', padding: 12, alignItems: 'center' },
  left: { 
    width: 120, 
    height: 100,
    justifyContent: 'center', 
    alignItems: 'center', 
    borderRadius: 10, 
    marginRight: 12, 
    position: 'relative',
    overflow: 'hidden',
  },
  thumb: { 
    width: '100%', 
    height: '100%', 
    borderRadius: 8, 
    backgroundColor: '#eee',
  },
  bookWrap: { 
    backgroundColor: '#fff8ef', 
    padding: 16, 
    borderRadius: 8,
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },

  categoryPill: { 
    position: 'absolute', 
    bottom: 6, 
    left: 6, 
    paddingHorizontal: 6, 
    paddingVertical: 3, 
    borderRadius: 6,
  },
  categoryText: { fontWeight: '700', fontSize: 10 },

  right: { flex: 1, justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  excerpt: { fontSize: 13, color: MUTED, marginTop: 6 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  dateText: { fontSize: 12, color: MUTED },
  readMore: { color: ACCENT, fontWeight: '700' },

  detailHeader: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  closeText: { color: PRIMARY, fontSize: 20, fontWeight: '700' },
  detailImage: { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#eee' },
  detailCategory: { color: PRIMARY, fontWeight: '700' },
  detailDate: { color: MUTED },
  detailTitle: { marginTop: 12, fontSize: 20, fontWeight: '900', color: '#0f172a' },
  detailFull: { marginTop: 12, color: '#374151', lineHeight: 22, fontSize: 15 },
});

export default BlogScreen;