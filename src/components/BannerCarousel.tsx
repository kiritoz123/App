import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, Dimensions, StyleSheet, Image, TouchableOpacity } from 'react-native';

const { width } = Dimensions.get('window');
const CARD_W = width - 48;

interface BannerItem {
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
}

const BannerCarousel: React.FC<{ banners: BannerItem[]; onPress?: (b: BannerItem) => void }> = ({ banners, onPress }) => {
  const [index, setIndex] = useState(0);
  const ref = useRef<ScrollView | null>(null);

  const onScroll = (e: any) => {
    const x = e.nativeEvent.contentOffset.x;
    const i = Math.round(x / CARD_W);
    if (i !== index) setIndex(i);
  };

  return (
    <View style={styles.wrap}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {banners.map((b) => (
          <TouchableOpacity key={b.id} activeOpacity={0.95} onPress={() => onPress?.(b)} style={styles.card}>
            {b.image ? <Image source={{ uri: b.image }} style={styles.image} /> : null}
            <View style={styles.overlay}>
              <Text style={styles.title} numberOfLines={1}>
                {b.title}
              </Text>
              {b.subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{b.subtitle}</Text> : null}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {banners.map((_, i) => (
          <View key={i} style={[styles.dot, index === i ? styles.dotActive : undefined]} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { height: 96 },
  card: {
    width: CARD_W,
    marginRight: 16,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#ddd',
    height: 88,
  },
  image: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
  },
  overlay: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  title: { color: '#fff', fontWeight: '700', fontSize: 14 },
  subtitle: { color: '#fff', marginTop: 4, fontSize: 12, opacity: 0.95 },
  dots: { flexDirection: 'row', justifyContent: 'center', marginTop: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff', opacity: 0.45, marginHorizontal: 4 },
  dotActive: { opacity: 1, width: 20, borderRadius: 4 },
});

export default BannerCarousel;