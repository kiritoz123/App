import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Modal,
  Alert,
  DeviceEventEmitter,
  Animated,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { globalStyles } from '../styles/globalStyles';
import Header from '../components/Header';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TopUpScreen from './TopUpScreen';
import StoreSelectionScreen from './DeXuatNhaBanHangScreen';
import axios from 'axios';
import API from '../api';
import { launchImageLibrary } from 'react-native-image-picker';
import RNFS from 'react-native-fs';
import { PermissionsAndroid } from 'react-native';

type SavedPrayer = {
  title: string;
  content: string;
};

type MemoryFolder = {
  id: string;
  backendId?: number; // Backend album ID
  name: string;
  icon: string;
  createdAt: string;
  items: MemoryItem[];
};

type MemoryItem = {
  id: string;
  backendId?: number; // Backend media ID
  type: 'image' | 'audio' | 'text';
  content: string; // URL for image/audio, text content for text
  title?: string;
  createdAt: string;
};

type User = {
  id?: string | number;
  name?: string;
  email?: string;
  walletBalance?: number;
  [k: string]: any;
};

// Brand / unified colors
const BEIGE = '#F5E6D0';
const PRIMARY = '#7F1313'; // brown-red requested
const GOLD = '#FBB03B';
const USER_KEY = 'user'; // local cached user
const SAVED_PRAYERS_KEY = '@saved_prayers';
const MEMORY_FOLDERS_KEY = '@memory_folders_v1';
const RATE_VND_PER_COIN = 1000;

const DEFAULT_BACKEND_LOCAL = 'https://wibu.tokyo/kinhle';
const BACKEND_BASE = (global as any)?.BACKEND_BASE || DEFAULT_BACKEND_LOCAL;

const CloseIcon = ({ size = 18, color = PRIMARY }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M18 6L6 18M6 6l12 12" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const WalletIcon = ({ size = 16, color = '#fff' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 7h15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3V7z" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M21 9v2" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M7 12h.01" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const NotificationBanner = ({ visible, message, onHide, type = 'success' }: { visible: boolean; message: string; onHide: () => void; type?: 'success' | 'error' }) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let t: any;
    if (visible) {
      Animated.timing(anim, { toValue: 1, duration: 250, useNativeDriver: true }).start();
      t = setTimeout(() => {
        Animated.timing(anim, { toValue: 0, duration: 250, useNativeDriver: true }).start(onHide);
      }, 3500);
    }
    return () => clearTimeout(t);
  }, [visible]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.notify,
        {
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }],
          backgroundColor: type === 'success' ? PRIMARY : '#ef4444',
        },
      ]}
    >
      <Text style={styles.notifyText}>{message}</Text>
    </Animated.View>
  );
};

const CaNhanScreen: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [balanceCoins, setBalanceCoins] = useState<number>(0);
  const [savedPrayers, setSavedPrayers] = useState<SavedPrayer[]>([]);
  const [viewPrayer, setViewPrayer] = useState<SavedPrayer | null>(null);
  const [showTopUpModal, setShowTopUpModal] = useState<boolean>(false);
  const [showSavedModal, setShowSavedModal] = useState<boolean>(false);

  // New: store modal
  const [showStoreModal, setShowStoreModal] = useState<boolean>(false);

  // New: create prayer modal
  const [showCreatePrayerModal, setShowCreatePrayerModal] = useState<boolean>(false);
  const [newPrayerTitle, setNewPrayerTitle] = useState<string>('');
  const [newPrayerContent, setNewPrayerContent] = useState<string>('');

  const [notify, setNotify] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({ visible: false, message: '', type: 'success' });

  // Stats from GiaPhaScreen
  const [familyMembersCount, setFamilyMembersCount] = useState<number>(0);
  const [eventsCount, setEventsCount] = useState<number>(0);
  const [memorialsCount, setMemorialsCount] = useState<number>(0);

  // Memory folders system
  const [memoryFolders, setMemoryFolders] = useState<MemoryFolder[]>([]);
  const [showFoldersModal, setShowFoldersModal] = useState<boolean>(false);
  const [showCreateFolderModal, setShowCreateFolderModal] = useState<boolean>(false);
  const [selectedFolder, setSelectedFolder] = useState<MemoryFolder | null>(null);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [newFolderIcon, setNewFolderIcon] = useState<string>('📁');

  // Prayer library
  const [showPrayerLibraryModal, setShowPrayerLibraryModal] = useState<boolean>(false);
  const [prayerLibrary, setPrayerLibrary] = useState<any[]>([]);
  const [loadingPrayers, setLoadingPrayers] = useState<boolean>(false);

  // Audio recording - temporarily disabled, will use simple voice recording
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingPath, setRecordingPath] = useState<string | null>(null);

  useEffect(() => {
    loadUserAndPrayers();
    loadGiaPhaStats();
    loadMemoryFolders();
    loadPrayerLibrary();
    
    const userSub = DeviceEventEmitter.addListener('userUpdated', async () => {
      console.log('[CaNhanScreen] userUpdated event received, reloading user data...');
      await loadUserAndPrayers();
    });
    
    const giaphaSub = DeviceEventEmitter.addListener('giaPhaUpdated', async () => {
      console.log('[CaNhanScreen] giaPhaUpdated event received, reloading stats...');
      await loadGiaPhaStats();
    });
    
    // Listen for tab change to refresh data
    const tabSub = DeviceEventEmitter.addListener('tabChanged', async (tab: string) => {
      if (tab === 'canhan') {
        console.log('[CaNhanScreen] Tab focused, reloading all data...');
        await loadUserAndPrayers();
        await loadGiaPhaStats();
        await loadMemoryFolders();
        await loadPrayerLibrary();
      }
    });
    
    return () => {
      userSub && userSub.remove && userSub.remove();
      giaphaSub && giaphaSub.remove && giaphaSub.remove();
      tabSub && tabSub.remove && tabSub.remove();
    };
  }, []);

  // Load statistics from GiaPhaScreen storage
  const loadGiaPhaStats = async () => {
    try {
      // Load family members
      const familyData = await AsyncStorage.getItem('giapha_family_v1');
      if (familyData) {
        const members = JSON.parse(familyData);
        const count = Array.isArray(members) ? members.length : 0;
        console.log('[CaNhanScreen] Family members count:', count);
        setFamilyMembersCount(count);
      } else {
        console.log('[CaNhanScreen] No family data found');
        setFamilyMembersCount(0);
      }

      // Load events from ALL sources (like LichScreen does)
      let totalEvents = 0;
      
      // 1. User events from LichScreen
      const userEventsData = await AsyncStorage.getItem('@app_events_v1');
      let userEvents: any[] = [];
      if (userEventsData) {
        userEvents = JSON.parse(userEventsData);
        if (Array.isArray(userEvents)) {
          totalEvents += userEvents.length;
          console.log('[CaNhanScreen] User events:', userEvents.length);
        }
      }
      
      // 2. GiaPha events
      const giaphaEventsData = await AsyncStorage.getItem('giapha_events_v1');
      if (giaphaEventsData) {
        const giaphaEvents = JSON.parse(giaphaEventsData);
        if (Array.isArray(giaphaEvents)) {
          totalEvents += giaphaEvents.length;
          console.log('[CaNhanScreen] GiaPha events:', giaphaEvents.length);
        }
      }
      
      // 3. Festival events count (cached by LichScreen)
      const festivalsCountData = await AsyncStorage.getItem('@festivals_count_v1');
      if (festivalsCountData) {
        try {
          const festivalsCount = JSON.parse(festivalsCountData);
          if (typeof festivalsCount === 'number') {
            totalEvents += festivalsCount;
            console.log('[CaNhanScreen] Festivals count:', festivalsCount);
          }
        } catch (e) {
          console.warn('[CaNhanScreen] Parse festivals count error', e);
        }
      }
      
      console.log('[CaNhanScreen] Total events count:', totalEvents);
      setEventsCount(totalEvents);

      // Load memorials (kỷ niệm) - tính tổng albums và audioNotes từ tất cả members
      if (familyData) {
        const members = JSON.parse(familyData);
        if (Array.isArray(members)) {
          let totalMemorials = 0;
          members.forEach((member: any) => {
            const albumsCount = Array.isArray(member.albums) ? member.albums.length : 0;
            const audioCount = Array.isArray(member.audioNotes) ? member.audioNotes.length : 0;
            totalMemorials += albumsCount + audioCount;
          });
          console.log('[CaNhanScreen] Memorials count:', totalMemorials);
          setMemorialsCount(totalMemorials);
        }
      } else {
        setMemorialsCount(0);
      }
    } catch (e) {
      console.warn('Error loading GiaPha stats:', e);
    }
  };

  // load user: prefer backend if token exists, otherwise fallback to local cached USER_KEY
  const loadUserAndPrayers = async () => {
    try {
      const s = await AsyncStorage.getItem(SAVED_PRAYERS_KEY);
      setSavedPrayers(s ? JSON.parse(s) : []);

      const token = await AsyncStorage.getItem('user_token');
      if (token) {
        try {
          const res = await axios.get(`${BACKEND_BASE}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 8000,
          });
          // API returns {success: true, data: {user object}}
          const u = res.data?.data || res.data;
          console.log('[CaNhanScreen] User data from /api/auth/me:', JSON.stringify(res.data, null, 2));
          if (u) {
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
            setUser(u);
            // Use 'balance' field from API response (in VND), convert to coins
            const balanceVND = Number(u.balance || u.walletBalance || 0);
            setBalanceCoins(Math.floor(balanceVND / RATE_VND_PER_COIN));
            console.log('[CaNhanScreen] Set user:', u.name, u.email, 'Balance coins:', Math.floor(balanceVND / RATE_VND_PER_COIN));
            return;
          }
        } catch (err) {
          console.warn('fetch /api/auth/me failed', (err && (err as any).response && (err as any).response.data) || (err as any).message || err);
        }
      }

      const raw = await AsyncStorage.getItem(USER_KEY);
      const uLocal = raw ? JSON.parse(raw) : null;
      console.log('[CaNhanScreen] Using cached user data:', uLocal?.name, uLocal?.email);
      setUser(uLocal);
      // Use 'balance' field from cached data (in VND), convert to coins
      const balanceVND = Number(uLocal?.balance || uLocal?.walletBalance || 0);
      setBalanceCoins(Math.floor(balanceVND / RATE_VND_PER_COIN));
    } catch (e) {
      console.warn('loadUserAndPrayers', e);
    }
  };

  // Load memory folders - prioritize backend data
  const loadMemoryFolders = async () => {
    try {
      const token = await AsyncStorage.getItem('user_token');
      if (token) {
        try {
          // Try to load from backend first
          const remoteAlbums = await API.getAlbums();
          if (Array.isArray(remoteAlbums)) {
            // Map backend albums to local folder format
            const mappedFolders: MemoryFolder[] = remoteAlbums.map((album: any) => ({
              id: `album-${album.id}`,
              backendId: album.id, // Store backend ID for future operations
              name: album.name,
              icon: '📁', // Default icon, can be enhanced later
              createdAt: album.createdAt,
              items: (album.media || []).map((media: any) => ({
                id: `media-${media.id}`,
                backendId: media.id,
                type: media.type === 'text' ? 'text' : media.type === 'audio' ? 'audio' : 'image',
                content: media.type === 'text' ? media.textContent : media.url,
                title: media.title,
                createdAt: media.createdAt,
              })),
            }));
            setMemoryFolders(mappedFolders);
            // Cache to local storage
            await AsyncStorage.setItem(MEMORY_FOLDERS_KEY, JSON.stringify(mappedFolders));
            console.log('[CaNhanScreen] Loaded', mappedFolders.length, 'albums from backend');
            return;
          }
        } catch (err) {
          console.warn('[CaNhanScreen] Failed to load albums from backend, using local cache', err);
        }
      }

      // Fallback to local storage
      const data = await AsyncStorage.getItem(MEMORY_FOLDERS_KEY);
      if (data) {
        const folders = JSON.parse(data);
        setMemoryFolders(Array.isArray(folders) ? folders : []);
      }
    } catch (e) {
      console.warn('Error loading memory folders:', e);
    }
  };

  // Load prayer library from API (same as HuongDanLoiKhanScreen)
  const loadPrayerLibrary = async () => {
    setLoadingPrayers(true);
    try {
      const remote = await API.getPrayerTemplates();
      if (Array.isArray(remote) && remote.length) {
        const mapped = remote.map((r: any, i: number) => ({
          id: r.id ?? r._id ?? i,
          title: r.title || r.name || r.heading || '',
          occasion: r.occasion || r.event || r.category || '',
          price: r.price ?? r.cost ?? 0,
          content: r.content || r.body || r.description || '',
          guide: r.guide || r.instructions || 'Hướng dẫn: Thắp hương và đọc lời khấn với lòng thành kính.',
          icon: r.icon || '🙏',
        }));
        setPrayerLibrary(mapped);
      } else {
        // Fallback to default prayers if API fails
        setPrayerLibrary([
          { id: 1, title: 'Lời khấn Tết chuẩn', occasion: 'Tết Nguyên Đán', price: 10, content: 'Lời khấn Tết — nội dung mẫu chi tiết...', guide: 'Hướng dẫn: Thắp hương, chuẩn bị mâm ngũ quả, đọc lời khấn 3 lần.', icon: '🎉' },
          { id: 2, title: 'Lời khấn cúng rằm', occasion: 'Rằm tháng', price: 6, content: 'Lời khấn cúng rằm — nội dung mẫu...', guide: 'Hướng dẫn: Thắp hương vào buổi chiều, dâng hoa quả, đọc với lòng thành.', icon: '🌕' },
        ]);
      }
    } catch (err) {
      console.warn('Prayer templates load failed, using fallback', err);
      setPrayerLibrary([
        { id: 1, title: 'Lời khấn Tết chuẩn', occasion: 'Tết Nguyên Đán', price: 10, content: 'Lời khấn Tết — nội dung mẫu chi tiết...', guide: 'Hướng dẫn: Thắp hương, chuẩn bị mâm ngũ quả, đọc lời khấn 3 lần.', icon: '🎉' },
        { id: 2, title: 'Lời khấn cúng rằm', occasion: 'Rằm tháng', price: 6, content: 'Lời khấn cúng rằm — nội dung mẫu...', guide: 'Hướng dẫn: Thắp hương vào buổi chiều, dâng hoa quả, đọc với lòng thành.', icon: '🌕' },
      ]);
    } finally {
      setLoadingPrayers(false);
    }
  };

  // Check if prayer is purchased
  const isPrayerPurchased = (prayer: any) => {
    return savedPrayers.some((p) => p.title === prayer.title);
  };

  // Handle prayer click - purchase if needed, or view if already purchased
  const handlePrayerClick = async (prayer: any) => {
    // Free prayer or already purchased - show directly
    if (prayer.price === 0 || isPrayerPurchased(prayer)) {
      Alert.alert(
        prayer.title,
        `${prayer.guide}\n\n━━━━━━━━━━━━━━━━\n\nLỜI KHẤN:\n\n${prayer.content}`,
        [
          { text: 'Đóng', style: 'cancel' },
          {
            text: 'Lưu lại',
            onPress: async () => {
              const exists = savedPrayers.find((p) => p.title === prayer.title);
              if (exists) {
                Alert.alert('Thông báo', 'Lời khấn này đã có trong danh sách của bạn');
                return;
              }
              const updated = [{ title: prayer.title, content: prayer.content }, ...savedPrayers];
              setSavedPrayers(updated);
              try {
                await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(updated));
                setNotify({ visible: true, message: 'Đã lưu lời khấn', type: 'success' });
              } catch (e) {
                console.warn('save prayer error', e);
              }
            },
          },
        ],
        { cancelable: true }
      );
      return;
    }

    // Premium prayer - need to purchase
    const token = await AsyncStorage.getItem('user_token');
    if (!token) {
      Alert.alert(
        'Cần đăng nhập',
        'Bạn cần đăng nhập để mua lời khấn premium. Vui lòng đăng nhập để tiếp tục.',
        [{ text: 'OK' }]
      );
      return;
    }

    // Check balance
    if (balanceCoins < prayer.price) {
      Alert.alert(
        'Không đủ coin',
        `Bạn cần ${prayer.price} coin để mua "${prayer.title}".\n\nSố dư hiện tại: ${balanceCoins} coin\n\nVui lòng nạp thêm coin để tiếp tục.`,
        [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Nạp coin', onPress: () => setShowTopUpModal(true) },
        ]
      );
      return;
    }

    // Confirm purchase
    Alert.alert(
      'Xác nhận mua',
      `Bạn có muốn mua "${prayer.title}" với giá ${prayer.price} coin không?\n\nSố dư sau khi mua: ${balanceCoins - prayer.price} coin`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Mua',
          onPress: async () => {
            try {
              // Deduct coins via API
              const res = await fetch(`${BACKEND_BASE}/api/user/deduct-coins`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ amount: prayer.price * 1000, reason: `Mua lời khấn: ${prayer.title}` }),
              });

              if (!res.ok) {
                const errData = await res.json().catch(() => null);
                Alert.alert('Lỗi', errData?.message || 'Không thể trừ coins. Vui lòng thử lại.');
                return;
              }

              const data = await res.json();
              
              // Update balance from response
              if (data && data.balance !== undefined) {
                const newBalance = Math.floor(data.balance / RATE_VND_PER_COIN);
                setBalanceCoins(newBalance);
              } else {
                // Fallback: deduct locally
                const newBalance = balanceCoins - prayer.price;
                setBalanceCoins(newBalance);
              }

              // Add to saved prayers
              const updated = [{ title: prayer.title, content: prayer.content }, ...savedPrayers];
              setSavedPrayers(updated);
              await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(updated));

              setNotify({ visible: true, message: `Đã mua "${prayer.title}"`, type: 'success' });

              // Show the prayer
              setTimeout(() => {
                Alert.alert(
                  prayer.title,
                  `${prayer.guide}\n\n━━━━━━━━━━━━━━━━\n\nLỜI KHẤN:\n\n${prayer.content}`,
                  [{ text: 'Đóng' }]
                );
              }, 500);
            } catch (err) {
              console.warn('Purchase error:', err);
              Alert.alert('Lỗi', 'Không thể kết nối đến server. Vui lòng thử lại.');

              setTimeout(() => {
                Alert.alert(
                  prayer.title,
                  `${prayer.guide}\n\n━━━━━━━━━━━━━━━━\n\nLỜI KHẤN:\n\n${prayer.content}`,
                  [{ text: 'Đóng' }]
                );
              }, 500);
            }
          },
        },
      ]
    );
  };

  // Create new folder - sync with backend
  const createFolder = async () => {
    if (!newFolderName.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tên thư mục');
      return;
    }

    const token = await AsyncStorage.getItem('user_token');
    if (!token) {
      Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để tạo thư mục');
      return;
    }

    try {
      // Create album on backend
      const result = await API.createAlbum({
        name: newFolderName.trim(),
        description: '',
        isPrivate: true,
      });

      const backendAlbum = result.album || result;

      const newFolder: MemoryFolder = {
        id: `album-${backendAlbum.id}`,
        backendId: backendAlbum.id,
        name: newFolderName.trim(),
        icon: newFolderIcon,
        createdAt: new Date().toISOString(),
        items: [],
      };

      const updated = [newFolder, ...memoryFolders];
      setMemoryFolders(updated);
      
      await AsyncStorage.setItem(MEMORY_FOLDERS_KEY, JSON.stringify(updated));
      setShowCreateFolderModal(false);
      setNewFolderName('');
      setNewFolderIcon('📁');
      setNotify({ visible: true, message: `Đã tạo thư mục "${newFolder.name}"`, type: 'success' });
    } catch (e) {
      console.warn('Error creating folder:', e);
      Alert.alert('Lỗi', 'Không thể tạo thư mục. Vui lòng thử lại.');
    }
  };

  // Delete folder - sync with backend
  const deleteFolder = async (folderId: string) => {
    Alert.alert('Xác nhận xóa', 'Bạn có chắc muốn xóa thư mục này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const folder = memoryFolders.find((f) => f.id === folderId);
          
          // Delete from backend if has backendId
          if (folder?.backendId) {
            try {
              await API.deleteAlbum(folder.backendId);
              console.log('[CaNhanScreen] Deleted album from backend:', folder.backendId);
            } catch (err) {
              console.warn('[CaNhanScreen] Failed to delete album from backend:', err);
            }
          }

          const updated = memoryFolders.filter((f) => f.id !== folderId);
          setMemoryFolders(updated);
          try {
            await AsyncStorage.setItem(MEMORY_FOLDERS_KEY, JSON.stringify(updated));
          } catch (e) {
            console.warn('Error deleting folder:', e);
          }
        },
      },
    ]);
  };

  // Upload image to album
  const uploadImageToAlbum = async (folder: MemoryFolder) => {
    if (!folder.backendId) {
      Alert.alert('Lỗi', 'Thư mục này chưa được đồng bộ với server');
      return;
    }

    const token = await AsyncStorage.getItem('user_token');
    if (!token) {
      Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để upload ảnh');
      return;
    }

    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
      });

      if (result.didCancel) {
        console.log('[CaNhanScreen] User cancelled image picker');
        return;
      }

      if (!result.assets || result.assets.length === 0) {
        Alert.alert('Lỗi', 'Không thể chọn ảnh');
        return;
      }

      const asset = result.assets[0];
      if (!asset.uri) {
        Alert.alert('Lỗi', 'Ảnh không hợp lệ');
        return;
      }

      // Show loading
      setNotify({ visible: true, message: 'Đang upload ảnh...', type: 'success' });

      // Create FormData
      const formData = new FormData();
      formData.append('file', {
        uri: Platform.OS === 'ios' ? asset.uri.replace('file://', '') : asset.uri,
        type: asset.type || 'image/jpeg',
        name: asset.fileName || `image_${Date.now()}.jpg`,
      } as any);
      formData.append('title', 'Ảnh từ album');

      // Upload to backend
      const uploadResult = await API.uploadMediaToAlbum(folder.backendId, formData);
      const media = uploadResult.media || uploadResult;

      console.log('[CaNhanScreen] Upload success:', media.url);

      // Add to local state
      const newItem: MemoryItem = {
        id: `media-${media.id}`,
        backendId: media.id,
        type: 'image',
        content: media.url,
        title: media.title,
        createdAt: media.createdAt || new Date().toISOString(),
      };

      const updatedFolders = memoryFolders.map((f) => {
        if (f.id === folder.id) {
          return { ...f, items: [...f.items, newItem] };
        }
        return f;
      });

      setMemoryFolders(updatedFolders);
      await AsyncStorage.setItem(MEMORY_FOLDERS_KEY, JSON.stringify(updatedFolders));

      // Update selected folder if open
      if (selectedFolder?.id === folder.id) {
        setSelectedFolder({ ...selectedFolder, items: [...selectedFolder.items, newItem] });
      }

      setNotify({ visible: true, message: '✅ Đã upload ảnh', type: 'success' });
    } catch (err) {
      console.warn('[CaNhanScreen] Upload image error:', err);
      Alert.alert('Lỗi', 'Không thể upload ảnh. Vui lòng thử lại.');
      setNotify({ visible: true, message: 'Upload thất bại', type: 'error' });
    }
  };

  // Add text note to album
  const addTextNoteToAlbum = async (folder: MemoryFolder) => {
    if (!folder.backendId) {
      Alert.alert('Lỗi', 'Thư mục này chưa được đồng bộ với server');
      return;
    }

    const token = await AsyncStorage.getItem('user_token');
    if (!token) {
      Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để thêm ghi chú');
      return;
    }

    Alert.prompt(
      'Thêm ghi chú',
      'Nhập nội dung ghi chú:',
      async (text) => {
        if (!text || !text.trim()) return;

        try {
          const result = await API.createTextNoteInAlbum(folder.backendId!, {
            title: 'Ghi chú',
            textContent: text.trim(),
          });

          const media = result.media || result;

          const newItem: MemoryItem = {
            id: `media-${media.id}`,
            backendId: media.id,
            type: 'text',
            content: media.textContent,
            title: media.title,
            createdAt: media.createdAt || new Date().toISOString(),
          };

          const updatedFolders = memoryFolders.map((f) => {
            if (f.id === folder.id) {
              return { ...f, items: [...f.items, newItem] };
            }
            return f;
          });

          setMemoryFolders(updatedFolders);
          await AsyncStorage.setItem(MEMORY_FOLDERS_KEY, JSON.stringify(updatedFolders));

          if (selectedFolder?.id === folder.id) {
            setSelectedFolder({ ...selectedFolder, items: [...selectedFolder.items, newItem] });
          }

          setNotify({ visible: true, message: '✅ Đã thêm ghi chú', type: 'success' });
        } catch (err) {
          console.warn('[CaNhanScreen] Add text note error:', err);
          Alert.alert('Lỗi', 'Không thể thêm ghi chú');
        }
      },
      'plain-text'
    );
  };

  // Upload audio file to album (simplified - pick from library)
  const uploadAudioToAlbum = async (folder: MemoryFolder) => {
    if (!folder.backendId) {
      Alert.alert('Lỗi', 'Thư mục này chưa được đồng bộ với server');
      return;
    }

    const token = await AsyncStorage.getItem('user_token');
    if (!token) {
      Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để upload audio');
      return;
    }

    try {
      // Use image picker to pick audio/video files
      const result = await launchImageLibrary({
        mediaType: 'mixed', // Allow both audio and video
        quality: 0.8,
      });

      if (result.didCancel) {
        console.log('[CaNhanScreen] User cancelled audio picker');
        return;
      }

      if (!result.assets || result.assets.length === 0) {
        Alert.alert('Lỗi', 'Không thể chọn file');
        return;
      }

      const asset = result.assets[0];
      if (!asset.uri) {
        Alert.alert('Lỗi', 'File không hợp lệ');
        return;
      }

      // Check if it's audio or video
      const isAudio = asset.type?.startsWith('audio') || asset.fileName?.match(/\.(mp3|m4a|wav|ogg|aac)$/i);
      const isVideo = asset.type?.startsWith('video') || asset.fileName?.match(/\.(mp4|mov|avi)$/i);

      if (!isAudio && !isVideo) {
        Alert.alert('Lỗi', 'Vui lòng chọn file audio hoặc video');
        return;
      }

      setNotify({ visible: true, message: 'Đang upload...', type: 'success' });

      // Create FormData
      const formData = new FormData();
      formData.append('file', {
        uri: Platform.OS === 'ios' ? asset.uri.replace('file://', '') : asset.uri,
        type: asset.type || (isAudio ? 'audio/mpeg' : 'video/mp4'),
        name: asset.fileName || `${isAudio ? 'audio' : 'video'}_${Date.now()}.${isAudio ? 'mp3' : 'mp4'}`,
      } as any);
      formData.append('title', isAudio ? 'File audio' : 'Video');

      // Upload to backend
      const uploadResult = await API.uploadMediaToAlbum(folder.backendId, formData);
      const media = uploadResult.media || uploadResult;

      console.log('[CaNhanScreen] Media uploaded:', media.url);

      // Add to local state
      const newItem: MemoryItem = {
        id: `media-${media.id}`,
        backendId: media.id,
        type: isAudio ? 'audio' : 'image', // Treat video as image for now
        content: media.url,
        title: media.title,
        createdAt: media.createdAt || new Date().toISOString(),
      };

      const updatedFolders = memoryFolders.map((f) => {
        if (f.id === folder.id) {
          return { ...f, items: [...f.items, newItem] };
        }
        return f;
      });

      setMemoryFolders(updatedFolders);
      await AsyncStorage.setItem(MEMORY_FOLDERS_KEY, JSON.stringify(updatedFolders));

      if (selectedFolder?.id === folder.id) {
        setSelectedFolder({ ...selectedFolder, items: [...selectedFolder.items, newItem] });
      }

      setNotify({ visible: true, message: '✅ Đã upload thành công', type: 'success' });
    } catch (err) {
      console.warn('[CaNhanScreen] Upload audio error:', err);
      Alert.alert('Lỗi', 'Không thể upload file. Vui lòng thử lại.');
      setNotify({ visible: true, message: 'Upload thất bại', type: 'error' });
    }
  };

  const handleTxUpdate = async (tx: any) => {
    try {
      if (!tx) return;
      if (tx.status === 'confirmed') {
        // refresh user from backend if possible
        const token = await AsyncStorage.getItem('user_token');
        if (token) {
          try {
            const res = await axios.get(`${BACKEND_BASE}/api/auth/me`, {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 8000,
            });
            // API returns {success: true, data: {user object}}
            const fresh = res.data?.data || res.data;
            if (fresh) {
              await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
              setUser(fresh);
              // Use 'balance' field from API (in VND), convert to coins
              const balanceVND = Number(fresh.balance || fresh.walletBalance || 0);
              setBalanceCoins(Math.floor(balanceVND / RATE_VND_PER_COIN));
            }
          } catch (err) {
            // fallback local
            console.warn('refresh user after tx failed', err);
            const raw = await AsyncStorage.getItem(USER_KEY);
            const u = raw ? JSON.parse(raw) : {};
            const credit = tx.coins || Math.floor(tx.amountVND / RATE_VND_PER_COIN);
            u.walletBalance = (u.walletBalance ? Number(u.walletBalance) : 0) + credit;
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
            setUser(u);
            setBalanceCoins(u.walletBalance);
          }
        } else {
          const raw = await AsyncStorage.getItem(USER_KEY);
          const u = raw ? JSON.parse(raw) : {};
          const credit = tx.coins || Math.floor(tx.amountVND / RATE_VND_PER_COIN);
          u.walletBalance = (u.walletBalance ? Number(u.walletBalance) : 0) + credit;
          await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
          setUser(u);
          setBalanceCoins(u.walletBalance);
        }

        setShowTopUpModal(false);
        setNotify({ visible: true, message: `Nạp thành công: +${tx.coins || Math.floor(tx.amountVND / RATE_VND_PER_COIN)} coin`, type: 'success' });
        DeviceEventEmitter.emit && DeviceEventEmitter.emit('userUpdated');
      } else if (tx.status === 'failed') {
        setNotify({ visible: true, message: `Thanh toán thất bại: ${tx.id}`, type: 'error' });
        Alert.alert('Thanh toán thất bại', `Giao dịch ${tx.id} không thành công.`);
      }
    } catch (err) {
      console.warn('handleTxUpdate error', err);
      setNotify({ visible: true, message: 'Lỗi khi cập nhật giao dịch', type: 'error' });
    }
  };

  const profileName = user?.email || user?.name || 'Khách';
  const initials = (user?.email || user?.name || 'KH').substring(0, 2).toUpperCase();

  // quick actions - open memory folders modal
  const quickActions = [
    { label: 'Kỷ niệm', count: memoryFolders.length, icon: '📁', onPress: () => setShowFoldersModal(true) },
    { label: 'Sự kiện', count: eventsCount, icon: '📅', onPress: () => Alert.alert('Sự kiện', 'Mở Sự kiện (demo)') },
    { label: 'Gia phả', count: familyMembersCount, icon: '👪', onPress: () => Alert.alert('Gia phả', 'Mở Gia phả (demo)') },
    { label: 'Lưu trữ', count: memorialsCount, icon: '💾', onPress: () => setShowFoldersModal(true) },
  ];

  // saved prayers helpers
  const openPrayer = (p: SavedPrayer) => {
    setViewPrayer(p);
    setShowSavedModal(false);
  };

  const removePrayer = async (index: number) => {
    try {
      const next = [...savedPrayers];
      const removed = next.splice(index, 1);
      setSavedPrayers(next);
      await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(next));
      setNotify({ visible: true, message: `Đã xoá: ${removed[0]?.title || 'lời khấn'}`, type: 'success' });
    } catch (err) {
      console.warn('removePrayer', err);
      setNotify({ visible: true, message: 'Xoá không thành công', type: 'error' });
    }
  };

  const handleSavePrayer = async () => {
    try {
      const title = (newPrayerTitle || '').trim();
      const content = (newPrayerContent || '').trim();
      if (!title) {
        Alert.alert('Thiếu tiêu đề', 'Vui lòng nhập tiêu đề cho lời khấn.');
        return;
      }
      if (!content) {
        Alert.alert('Thiếu nội dung', 'Vui lòng nhập nội dung lời khấn.');
        return;
      }
      const next = [{ title, content }, ...savedPrayers];
      setSavedPrayers(next);
      await AsyncStorage.setItem(SAVED_PRAYERS_KEY, JSON.stringify(next));
      setNewPrayerTitle('');
      setNewPrayerContent('');
      setShowCreatePrayerModal(false);
      setNotify({ visible: true, message: 'Đã lưu lời khấn', type: 'success' });
      // open saved modal to show list
      setShowSavedModal(true);
    } catch (err) {
      console.warn('handleSavePrayer', err);
      setNotify({ visible: true, message: 'Lưu lời khấn thất bại', type: 'error' });
    }
  };

  // Logout handler: confirm, clear storage, reset state, emit event
  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi tài khoản ?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          try {
            await AsyncStorage.removeItem('user_token');
            await AsyncStorage.removeItem(USER_KEY);
            setUser(null);
            setBalanceCoins(0);
            setNotify({ visible: true, message: 'Bạn đã đăng xuất', type: 'success' });
            DeviceEventEmitter.emit && DeviceEventEmitter.emit('userLoggedOut');
          } catch (err) {
            console.warn('logout error', err);
            setNotify({ visible: true, message: 'Đăng xuất thất bại', type: 'error' });
          }
        },
      },
    ]);
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={BEIGE} />
      <SafeAreaView style={[globalStyles.container, { backgroundColor: BEIGE }]}>
        <Header onAccountPress={() => console.log('Account pressed')} onSearchPress={() => console.log('Search pressed')} />

        <NotificationBanner
          visible={notify.visible}
          message={notify.message}
          type={notify.type}
          onHide={() => setNotify((s) => ({ ...s, visible: false }))}
        />

        <ScrollView style={globalStyles.content} contentContainerStyle={{ paddingBottom: 20 }}>
          <View style={[globalStyles.profileCard, { marginTop: 16, backgroundColor: '#fff' }]}>
            <View style={[globalStyles.profileAvatar, { backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }]}>
              <View style={styles.avatarInner}>
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>
            </View>
            <Text style={[globalStyles.profileName, { color: PRIMARY }]}>{profileName}</Text>
            <Text style={globalStyles.profileEmail}>{user?.email || 'khach@example.com'}</Text>

            <View style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: 12, color: '#6b7280' }}>Số dư ví</Text>
              <Text style={styles.balanceNumber}>
                {balanceCoins.toLocaleString()} coin
              </Text>
              <View style={{ marginTop: 6, flexDirection: 'row' }}>
                <TouchableOpacity onPress={() => setShowTopUpModal(true)} style={[localStyles.walletBtn, { backgroundColor: PRIMARY }]}>
                  <View style={styles.walletBtnInner}>
                    <WalletIcon size={16} color="#fff" />
                    <Text style={styles.walletBtnText}>  Nạp</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => Alert.alert('Lịch sử', 'Tính năng lịch sử tạm (demo)')} style={[localStyles.walletBtn, { backgroundColor: '#f3f4f6' }]}>
                  <Text style={{ color: '#111827', fontWeight: '700' }}>Lịch sử</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={globalStyles.profileStats}>
              <View style={globalStyles.profileStat}>
                <Text style={globalStyles.profileStatNumber}>{familyMembersCount}</Text>
                <Text style={globalStyles.profileStatLabel}>Thành viên</Text>
              </View>
              <View style={[globalStyles.profileStat, globalStyles.profileStatBorder]}>
                <Text style={[globalStyles.profileStatNumber, { color: GOLD }]}>{eventsCount}</Text>
                <Text style={globalStyles.profileStatLabel}>Sự kiện</Text>
              </View>
              <View style={globalStyles.profileStat}>
                <Text style={[globalStyles.profileStatNumber, { color: PRIMARY }]}>{memorialsCount}</Text>
                <Text style={globalStyles.profileStatLabel}>Kỷ niệm</Text>
              </View>
            </View>
          </View>

          <View style={[globalStyles.sectionHeader, { marginTop: 18 }]}>
            <View style={[globalStyles.sectionIndicator, { backgroundColor: PRIMARY }]} />
            <Text style={[globalStyles.sectionTitle, { color: PRIMARY }]}>Quản lý nhanh</Text>
          </View>

          <View style={globalStyles.quickActions}>
            {quickActions.map((action, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  globalStyles.quickActionButton,
                  {
                    backgroundColor: '#fff',
                    borderColor: 'rgba(127,19,19,0.06)',
                    shadowColor: 'transparent',
                    paddingVertical: 12,
                  },
                ]}
                onPress={action.onPress}
              >
                <View style={[styles.quickIconWrap, { backgroundColor: 'rgba(127,19,19,0.06)' }]}>
                  <Text style={[globalStyles.quickActionIcon, { color: PRIMARY, fontSize: 18 }]}>{action.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[globalStyles.quickActionTitle, { color: PRIMARY }]}>{action.label}</Text>
                  <Text style={[globalStyles.quickActionSubtitle, { color: '#6b7280' }]}>{action.count} mục</Text>
                </View>
                <View style={{ justifyContent: 'center' }}>
                  <Text style={{ color: '#9ca3af', fontSize: 12 }}>›</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[globalStyles.menuCard, { borderColor: 'rgba(127,19,19,0.06)' }]}>
            {[
              { 
                label: 'Nạp tiền', 
                action: () => setShowTopUpModal(true),
                icon: <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M3 7h15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3V7z" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /><Path d="M21 9v2" stroke={PRIMARY} strokeWidth="1.6" strokeLinecap="round" /></Svg>
              },
              { 
                label: 'Tạo lời khấn', 
                action: () => setShowCreatePrayerModal(true),
                icon: <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M12 5v14M5 12h14" stroke={PRIMARY} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              },
              { 
                label: 'Kho lời khấn', 
                action: () => setShowPrayerLibraryModal(true),
                icon: <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /><Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              },
              { 
                label: 'Lời khấn đã lưu', 
                action: () => setShowSavedModal(true),
                icon: <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              },
              { 
                label: 'Cửa hàng', 
                action: () => setShowStoreModal(true),
                icon: <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /><Path d="M9 22V12h6v10" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              },
              { 
                label: 'Thông báo', 
                action: () => setNotify({ visible: true, message: 'Chưa có thông báo mới', type: 'success' }),
                icon: <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /><Path d="M13.73 21a2 2 0 0 1-3.46 0" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              },
            ].map((item, i) => (
              <TouchableOpacity key={i} style={[globalStyles.menuItem, { borderBottomColor: 'rgba(127,19,19,0.06)' }]} onPress={() => item.action && item.action()}>
                <View style={[globalStyles.menuIcon, { backgroundColor: 'rgba(127,19,19,0.03)' }]}>
                  {item.icon}
                </View>
                <Text style={[globalStyles.menuLabel, { color: PRIMARY }]}>{item.label}</Text>
                <View style={{ width: 20 }} />
              </TouchableOpacity>
            ))}

            {/* Logout item - separated visually */}
            <View style={{ height: 8 }} />
            <TouchableOpacity onPress={handleLogout} style={[globalStyles.menuItem, { borderBottomColor: 'transparent' }]}>
              <View style={[globalStyles.menuIcon, { backgroundColor: 'rgba(127,19,19,0.03)' }]}>
                <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M16 17l5-5-5-5" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /><Path d="M21 12H9" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /><Path d="M9 19H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3" stroke={PRIMARY} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              </View>
              <Text style={[globalStyles.menuLabel, { color: '#b91c1c', fontWeight: '800' }]}>Đăng xuất</Text>
              <View style={{ width: 20 }} />
            </TouchableOpacity>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>

      {/* TopUp Modal */}
      <Modal visible={showTopUpModal} animationType="slide" onRequestClose={() => setShowTopUpModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Nạp tiền</Text>
            <TouchableOpacity onPress={() => setShowTopUpModal(false)}><CloseIcon /></TouchableOpacity>
          </View>
          <TopUpScreen userId={user?.id || null} onTxUpdate={(tx: any) => handleTxUpdate(tx)} backendBase={BACKEND_BASE} />
        </SafeAreaView>
      </Modal>

      {/* Create Prayer Modal (NEW) */}
      <Modal visible={showCreatePrayerModal} animationType="slide" onRequestClose={() => setShowCreatePrayerModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Tạo lời khấn mới</Text>
            <TouchableOpacity onPress={() => setShowCreatePrayerModal(false)}><CloseIcon /></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <Text style={{ marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Tiêu đề</Text>
            <TextInput placeholder="Ví dụ: Lời khấn cúng giỗ" value={newPrayerTitle} onChangeText={setNewPrayerTitle} style={styles.input} placeholderTextColor="#9CA3AF" />

            <Text style={{ marginTop: 12, marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Nội dung</Text>
            <TextInput
              placeholder="Nhập nội dung lời khấn..."
              value={newPrayerContent}
              onChangeText={setNewPrayerContent}
              style={[styles.input, { height: 140, textAlignVertical: 'top' }]}
              placeholderTextColor="#9CA3AF"
              multiline
            />

            <View style={{ flexDirection: 'row', marginTop: 18, justifyContent: 'space-between' }}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: PRIMARY }]} onPress={handleSavePrayer}>
                <Text style={[styles.actionBtnText, { color: '#fff' }]}>Lưu</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F3F4F6' }]} onPress={() => { setShowCreatePrayerModal(false); }}>
                <Text style={[styles.actionBtnText, { color: '#111827' }]}>Hủy</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Saved prayers modal */}
      <Modal visible={showSavedModal} animationType="slide" onRequestClose={() => setShowSavedModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Lời khấn đã lưu</Text>
            <TouchableOpacity onPress={() => setShowSavedModal(false)}><CloseIcon /></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            {savedPrayers.length === 0 ? (
              <View style={{ padding: 16, backgroundColor: '#fff', borderRadius: 12 }}>
                <Text style={{ color: PRIMARY }}>Bạn chưa lưu lời khấn nào.</Text>
                <TouchableOpacity style={[styles.addEventBtnModal, { marginTop: 12, backgroundColor: PRIMARY }]} onPress={() => { setShowSavedModal(false); setShowCreatePrayerModal(true); }}>
                  <Text style={[styles.addEventBtnText]}>Tạo lời khấn mới</Text>
                </TouchableOpacity>
              </View>
            ) : (
              savedPrayers.map((p, i) => (
                <View key={`${p.title}-${i}`} style={[localStyles.savedPrayerCard, { borderColor: 'rgba(127,19,19,0.12)' }]}>
                  <TouchableOpacity style={{ flex: 1 }} onPress={() => openPrayer(p)}>
                    <Text style={{ fontWeight: '700', color: PRIMARY }}>{p.title}</Text>
                    <Text numberOfLines={1} style={{ color: '#6b7280', marginTop: 4 }}>{p.content}</Text>
                  </TouchableOpacity>
                  <View style={{ justifyContent: 'center' }}>
                    <TouchableOpacity onPress={() => removePrayer(i)} style={{ padding: 6 }}>
                      <Text style={{ color: PRIMARY, fontWeight: '700' }}>Xoá</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* View prayer modal */}
      <Modal visible={!!viewPrayer} animationType="slide" onRequestClose={() => setViewPrayer(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>{viewPrayer?.title}</Text>
            <TouchableOpacity onPress={() => setViewPrayer(null)}><CloseIcon /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <Text style={{ color: '#374151', lineHeight: 22 }}>{viewPrayer?.content}</Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Store modal (NEW) - opens provided StoreSelectionScreen inside a modal */}
      <Modal visible={showStoreModal} animationType="slide" onRequestClose={() => setShowStoreModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Cửa hàng</Text>
            <TouchableOpacity onPress={() => setShowStoreModal(false)}><CloseIcon /></TouchableOpacity>
          </View>

          <StoreSelectionScreen navigation={{ navigate: (_: string, __?: any) => {}, goBack: () => setShowStoreModal(false) } as any} />
        </SafeAreaView>
      </Modal>

      {/* Prayer Library Modal */}
      <Modal visible={showPrayerLibraryModal} animationType="slide" onRequestClose={() => setShowPrayerLibraryModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: BEIGE }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Kho lời khấn</Text>
            <TouchableOpacity onPress={() => setShowPrayerLibraryModal(false)}><CloseIcon /></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <View style={{ backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 16 }}>
              <Text style={{ fontSize: 14, color: '#6b7280', lineHeight: 20 }}>
                💡 Hướng dẫn: Chọn lời khấn phù hợp với nhu cầu của bạn. Mỗi lời khấn đi kèm với hướng dẫn thực hiện chi tiết.
              </Text>
            </View>

            {loadingPrayers ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={PRIMARY} />
                <Text style={{ marginTop: 12, color: '#6b7280' }}>Đang tải...</Text>
              </View>
            ) : prayerLibrary.length === 0 ? (
              <View style={{ padding: 32, alignItems: 'center', backgroundColor: '#fff', borderRadius: 12 }}>
                <Text style={{ fontSize: 48, marginBottom: 12 }}>📖</Text>
                <Text style={{ color: '#6b7280', textAlign: 'center' }}>Chưa có lời khấn nào</Text>
              </View>
            ) : (
              prayerLibrary.map((prayer) => {
                const isPurchased = isPrayerPurchased(prayer);
                const isFree = prayer.price === 0;
                
                return (
                  <TouchableOpacity
                    key={prayer.id}
                    style={{
                      backgroundColor: '#fff',
                      borderRadius: 12,
                      padding: 16,
                      marginBottom: 12,
                      shadowColor: '#000',
                      shadowOpacity: 0.05,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 2 },
                    }}
                    onPress={() => handlePrayerClick(prayer)}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                      <View
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 24,
                          backgroundColor: BEIGE,
                          justifyContent: 'center',
                          alignItems: 'center',
                          marginRight: 12,
                        }}
                      >
                        <Text style={{ fontSize: 24 }}>{prayer.icon}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: '700', color: PRIMARY, marginBottom: 4 }}>{prayer.title}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={{ fontSize: 13, color: GOLD, fontWeight: '600' }}>{prayer.occasion}</Text>
                          {prayer.price > 0 && !isPurchased && (
                            <Text style={{ fontSize: 12, color: '#ef4444', fontWeight: '700' }}>💰 {prayer.price} coin</Text>
                          )}
                          {isPurchased && (
                            <Text style={{ fontSize: 12, color: '#10b981', fontWeight: '700' }}>✓ Đã mua</Text>
                          )}
                        </View>
                      </View>
                      <View style={{ paddingLeft: 8 }}>
                        {isPurchased || isFree ? (
                          <Text style={{ color: PRIMARY, fontSize: 14, fontWeight: '700' }}>Xem</Text>
                        ) : (
                          <Text style={{ color: GOLD, fontSize: 14, fontWeight: '700' }}>Mua</Text>
                        )}
                      </View>
                    </View>

                    <View
                      style={{
                        backgroundColor: BEIGE,
                        padding: 12,
                        borderRadius: 8,
                        borderLeftWidth: 3,
                        borderLeftColor: PRIMARY,
                      }}
                    >
                      <Text style={{ fontSize: 12, color: '#374151', fontWeight: '600', marginBottom: 4 }}>📖 Hướng dẫn:</Text>
                      <Text style={{ fontSize: 12, color: '#6b7280', lineHeight: 18 }} numberOfLines={3}>
                        {prayer.guide}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}

            <View style={{ height: 20 }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Memory Folders Modal */}
      <Modal visible={showFoldersModal} animationType="slide" onRequestClose={() => setShowFoldersModal(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: BEIGE }}>
          <View style={styles.topUpHeader}>
            <Text style={styles.topUpTitle}>Thư mục kỷ niệm</Text>
            <TouchableOpacity onPress={() => setShowFoldersModal(false)}><CloseIcon /></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <TouchableOpacity
              style={{
                backgroundColor: PRIMARY,
                padding: 16,
                borderRadius: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
              onPress={() => setShowCreateFolderModal(true)}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>+ Tạo thư mục mới</Text>
            </TouchableOpacity>

            {memoryFolders.length === 0 ? (
              <View style={{ padding: 32, alignItems: 'center', backgroundColor: '#fff', borderRadius: 12 }}>
                <Text style={{ fontSize: 48, marginBottom: 12 }}>📁</Text>
                <Text style={{ color: '#6b7280', textAlign: 'center' }}>Chưa có thư mục nào.{'\n'}Tạo thư mục để lưu trữ kỷ niệm.</Text>
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                {memoryFolders.map((folder) => (
                  <TouchableOpacity
                    key={folder.id}
                    style={{
                      backgroundColor: '#fff',
                      padding: 16,
                      borderRadius: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      shadowColor: '#000',
                      shadowOpacity: 0.05,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 2 },
                    }}
                    onPress={() => setSelectedFolder(folder)}
                  >
                    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: BEIGE, justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                      <Text style={{ fontSize: 24 }}>{folder.icon}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontWeight: '700', color: PRIMARY }}>{folder.name}</Text>
                      <Text style={{ fontSize: 13, color: '#6b7280', marginTop: 2 }}>{folder.items.length} mục</Text>
                    </View>
                    <TouchableOpacity onPress={() => deleteFolder(folder.id)} style={{ padding: 8 }}>
                      <Text style={{ color: '#ef4444', fontWeight: '700' }}>Xóa</Text>
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Create Folder Modal */}
      <Modal visible={showCreateFolderModal} animationType="fade" transparent onRequestClose={() => setShowCreateFolderModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: PRIMARY, marginBottom: 16 }}>Tạo thư mục mới</Text>
            
            <Text style={{ fontSize: 14, color: '#6b7280', marginBottom: 8 }}>Tên thư mục</Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: '#d1d5db',
                borderRadius: 8,
                padding: 12,
                fontSize: 15,
                marginBottom: 16,
              }}
              placeholder="Nhập tên thư mục..."
              value={newFolderName}
              onChangeText={setNewFolderName}
            />

            <Text style={{ fontSize: 14, color: '#6b7280', marginBottom: 8 }}>Icon (chọn emoji)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
              {['📁', '📷', '🎤', '📝', '❤️', '🎉', '🎂', '👪', '🏠', '✈️', '🎨', '📚'].map((icon) => (
                <TouchableOpacity
                  key={icon}
                  onPress={() => setNewFolderIcon(icon)}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: newFolderIcon === icon ? PRIMARY : '#f3f4f6',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 8,
                  }}
                >
                  <Text style={{ fontSize: 24 }}>{icon}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={() => { setShowCreateFolderModal(false); setNewFolderName(''); setNewFolderIcon('📁'); }}
                style={{ flex: 1, padding: 14, borderRadius: 8, backgroundColor: '#f3f4f6', alignItems: 'center' }}
              >
                <Text style={{ color: '#111827', fontWeight: '700' }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={createFolder}
                style={{ flex: 1, padding: 14, borderRadius: 8, backgroundColor: PRIMARY, alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>Tạo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Folder Detail Modal (Selected Folder) */}
      {selectedFolder && (
        <Modal visible={!!selectedFolder} animationType="slide" onRequestClose={() => setSelectedFolder(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: BEIGE }}>
            <View style={styles.topUpHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ fontSize: 28, marginRight: 8 }}>{selectedFolder.icon}</Text>
                <Text style={styles.topUpTitle}>{selectedFolder.name}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedFolder(null)}><CloseIcon /></TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
                <TouchableOpacity
                  style={{ flex: 1, backgroundColor: PRIMARY, padding: 14, borderRadius: 8, alignItems: 'center' }}
                  onPress={() => uploadImageToAlbum(selectedFolder)}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>📷 Thêm ảnh</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, backgroundColor: GOLD, padding: 14, borderRadius: 8, alignItems: 'center' }}
                  onPress={() => uploadAudioToAlbum(selectedFolder)}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>🎵 Thêm Audio</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={{ backgroundColor: '#fff', padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 16 }}
                onPress={() => addTextNoteToAlbum(selectedFolder)}
              >
                <Text style={{ color: PRIMARY, fontWeight: '700' }}>📝 Thêm văn bản</Text>
              </TouchableOpacity>

              {selectedFolder.items.length === 0 ? (
                <View style={{ padding: 32, alignItems: 'center', backgroundColor: '#fff', borderRadius: 12 }}>
                  <Text style={{ fontSize: 48, marginBottom: 12 }}>📭</Text>
                  <Text style={{ color: '#6b7280', textAlign: 'center' }}>Thư mục trống.{'\n'}Thêm ảnh, ghi âm hoặc văn bản.</Text>
                </View>
              ) : (
                <View style={{ gap: 12 }}>
                  {selectedFolder.items.map((item) => (
                    <View
                      key={item.id}
                      style={{
                        backgroundColor: '#fff',
                        padding: 16,
                        borderRadius: 12,
                        shadowColor: '#000',
                        shadowOpacity: 0.05,
                        shadowRadius: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                        <Text style={{ fontSize: 24, marginRight: 12 }}>
                          {item.type === 'image' ? '📷' : item.type === 'audio' ? '🎤' : '📝'}
                        </Text>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: '700', color: PRIMARY }}>{item.title || 'Không có tiêu đề'}</Text>
                          <Text style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                            {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                          </Text>
                        </View>
                      </View>
                      
                      {/* Display content based on type */}
                      {item.type === 'image' && item.content && (
                        <Image
                          source={{ uri: item.content }}
                          style={{
                            width: '100%',
                            height: 200,
                            borderRadius: 8,
                            backgroundColor: '#f3f4f6',
                          }}
                          resizeMode="cover"
                        />
                      )}
                      
                      {item.type === 'text' && item.content && (
                        <View style={{ backgroundColor: BEIGE, padding: 12, borderRadius: 8, marginTop: 8 }}>
                          <Text style={{ color: '#374151', lineHeight: 20 }}>{item.content}</Text>
                        </View>
                      )}
                      
                      {item.type === 'audio' && item.content && (
                        <View style={{ backgroundColor: '#f3f4f6', padding: 12, borderRadius: 8, marginTop: 8 }}>
                          <Text style={{ fontSize: 12, color: '#6b7280' }}>🎵 Audio file</Text>
                          <Text style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }} numberOfLines={1}>
                            {item.content}
                          </Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  avatarInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: { fontSize: 22, fontWeight: '800', color: '#fff' },
  balanceNumber: { fontSize: 28, fontWeight: '800', color: PRIMARY, marginTop: 6 },
  walletBtnInner: { flexDirection: 'row', alignItems: 'center' },
  walletBtnText: { color: '#fff', fontWeight: '700' },

  walletBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 8,
  },

  savedPrayerCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },

  topUpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(127,19,19,0.06)',
    backgroundColor: 'rgba(127,19,19,0.03)',
    alignItems: 'center',
  },
  topUpTitle: { fontSize: 18, fontWeight: '700', color: PRIMARY },

  notify: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    zIndex: 50,
    elevation: 50,
  },
  notifyText: { color: '#fff', fontWeight: '700', textAlign: 'center' },

  addEventBtnModal: {
    marginTop: 8,
    backgroundColor: '#0EA5A4',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  addEventBtnText: { color: '#fff', fontWeight: '700' },

  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    color: '#0f172a',
  },

  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
    flex: 1,
    marginHorizontal: 6,
    alignItems: 'center',
  },

  quickIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
});

const localStyles = {
  savedPrayerCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  walletBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 8,
  },
};

export default CaNhanScreen;