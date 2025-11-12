import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

const PRIMARY = 'rgba(247, 209, 144, 1)';
const SECONDARY = '#E0163D';

interface HeaderProps {
  onAccountPress: () => void;
  onSearchPress: () => void;
}

const Header: React.FC<HeaderProps> = ({ onAccountPress, onSearchPress }) => {
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  const banners = [
    {
      id: '1',
      title: 'Chúc mừng năm mới 2025',
      subtitle: 'Kính chúc một năm an lành',
    },
    {
      id: '2',
      title: 'Lễ Vu Lan báo hiếu',
      subtitle: 'Mùa báo hiếu đang đến gần',
    },
  ];

  useEffect(() => {
    isMountedRef.current = true;

    const rotateBanner = () => {
      if (!isMountedRef.current) return;
      setCurrentBannerIndex((p) => (p + 1) % banners.length);
    };

    intervalRef.current = setInterval(rotateBanner, 5000);

    return () => {
      isMountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [banners.length]);

  const currentBanner = banners[currentBannerIndex];

  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <TouchableOpacity onPress={onAccountPress} activeOpacity={0.7}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>TK</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.bannerContainer}>
          <View style={styles.banner}>
            <Text style={styles.bannerTitle} numberOfLines={1}>
              {currentBanner.title}
            </Text>
            <Text style={styles.bannerSubtitle} numberOfLines={1}>
              {currentBanner.subtitle}
            </Text>
          </View>
        </View>

        <TouchableOpacity onPress={onSearchPress} activeOpacity={0.7}>
          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>🔍</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#ffffff',
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: PRIMARY,
    fontWeight: '600',
    fontSize: 14,
  },
  bannerContainer: {
    flex: 1,
  },
  banner: {
    backgroundColor: '#FFF8F0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: PRIMARY,
  },
  bannerTitle: {
    color: '#2d3436',
    fontWeight: '600',
    fontSize: 14,
    marginBottom: 2,
  },
  bannerSubtitle: {
    color: '#636e72',
    fontSize: 12,
  },
  searchContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchIcon: {
    fontSize: 18,
  },
});

export default Header;