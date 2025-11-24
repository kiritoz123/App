import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Animated,
  Keyboard,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  findNodeHandle,
  UIManager,
  Image,
} from 'react-native';

const PRIMARY = 'rgba(247, 209, 144, 1)';

interface HeaderProps {
  onAccountPress: () => void;
  onSearchPress?: (query?: string) => void;
  onSearchChange?: (query?: string) => void;
}

const Header: React.FC<HeaderProps> = ({ onAccountPress, onSearchPress, onSearchChange }) => {
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  const banners = [
    { id: '1', title: 'Chúc mừng năm mới 2025', subtitle: 'Kính chúc một năm an lành' },
    { id: '2', title: 'Lễ Vu Lan báo hiếu', subtitle: 'Mùa báo hiếu đang đến gần' },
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

  // modal search animation
  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const anim = useRef(new Animated.Value(0)).current;
  const inputRef = useRef<TextInput | null>(null);

  // measure header position for placing modal content directly below header
  const headerRef = useRef<View | null>(null);
  const [overlayTop, setOverlayTop] = useState<number | null>(null);

  const openSearch = () => {
    const node = findNodeHandle(headerRef.current as any);
    if (node) {
      // measure header y position in window coordinates
      UIManager.measureInWindow(
        node,
        (x: number, y: number, width: number, height: number) => {
          setOverlayTop(y + height + 8); // margin 8 below header
          setModalVisible(true);
          requestAnimationFrame(() => {
            Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start(() => {
              setTimeout(() => inputRef.current?.focus(), Platform.OS === 'android' ? 80 : 0);
            });
          });
        }
      );
    } else {
      // fallback
      setOverlayTop(64);
      setModalVisible(true);
      requestAnimationFrame(() => {
        Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start(() => {
          setTimeout(() => inputRef.current?.focus(), Platform.OS === 'android' ? 80 : 0);
        });
      });
    }
  };

  // clearParent: when true, call onSearchChange('') to notify parent to clear its search state
  const closeSearch = (clearParent: boolean = true) => {
    Keyboard.dismiss();
    Animated.timing(anim, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
      setModalVisible(false);
      setSearchQuery('');
      if (clearParent) {
        onSearchChange && onSearchChange('');
      }
    });
  };

  const submitSearch = () => {
    const q = (searchQuery || '').trim();
    if (onSearchPress) {
      if (q) onSearchPress(q);
      else onSearchPress();
    }
    // Close modal but DO NOT clear parent search state (parent already received the query)
    closeSearch(false);
  };

  const handleChange = (t: string) => {
    setSearchQuery(t);
    onSearchChange && onSearchChange(t);
  };

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] });
  const opacity = anim;

  return (
    <>
      <View
        style={styles.header}
        ref={headerRef as any}
        onLayout={() => {
          // no-op: we measure on open
        }}
      >
        <View style={styles.row}>
          <TouchableOpacity onPress={onAccountPress} activeOpacity={0.7}>
            <View style={styles.avatarContainer}>
              <Image 
                source={require('../assets/logoo.jpg')} 
                style={styles.avatarImage}
                resizeMode="contain"
              />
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

          <TouchableOpacity onPress={openSearch} activeOpacity={0.7}>
            <View style={styles.searchContainer}>
              <Text style={styles.searchIcon}>🔍</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={modalVisible} transparent animationType="none" onRequestClose={() => closeSearch(true)} statusBarTranslucent>
        <TouchableWithoutFeedback onPress={() => closeSearch(true)}>
          <View style={styles.modalBackdrop} />
        </TouchableWithoutFeedback>

        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.modalContainer,
            overlayTop != null ? { top: overlayTop } : { top: 64 },
            { transform: [{ translateY }], opacity, zIndex: 9999, elevation: 9999 },
          ]}
        >
          <View style={styles.searchContent}>
            <TextInput
              ref={(r) => (inputRef.current = r)}
              placeholder="Tìm nhanh: lời khấn, sự kiện..."
              value={searchQuery}
              onChangeText={handleChange}
              onSubmitEditing={submitSearch}
              returnKeyType="search"
              style={styles.searchInput}
              placeholderTextColor="#9CA3AF"
              underlineColorAndroid="transparent"
            />
            <View style={styles.searchActions}>
              <TouchableOpacity onPress={() => closeSearch(true)} style={[styles.searchButton, styles.cancelButton]}>
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={submitSearch} style={[styles.searchButton, styles.submitButton]}>
                <Text style={styles.submitText}>Tìm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </Modal>
    </>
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
    position: 'relative',
    overflow: 'visible',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarContainer: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF8F0', justifyContent: 'center', alignItems: 'center' },
  avatarImage: { width: 32, height: 32, borderRadius: 16 },
  avatarText: { color: PRIMARY, fontWeight: '600', fontSize: 14 },
  bannerContainer: { flex: 1 },
  banner: { backgroundColor: '#FFF8F0', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, borderLeftWidth: 3, borderLeftColor: PRIMARY },
  bannerTitle: { color: '#2d3436', fontWeight: '600', fontSize: 14, marginBottom: 2 },
  bannerSubtitle: { color: '#636e72', fontSize: 12 },
  searchContainer: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF8F0', justifyContent: 'center', alignItems: 'center' },
  searchIcon: { fontSize: 18 },

  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.24)' },
  modalContainer: { position: 'absolute', left: 16, right: 16, zIndex: 9999, elevation: 9999 },

  searchContent: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.06, shadowRadius: 12 },
      android: { elevation: 6 },
    }),
  },
  searchInput: { borderWidth: 1.2, borderColor: PRIMARY, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, backgroundColor: '#fff', marginBottom: 8 },
  searchActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  searchButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  cancelButton: { backgroundColor: '#f3f4f6' },
  submitButton: { backgroundColor: PRIMARY },
  cancelText: { color: '#374151', fontWeight: '700', fontSize: 14 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});

export default Header;