import React, { useState } from 'react';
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
} from 'react-native';
import { globalStyles } from '../styles/globalStyles';
import Header from '../components/Header';
import Svg, { Rect, Path } from 'react-native-svg';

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

const SAMPLE_BLOGS = [
  {
    id: 1,
    title: 'Ý nghĩa của việc thờ cúng tổ tiên trong văn hóa Việt Nam',
    date: '05/01/2025',
    excerpt: 'Thờ cúng tổ tiên là nét đẹp văn hóa truyền thống, thể hiện lòng hiếu thảo và sự biết ơn của con cháu...',
    full: `Thờ cúng tổ tiên là một truyền thống lâu đời ở Việt Nam. Bài viết này phân tích các khía cạnh tâm linh, tục lệ, và cách gìn giữ truyền thống trong gia đình hiện đại. Nội dung chi tiết gồm: lịch sử, nghi thức, các món lễ truyền thống, và cách tổ chức buổi lễ phù hợp trong thời hiện đại.`,
    image: 'https://images.unsplash.com/photo-1523475496153-3be3b0d1f5a1?q=80&w=1200&auto=format&fit=crop',
    category: 'Văn hóa',
  },
  {
    id: 2,
    title: 'Hướng dẫn chuẩn bị mâm cúng Tết Nguyên Đán trọn vẹn',
    date: '03/01/2025',
    excerpt: 'Mâm cúng Tết là điều quan trọng trong mỗi gia đình Việt. Cùng tìm hiểu cách chuẩn bị đầy đủ và đúng cách...',
    full: `Hướng dẫn từng bước chuẩn bị mâm cúng Tết: chọn thực phẩm, bài trí, lễ vật cần thiết và lưu ý khi bày cúng để vừa trang nghiêm vừa giữ được hương vị truyền thống.`,
    image: 'https://images.unsplash.com/photo-1542736667-069246bdbc76?q=80&w=1200&auto=format&fit=crop',
    category: 'Hướng dẫn',
  },
];

function hexToRgba(hex: string, alpha = 1) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const bigint = parseInt(full, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const BlogScreen: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [selectedBlog, setSelectedBlog] = useState<any | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const categories = ['Tất cả', 'Văn hóa', 'Hướng dẫn', 'Phong tục', 'Ngày lễ'];

  const blogs = SAMPLE_BLOGS.filter(b => selectedCategory === 'Tất cả' ? true : b.category === selectedCategory);

  const openDetail = (b: any) => {
    setSelectedBlog(b);
    setModalVisible(true);
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={BEIGE} />
      <SafeAreaView style={[globalStyles.container, { backgroundColor: BEIGE }]}>
        <Header onAccountPress={() => console.log('Account pressed')} onSearchPress={() => console.log('Search pressed')} />

        {/* Large banner / hero using first blog (full-bleed within padding) */}
        <View style={localStyles.heroWrap}>
          <ImageBackground
            source={{ uri: SAMPLE_BLOGS[0].image }}
            style={localStyles.heroImage}
            imageStyle={localStyles.heroImageStyle}
            resizeMode="cover"
          >
            <View style={localStyles.heroOverlay} />
            <View style={localStyles.heroTextWrap}>
              <Text style={localStyles.heroCategory}>{SAMPLE_BLOGS[0].category}</Text>
              <Text style={localStyles.heroTitle} numberOfLines={2}>{SAMPLE_BLOGS[0].title}</Text>
              <Text style={localStyles.heroDate}>{SAMPLE_BLOGS[0].date}</Text>
            </View>
          </ImageBackground>
        </View>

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
          {blogs.map((blog: any) => (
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
              <Image source={{ uri: selectedBlog.image }} style={localStyles.detailImage} resizeMode="cover" />
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={localStyles.detailCategory}>{selectedBlog.category}</Text>
                  <Text style={localStyles.detailDate}>{selectedBlog.date}</Text>
                </View>

                <Text style={localStyles.detailTitle}>{selectedBlog.title}</Text>
                <Text style={localStyles.detailFull}>{selectedBlog.full}</Text>

                <View style={{ height: 40 }} />
                <TouchableOpacity style={[globalStyles.addButton, { backgroundColor: PRIMARY }]} onPress={() => { console.log('Open in web / navigate to full article'); }}>
                  <Text style={globalStyles.addButtonText}>Xem bài viết đầy đủ</Text>
                </TouchableOpacity>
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

  cardContent: { flexDirection: 'row', padding: 12 },
  left: { width: 120, justifyContent: 'center', alignItems: 'center', borderRadius: 10, marginRight: 12, padding: 6 },
  thumb: { width: 108, height: 80, borderRadius: 8, backgroundColor: '#eee' },
  bookWrap: { backgroundColor: '#fff8ef', padding: 6, borderRadius: 8 },

  categoryPill: { position: 'absolute', bottom: 8, left: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  categoryText: { fontWeight: '700', fontSize: 12 },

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