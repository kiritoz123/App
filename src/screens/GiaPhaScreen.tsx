import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Alert,
  LayoutChangeEvent,
  Platform,
  Image,
  Modal,
  PanResponder,
  GestureResponderEvent,
  PanResponderGestureState,
  DeviceEventEmitter,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TreeCanvas from '../components/TreeCanvas';
import MemberModals from '../components/MemberModals';
import Header from '../components/Header';
import { styles } from './GiaPha/GiaPhaStyles';
import { FamilyMember, Memorial, Tribute, Event } from './GiaPha/type.ts';
import { computeTreeLayout } from './GiaPha/treeLayout.ts';
import API from '../api';

// media deps (ensure installed in project)
import { launchImageLibrary } from 'react-native-image-picker';
import RNFS from 'react-native-fs';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';

// notifications
import notifee, { AndroidImportance, TimestampTrigger, TriggerType } from '@notifee/react-native';

const audioRecorderPlayer = new AudioRecorderPlayer();

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const BASE_NODE_WIDTH = 100;
const BASE_NODE_HEIGHT = 100;

const PREMIUM_STORAGE_KEY = 'giapha_isPremium_v1';
const FAMILY_STORAGE_KEY = 'giapha_family_v1';
const EVENTS_STORAGE_KEY = 'giapha_events_v1';
// KEY TO STORE JWT TOKEN AFTER LOGIN (your login screen must set this)
const AUTH_TOKEN_KEY = 'user_token';

const BEIGE = '#F5E6D0';
const RED = '#E0163D';
const GOLD = '#FBB03B';
const GREEN = '#22c55e';
const MUTED_TEXT = '#374151';

const defaultSampleMembers: FamilyMember[] = [
  { id: '1', name: 'Nguyễn Văn A', role: 'Ông nội', birthYear: '1920', deathYear: '1995', generation: 1, biography: 'Sinh ra tại Hà Nội...', isPremium: true, spouseId: '2', gender: 'male', albums: [], audioNotes: [] },
  { id: '2', name: 'Trần Thị B', role: 'Bà nội', birthYear: '1925', deathYear: '2000', generation: 1, isPremium: true, spouseId: '1', gender: 'female', albums: [], audioNotes: [] },
  { id: '3', name: 'Nguyễn Văn B', role: 'Con trai trưởng', birthYear: '1950', generation: 2, spouseId: '4', gender: 'male', fatherId: '1', motherId: '2', albums: [], audioNotes: [] },
  { id: '4', name: 'Trần Thị C', role: 'Con dâu', birthYear: '1952', generation: 2, spouseId: '3', gender: 'female', albums: [], audioNotes: [] },
  { id: '9', name: 'Nguyễn Thị H', role: 'Con gái út', birthYear: '1960', generation: 2, gender: 'female', fatherId: '1', motherId: '2', spouseId: '10', albums: [], audioNotes: [] },
];

const DEFAULT_MEMBER_FORM = {
  name: '',
  role: '',
  birthYear: '',
  deathYear: '',
  generation: 1,
  biography: '',
  stories: '',
  avatar: '',
  spouseId: '',
  gender: '',
  fatherId: '',
  motherId: ''
};

const DEFAULT_MEMORIAL_FORM: any = { type: 'text', title: '', content: '', images: [] };
const DEFAULT_TRIBUTE_FORM = { type: 'text' as 'text' | 'audio', content: '', author: '' };
const DEFAULT_EVENT_FORM = { title: '', date: '', time: '', type: 'memorial' as 'anniversary' | 'memorial' | 'other', notifyVia: [] as ('sms' | 'email')[], description: '', memberId: '' };

// Change this base URL to your backend address if different
const BACKEND_BASE = 'https://wibu.tokyo/kinhle'; // desired canonical base (includes /kinhle)

const GiaPhaScreen: React.FC = () => {
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [tributes, setTributes] = useState<Tribute[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [familyTreeId, setFamilyTreeId] = useState<number | null>(null);

  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [showEditMemberModal, setShowEditMemberModal] = useState(false);
  const [showMemorialModal, setShowMemorialModal] = useState(false);
  const [showTributeModal, setShowTributeModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showMemberDetail, setShowMemberDetail] = useState(false);

  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [currentTab, setCurrentTab] = useState<'tree' | 'members' | 'events'>('tree');

  const [showPremiumCard, setShowPremiumCard] = useState(true);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [isPremiumUser, setIsPremiumUser] = useState(false);
  const [userBalance, setUserBalance] = useState<number>(0);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  // recording state
  const [isRecording, setIsRecording] = useState(false);
  const [currentRecordPath, setCurrentRecordPath] = useState<string | null>(null);

  // track if initial load is done
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  // Zoom & Pan states (simplified without Animated)
  const [scale, setScale] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);

  const [initialFitDone, setInitialFitDone] = useState(false);
  const scrollViewHorizontalRef = useRef<ScrollView>(null);
  const scrollViewVerticalRef = useRef<ScrollView>(null);
  const [treeRefreshKey, setTreeRefreshKey] = useState(0);
  const [containerSize, setContainerSize] = useState({ width: screenWidth, height: screenHeight * 0.6 });

  const canvasRef = useRef({ width: 0, height: 0, offsetX: 0, offsetY: 0 });
  const containerSizeRef = useRef(containerSize);
  useEffect(() => { containerSizeRef.current = containerSize; }, [containerSize]);

  const [memberForm, setMemberForm] = useState<any>({ ...DEFAULT_MEMBER_FORM });
  const [memorialForm, setMemorialForm] = useState<any>({ ...DEFAULT_MEMORIAL_FORM });
  const [tributeForm, setTributeForm] = useState<any>({ ...DEFAULT_TRIBUTE_FORM });
  const [eventForm, setEventForm] = useState<any>({ ...DEFAULT_EVENT_FORM });

  const apiCall = {
    createMember: async (data: any) => ({ id: Date.now().toString(), ...data }),
    updateMember: async (id: string, data: any) => ({ id, ...data }),
    deleteMember: async (id: string) => ({}),
    createMemorial: async (data: any) => ({ id: Date.now().toString(), ...data, date: new Date().toISOString() }),
    updateMemorial: async (id: string, data: any) => ({ id, ...data, date: new Date().toISOString() }),
    deleteMemorial: async (id: string) => {},
    createTribute: async (data: any) => ({ id: Date.now().toString(), ...data, date: new Date().toISOString() }),
    updateTribute: async (id: string, data: any) => ({ id, ...data, date: new Date().toISOString() }),
    deleteTribute: async (id: string) => {},
    createEvent: async (data: any) => ({ id: Date.now().toString(), ...data }),
    updateEvent: async (id: string, data: any) => ({}),
    deleteEvent: async (id: string) => {},
  };

  // Helper to load user balance from API
  const loadUserBalance = async () => {
    try {
      const token = await getAuthToken();
      if (!token) {
        setIsLoggedIn(false);
        setUserBalance(0);
        return;
      }
      
      setIsLoggedIn(true);
      const res = await fetch(`${BACKEND_BASE}/api/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (res.ok) {
        const data = await res.json();
        const userData = data?.data || data;
        const balanceVND = userData?.balance || 0;
        const balanceCoins = Math.floor(balanceVND / 1000); // 1000 VND = 1 coin
        setUserBalance(balanceCoins);
      } else {
        setIsLoggedIn(false);
        setUserBalance(0);
      }
    } catch (e) {
      console.warn('loadUserBalance error', e);
      setIsLoggedIn(false);
      setUserBalance(0);
    }
  };

  // load premium + family + events
  useEffect(() => {
    (async () => {
      await loadUserBalance();
      
      try {
        const v = await AsyncStorage.getItem(PREMIUM_STORAGE_KEY);
        if (v === '1') {
          setIsPremiumUser(true);
          setShowPremiumCard(false);
        }
      } catch (e) { console.warn('premium load error', e); }

      // Load family tree from backend API
      try {
        const token = await getAuthToken();
        if (token) {
          try {
            const trees = await API.getFamilyTrees();
            console.log('🌳 Family trees response:', JSON.stringify(trees, null, 2));
            
            if (trees && trees.length > 0) {
              const treeId = trees[0].id;
              setFamilyTreeId(treeId);
              
              // Get FULL tree details with complete member info
              const treeDetails = await API.getFamilyTreeById(treeId);
              console.log('🌳 Full tree details:', JSON.stringify(treeDetails, null, 2));
              
              // Map backend members to local format
              const backendMembers = treeDetails.members || [];
              console.log('👥 Backend members count:', backendMembers.length);
              
              // Map backend members to local format (media array is already included in response)
              const mappedMembers = backendMembers.map((m: any) => {
                let avatarUrl = m.avatar || '';
                let albumImages: any[] = [];
                let audioFiles: any[] = [];
                
                // Process media array (already included in backend response)
                const mediaList = m.media || [];
                console.log(`📸 Media for member ${m.name} (ID: ${m.id}):`, mediaList.length, 'items');
                
                mediaList.forEach((media: any) => {
                  const title = (media.title || '').toLowerCase().trim();
                  console.log(`  - Media type: ${media.type}, title: "${media.title}", normalized: "${title}"`);
                  
                  if (media.type === 'image') {
                    // Check for avatar (case-insensitive, flexible matching)
                    if (title.includes('đại diện') || title.includes('avatar')) {
                      // Set as avatar
                      avatarUrl = media.url || media.thumbnailUrl || '';
                      console.log(`    ✅ Set as avatar: ${avatarUrl}`);
                    } else {
                      // All other images go to albums (including "ảnh album", "album", or any title)
                      albumImages.push({
                        id: String(media.id),
                        uri: media.url,
                        thumbnail: media.thumbnailUrl || media.url,
                        description: media.title || '',
                      });
                      console.log(`    ✅ Added to albums: ${media.title}`);
                    }
                  } else if (media.type === 'audio') {
                    // Add to audio notes
                    audioFiles.push({
                      id: String(media.id),
                      uri: media.url,
                      title: media.title || 'Ghi âm',
                      duration: media.duration || 0,
                    });
                    console.log(`    ✅ Added to audio notes: ${media.title}`);
                  }
                });
                
                console.log(`  📊 Result - Avatar: ${avatarUrl ? 'Yes' : 'No'}, Albums: ${albumImages.length}, Audio: ${audioFiles.length}`)
                
                return {
                  id: String(m.id),
                  name: m.name,
                  role: m.role || '',  // role riêng, không dùng relationship
                  birthYear: m.birthDate ? String(new Date(m.birthDate).getFullYear()) : '',
                  deathYear: m.deathDate ? String(new Date(m.deathDate).getFullYear()) : '',
                  generation: m.generation || 1,
                  biography: m.biography || '',
                  stories: '',
                  avatar: avatarUrl,
                  spouseId: m.relationship || '',  // relationship là spouseId
                  gender: m.gender || 'male',
                  fatherId: m.parentId ? String(m.parentId) : '',
                  motherId: '',
                  albums: albumImages,
                  audioNotes: audioFiles,
                  isPremium: false,
                };
              });
              
              console.log('✅ Mapped members:', mappedMembers.length, 'members with media');
              console.log('✅ Setting familyMembers state');
              
              setFamilyMembers(mappedMembers);
              // Save to local cache
              await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(mappedMembers));
              console.log('💾 Saved to AsyncStorage');
            } else {
              // No family tree on backend - user logged in but no data
              // DO NOT load from cache - show empty state with add button
              console.log('ℹ️ User logged in but no family tree in DB - showing empty state');
              setFamilyMembers([]);
              // Clear cache to prevent confusion
              await AsyncStorage.removeItem(FAMILY_STORAGE_KEY);
            }
          } catch (apiError) {
            console.warn('API load family tree error, using cache:', apiError);
            // Fallback to local cache ONLY on API error (network issue)
            const data = await AsyncStorage.getItem(FAMILY_STORAGE_KEY);
            if (data) {
              const parsed = JSON.parse(data);
              if (Array.isArray(parsed)) {
                console.log('📦 Loaded from cache (error fallback):', parsed.length, 'members');
                setFamilyMembers(parsed);
              }
            }
          }
        } else {
          // Not logged in, load from local cache only
          console.log('🔒 Not logged in, loading from cache');
          const data = await AsyncStorage.getItem(FAMILY_STORAGE_KEY);
          if (data) {
            const parsed = JSON.parse(data);
            if (Array.isArray(parsed)) {
              console.log('📦 Loaded from cache (no token):', parsed.length, 'members');
              setFamilyMembers(parsed);
            }
          } else {
            // Not logged in and no cache - load default sample members
            console.log('📦 No cache, loading default sample members');
            setFamilyMembers(defaultSampleMembers);
            await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(defaultSampleMembers));
          }
        }
      } catch (e) { console.warn('family load error', e); }

      try {
        const evRaw = await AsyncStorage.getItem(EVENTS_STORAGE_KEY);
        if (evRaw) {
          const parsedEv = JSON.parse(evRaw);
          if (Array.isArray(parsedEv)) setEvents(parsedEv);
        }
      } catch (e) { console.warn('events load error', e); }

      // Mark data as loaded after all loading is done
      setIsDataLoaded(true);
    })();
  }, []);

  // --- notification helpers for events ---
  async function createNotifeeChannel() {
    try {
      if (!notifee || typeof notifee.createChannel !== 'function') return;
      if (Platform.OS === 'android') {
        await notifee.createChannel({
          id: 'giapha-events',
          name: 'GiaPha events',
          importance: AndroidImportance.DEFAULT,
        });
      }
    } catch (e) {
      console.warn('create channel error', e);
    }
  }

  async function scheduleLocalNotificationForEvent(ev: any) {
    try {
      if (!notifee || typeof notifee.createTriggerNotification !== 'function') return null;
      const [y, m, d] = ev.date.split('-').map(Number);
      const timeParts = (ev.time || '09:00').split(':').map(Number);
      const when = new Date(y, m - 1, d, timeParts[0] || 9, timeParts[1] || 0, 0);
      if (when.getTime() <= Date.now()) return null;

      const trigger: TimestampTrigger = {
        type: TriggerType.TIMESTAMP,
        timestamp: when.getTime(),
      };

      const notificationId = await notifee.createTriggerNotification(
        {
          title: ev.title || 'Nhắc nhở',
          body: `${ev.title} ${ev.time ? '— ' + ev.time : ''}`,
          data: { eventId: ev.id },
          android: {
            channelId: 'giapha-events',
            smallIcon: 'ic_launcher',
            pressAction: { id: 'default' },
          },
          ios: { sound: 'default' },
        },
        trigger
      );

      return notificationId ?? null;
    } catch (e) {
      console.warn('notifee schedule error', e);
      return null;
    }
  }

  async function cancelScheduledNotificationById(notifyId?: string | null) {
    try {
      if (!notifyId) return;
      if ((notifee as any)?.cancelTriggerNotification) {
        await (notifee as any).cancelTriggerNotification(notifyId);
      } else if ((notifee as any)?.cancelNotification) {
        await (notifee as any).cancelNotification(notifyId);
      }
    } catch (e) {
      console.warn('notifee cancel error', e);
    }
  }

  useEffect(() => {
    createNotifeeChannel();
  }, []);

  // persist events whenever they change (but only after initial load)
  useEffect(() => {
    if (!isDataLoaded) return; // Skip persist until initial load is complete
    
    (async () => {
      try {
        await AsyncStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
      } catch (e) {
        console.warn('persist events error', e);
      }
    })();
  }, [events, isDataLoaded]);

  const setPremium = async (value: boolean, skipCoinCheck = false) => {
    if (value && !skipCoinCheck) {
      // Check login first
      const token = await getAuthToken();
      if (!token) {
        Alert.alert(
          'Cần đăng nhập',
          'Bạn cần đăng nhập để nâng cấp Premium.',
          [{ text: 'OK' }]
        );
        return false;
      }

      // Reload balance to ensure fresh data
      await loadUserBalance();
      
      // Check if user has enough coins (50 coins for premium)
      const PREMIUM_COST = 50;
      if (userBalance < PREMIUM_COST) {
        Alert.alert(
          'Không đủ coins',
          `Bạn cần ${PREMIUM_COST} coins để nâng cấp Premium.\nSố dư hiện tại: ${userBalance} coins\n\nVui lòng nạp thêm coins.`,
          [{ text: 'OK' }]
        );
        return false;
      }

      // Deduct coins via API
      try {
        const res = await fetch(`${BACKEND_BASE}/api/user/deduct-coins`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ amount: PREMIUM_COST * 1000, reason: 'Premium Upgrade' }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          Alert.alert('Lỗi', errData?.message || 'Không thể trừ coins. Vui lòng thử lại.');
          return false;
        }

        // Update local balance
        setUserBalance(prev => prev - PREMIUM_COST);
      } catch (e) {
        console.warn('deduct coins error', e);
        Alert.alert('Lỗi', 'Không thể kết nối server. Vui lòng thử lại.');
        return false;
      }
    }

    setIsPremiumUser(value);
    try {
      if (value) {
        await AsyncStorage.setItem(PREMIUM_STORAGE_KEY, '1');
        setShowPremiumCard(false);
      } else {
        await AsyncStorage.removeItem(PREMIUM_STORAGE_KEY);
        setShowPremiumCard(true);
      }
    } catch (e) { console.warn('setPremium error', e); }
    return true;
  };

  const ensurePremiumThen = (action: () => void) => {
    if (isPremiumUser) { action(); return; }
    Alert.alert(
      'Yêu cầu Premium',
      `Tính năng này yêu cầu nâng cấp Premium.\n\nChi phí: 50 coins\nSố dư: ${userBalance} coins\n\nBạn muốn nâng cấp để tiếp tục?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Nâng cấp và tiếp tục',
          onPress: async () => {
            const success = await setPremium(true);
            if (success) {
              setTimeout(() => { action(); }, 150);
              Alert.alert('✅ Thành công', 'Đã nâng cấp Premium!\n-50 coins');
            }
          }
        },
        {
          text: 'Chỉ nâng cấp',
          onPress: async () => {
            const success = await setPremium(true);
            if (success) {
              Alert.alert('✅ Thành công', 'Đã nâng cấp Premium!\n-50 coins');
            }
          }
        }
      ]
    );
  };

  const treeLayout = useMemo(() => computeTreeLayout(familyMembers), [familyMembers]);
  const { personPositions, connections, canvas } = treeLayout;

  useEffect(() => { canvasRef.current = canvas; }, [canvas]);

  // center & fit tree (no animation)
  const centerAndFitTree = (maxScale = 3, minScale = 0.5) => {
    if (!personPositions || personPositions.size === 0) return;
    const bboxMembers = Array.from(personPositions.values());
    if (bboxMembers.length === 0) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    bboxMembers.forEach(({ x, y }: any) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    });

    const contentWidth = Math.max((maxX - minX) + BASE_NODE_WIDTH, 1);
    const contentHeight = Math.max((maxY - minY) + BASE_NODE_HEIGHT, 1);

    const margin = 40;
    const cont = containerSizeRef.current || containerSize;
    const availableW = Math.max(cont.width - margin, 50);
    const availableH = Math.max(cont.height - margin, 50);

    const scaleToFit = Math.min(availableW / contentWidth, availableH / contentHeight, 1.5);
    const targetScale = Math.max(minScale, Math.min(scaleToFit, maxScale));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const panXUnscaled = (cont.width / (2 * targetScale)) - (centerX + (canvas.offsetX || 0));
    const panYUnscaled = (cont.height / (2 * targetScale)) - (centerY + (canvas.offsetY || 0));

    const contentWScaled = Math.max(canvas.width * targetScale, 1);
    const contentHScaled = Math.max(canvas.height * targetScale, 1);
    const minXPostScale = Math.min(0, cont.width - contentWScaled);
    const minYPostScale = Math.min(0, cont.height - contentHScaled);
    const minXUnscaled = minXPostScale / targetScale;
    const minYUnscaled = minYPostScale / targetScale;
    const clampedPanX = Math.max(minXUnscaled, Math.min(0, panXUnscaled));
    const clampedPanY = Math.max(minYUnscaled, Math.min(0, panYUnscaled));

    setScale(targetScale);
    setPanX(clampedPanX);
    setPanY(clampedPanY);
    setInitialFitDone(true);
  };

  // center on a specific node (no animation)
  const centerOnNode = (memberId: string, desiredScale = 1.6) => {
    if (!personPositions || !personPositions.has(memberId)) return;
    const pos = personPositions.get(memberId) as any;
    const cont = containerSizeRef.current || containerSize;

    const targetScale = Math.max(0.5, Math.min(desiredScale, 3));

    const centerX = pos.x;
    const centerY = pos.y;

    const panXUnscaled = (cont.width / (2 * targetScale)) - (centerX + (canvas.offsetX || 0));
    const panYUnscaled = (cont.height / (2 * targetScale)) - (centerY + (canvas.offsetY || 0));

    const contentWScaled = Math.max(canvas.width * targetScale, 1);
    const contentHScaled = Math.max(canvas.height * targetScale, 1);
    const minXPostScale = Math.min(0, cont.width - contentWScaled);
    const minYPostScale = Math.min(0, cont.height - contentHScaled);
    const minXUnscaled = minXPostScale / targetScale;
    const minYUnscaled = minYPostScale / targetScale;
    const clampedPanX = Math.max(minXUnscaled, Math.min(0, panXUnscaled));
    const clampedPanY = Math.max(minYUnscaled, Math.min(0, panYUnscaled));

    setScale(targetScale);
    setPanX(clampedPanX);
    setPanY(clampedPanY);
  };

  useEffect(() => {
    if (!personPositions || personPositions.size === 0) return;
    if (initialFitDone) return;
    if (!containerSize.width || !containerSize.height) return;
    centerAndFitTree();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personPositions, canvas, containerSize, initialFitDone]);

  useEffect(() => {
    if (currentTab === 'tree') {
      setTimeout(() => centerAndFitTree(), 60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab]);

  const handleZoomIn = () => {
    const newScale = Math.min(scale + 0.3, 3);
    setScale(newScale);
  };
  const handleZoomOut = () => {
    const newScale = Math.max(scale - 0.3, 0.5);
    setScale(newScale);
  };

  // Pan gesture handling for smooth dragging
  const lastPan = useRef({ x: 0, y: 0 });
  
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Allow movement if there's any drag
        return Math.abs(gestureState.dx) > 2 || Math.abs(gestureState.dy) > 2;
      },
      onPanResponderGrant: () => {
        // Store current pan values when touch starts
        lastPan.current = { x: panX, y: panY };
      },
      onPanResponderMove: (evt: GestureResponderEvent, gestureState: PanResponderGestureState) => {
        // Calculate delta from gesture (without dividing by scale first)
        const dx = gestureState.dx;
        const dy = gestureState.dy;
        
        // Calculate new pan values based on initial position + delta (scaled)
        const newPanX = lastPan.current.x + dx / scale;
        const newPanY = lastPan.current.y + dy / scale;
        
        console.log('Pan Move:', { dx, dy, newPanX, newPanY, scale });
        
        setPanX(newPanX);
        setPanY(newPanY);
      },
      onPanResponderRelease: () => {
        // Gesture ended
      },
    })
  ).current;

  const onTreeContainerLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== containerSize.width || height !== containerSize.height) {
      setContainerSize({ width, height });
      setInitialFitDone(false);
      setTimeout(() => centerAndFitTree(), 60);
    }
  };

  // ---------- Helper: get token ----------
  const getAuthToken = async (): Promise<string | null> => {
    try {
      const t = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      return t;
    } catch (e) {
      console.warn('getAuthToken error', e);
      return null;
    }
  };

  // ---------- Filename/mime helpers ----------
  const getExtensionFromMimeOrUri = (mimeType: string | undefined, uri: string) => {
    if (mimeType) {
      const parts = mimeType.split('/');
      if (parts.length === 2) {
        const ext = parts[1].split('+')[0];
        if (ext === 'jpeg') return '.jpg';
        if (ext === 'mpeg') return '.mp3';
        return '.' + ext;
      }
    }
    // fallback from uri
    const match = uri.match(/\.(jpg|jpeg|png|gif|mp4|m4a|mp3|wav)(\?.*)?$/i);
    if (match) return '.' + match[1].toLowerCase();
    return '.jpg';
  };

  const sanitizeFilename = (name: string) => {
    // replace spaces and unsafe chars
    return name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-\.]/g, '');
  };

  // ---------- URL normalization ----------
  const cleanReturnedUrl = (rawUrl: any) => {
    try {
      if (!rawUrl) return null;
      let u = String(rawUrl).trim();

      // remove '/download' if present
      u = u.replace(/\/download/gi, '');

      // parse BACKEND_BASE
      let base: URL | null = null;
      try {
        base = new URL(BACKEND_BASE);
      } catch (e) {
        base = null;
      }

      // If starts with '/', treat as relative to base
      if (u.startsWith('/')) {
        if (base) {
          const basePath = (base.pathname || '').replace(/\/$/, '');
          return encodeURI(`${base.origin}${basePath}${u}`);
        }
        // If no base, just encode relative path (not common)
        return encodeURI(u);
      }

      // If not absolute (no scheme), prefix with base
      if (!/^https?:\/\//i.test(u)) {
        if (base) {
          const basePath = (base.pathname || '').replace(/\/$/, '');
          return encodeURI(`${base.origin}${basePath}/${u.replace(/^\/+/, '')}`);
        }
        return encodeURI(u);
      }

      // u is absolute URL
      let urlObj: URL;
      try {
        urlObj = new URL(u);
      } catch (e) {
        return encodeURI(u);
      }

      // If base parsed and hostname matches, construct final URL using base.origin (so protocol + host match BACKEND_BASE)
      if (base && urlObj.hostname === base.hostname) {
        const basePath = (base.pathname || '').replace(/\/$/, ''); // e.g. '/kinhle' or ''
        // ensure returned path includes basePath
        let finalPath = urlObj.pathname;
        if (basePath) {
          if (!finalPath.startsWith(basePath + '/') && finalPath !== basePath) {
            finalPath = `${basePath}${finalPath.startsWith('/') ? '' : '/'}${finalPath}`;
          }
        }
        // rebuild using base.origin to ensure protocol matches BACKEND_BASE (e.g., https)
        const finalUrl = `${base.origin}${finalPath}${urlObj.search || ''}${urlObj.hash || ''}`;
        return encodeURI(finalUrl);
      }

      // Different host: return as-is (encoded)
      return encodeURI(urlObj.toString());
    } catch (e) {
      try { return encodeURI(String(rawUrl)); } catch { return String(rawUrl); }
    }
  };

  // ---------- Download remote to local cache (fallback) ----------
  const downloadRemoteToLocal = async (url: string) => {
    try {
      if (!url) return null;
      // derive filename
      const parts = url.split('/').filter(Boolean);
      let filename = parts.length ? parts[parts.length - 1] : `img_${Date.now()}.jpg`;
      filename = sanitizeFilename(filename);
      const dest = `${RNFS.CachesDirectoryPath}/${filename}`;

      // if already exists, return path
      const exists = await RNFS.exists(dest);
      if (exists) {
        return Platform.OS === 'android' ? `file://${dest}` : dest;
      }

      const download = RNFS.downloadFile({ fromUrl: url, toFile: dest });
      const res = await download.promise;
      if (res && (res.statusCode === 200 || res.statusCode === 201)) {
        return Platform.OS === 'android' ? `file://${dest}` : dest;
      } else {
        // cleanup if partial file exists
        try { if (await RNFS.exists(dest)) await RNFS.unlink(dest); } catch {}
        return null;
      }
    } catch (e) {
      console.warn('downloadRemoteToLocal error', e);
      return null;
    }
  };

  // helper to safe-encode image URIs for RN Image (avoid double-encoding)
  const safeImageUri = (uri?: string | null) => {
    if (!uri) return uri;
    try {
      if (uri.includes('%')) return uri;
      return encodeURI(uri);
    } catch (e) {
      return uri;
    }
  };

  const uploadFileToServer = async (uri: string, filename: string, mimeType: string, token?: string | null) => {
    try {
      if (!token) {
        return { ok: false, status: 401, message: 'No token' };
      }
      const form = new FormData();
      // @ts-ignore - React Native FormData file object
      form.append('file', {
        uri,
        type: mimeType,
        name: filename,
      });

      const res = await fetch(`${BACKEND_BASE}/api/user/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          // Do NOT set Content-Type; let RN set the multipart boundary
        },
        body: form,
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        return { ok: false, status: res.status, message: (json && json.message) || 'Upload failed', raw: json };
      }

      // backend returns file.url in our earlier server code OR returns direct url
      let fileUrl = json?.file?.url || json?.url || (json && (json.file || {}).url) || null;
      if (!fileUrl && json && typeof json === 'string') {
        fileUrl = json;
      }

      // Normalize returned URL (always use BACKEND_BASE origin + path if host matches)
      const cleaned = cleanReturnedUrl(fileUrl);
      return { ok: true, status: res.status, data: { file: { url: cleaned } }, raw: json };
    } catch (e: any) {
      console.warn('uploadFileToServer error', e);
      return { ok: false, status: 500, message: e.message || 'Upload error' };
    }
  };

  // --- image pick handler (upload to backend API) ---
  const pickImageForMember = async (memberId: string | null, mode: 'avatar' | 'album' = 'album'): Promise<string | null> => {
    try {
      // Check premium for album uploads (avatar is always allowed)
      if (!isPremiumUser && mode === 'album') {
        Alert.alert(
          'Nâng cấp Premium',
          'Tính năng upload ảnh album chỉ dành cho tài khoản Premium. Nâng cấp ngay để sử dụng!',
          [{ text: 'Đóng', style: 'cancel' }]
        );
        return null;
      }

      const res = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
      });

      if (res.didCancel) return null;
      const asset = res.assets && res.assets[0];
      if (!asset || !asset.uri) return null;
      const uri = asset.uri;

      // Check if user is logged in
      const token = await getAuthToken();
      if (!token) {
        Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để upload ảnh lên server.');
        return null;
      }

      // If no memberId (adding new member), just return local URI
      if (!memberId) {
        return uri;
      }

      try {
        // Ensure family tree exists on backend
        let currentFamilyTreeId = familyTreeId;
        if (!currentFamilyTreeId) {
          try {
            const trees = await API.getFamilyTrees();
            if (trees && trees.length > 0) {
              currentFamilyTreeId = trees[0].id;
              setFamilyTreeId(currentFamilyTreeId);
            } else {
              // Create new family tree
              const newTree = await API.createFamilyTree({
                name: 'Gia đình của tôi',
                description: 'Cây gia phả gia đình',
                isPrivate: true,
              });
              currentFamilyTreeId = newTree.familyTree?.id || newTree.id;
              setFamilyTreeId(currentFamilyTreeId);
            }
          } catch (treeError) {
            console.warn('Failed to get/create family tree:', treeError);
          }
        }

        // Ensure member exists on backend
        const member = familyMembers.find(m => m.id === memberId);
        if (member && currentFamilyTreeId) {
          try {
            // Try to get member from backend
            await API.getFamilyMemberById(memberId);
          } catch (memberError: any) {
            // Member doesn't exist on backend, create it
            if (memberError?.response?.status === 404) {
              try {
                await API.addFamilyMember(currentFamilyTreeId, {
                  name: member.name,
                  gender: member.gender || 'male',
                  birthDate: member.birthYear ? `${member.birthYear}-01-01` : undefined,
                  deathDate: member.deathYear ? `${member.deathYear}-01-01` : undefined,
                  biography: member.biography,
                  relationship: member.role,
                  generation: member.generation || 1,
                  parentId: member.fatherId || member.motherId || undefined,
                });
                console.log('✅ Created member on backend:', member.name);
              } catch (createError) {
                console.warn('Failed to create member on backend:', createError);
              }
            }
          }
        }

        // Create FormData for upload
        const formData = new FormData();
        formData.append('file', {
          uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
          type: asset.type || 'image/jpeg',
          name: asset.fileName || `image_${Date.now()}.jpg`,
        } as any);
        formData.append('title', mode === 'avatar' ? 'Ảnh đại diện' : 'Ảnh album');

        // Upload to backend API
        const uploadResult = await API.uploadMediaForMember(memberId, formData);
        const mediaUrl = uploadResult?.media?.url;

        if (!mediaUrl) {
          Alert.alert('Lỗi', 'Upload thất bại');
          return null;
        }

        console.log('✅ Uploaded image:', mediaUrl);

        // Update member data
        const nextMembers = familyMembers.map(m => {
          if (m.id !== memberId) return m;
          const existingAlbums = Array.isArray((m as any).albums) ? [...(m as any).albums] : [];
          if (!existingAlbums.includes(mediaUrl)) existingAlbums.push(mediaUrl);
          
          if (mode === 'avatar') {
            return { ...m, avatar: mediaUrl, albums: existingAlbums } as any;
          } else {
            return { ...m, albums: existingAlbums } as any;
          }
        });

        setFamilyMembers(nextMembers);
        const fresh = nextMembers.find(mm => mm.id === memberId) || null;
        setSelectedMember(fresh);

        // Save to AsyncStorage
        await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(nextMembers));
        DeviceEventEmitter.emit('giaPhaUpdated');

        return mediaUrl;
      } catch (uploadError: any) {
        console.error('Upload error:', uploadError);
        Alert.alert('Lỗi upload', uploadError?.response?.data?.message || uploadError?.response?.data?.error || 'Không thể upload ảnh');
        return null;
      }
    } catch (e) {
      console.warn('pickImage error', e);
      Alert.alert('Lỗi', 'Không thể chọn ảnh');
      return null;
    }
  };

  // --- RECORDING AUDIO & UPLOAD ---
  // startRecording -> will create file in app storage
  const startRecordingForMember = async (memberId: string) => {
    if (!memberId) {
      Alert.alert('Lỗi', 'Vui lòng chọn thành viên trước khi ghi âm.');
      return;
    }
    try {
      const token = await getAuthToken();
      if (!token) {
        Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để upload ghi âm lên server.');
        return;
      }

      setIsRecording(true);

      // path: use cache dir
      const path = Platform.select({
        ios: `${RNFS.DocumentDirectoryPath}/record_${Date.now()}.m4a`,
        android: `${RNFS.ExternalCachesDirectoryPath}/record_${Date.now()}.mp4`,
      }) as string;

      // start recorder (AudioRecorderPlayer will create file at given path)
      await audioRecorderPlayer.startRecorder(path);
      audioRecorderPlayer.addRecordBackListener((e) => {
        // optional: update UI (duration)
        return;
      });

      setCurrentRecordPath(path);
    } catch (e) {
      console.warn('startRecording error', e);
      setIsRecording(false);
      Alert.alert('Lỗi', 'Không thể bắt đầu ghi âm. Kiểm tra quyền Microphone.');
    }
  };

  const stopRecordingAndUpload = async (memberId: string) => {
    if (!isRecording) return null;
    try {
      const result = await audioRecorderPlayer.stopRecorder();
      audioRecorderPlayer.removeRecordBackListener();
      setIsRecording(false);
      const recordedPath = result || currentRecordPath;
      setCurrentRecordPath(null);

      if (!recordedPath) {
        Alert.alert('Lỗi', 'Không tìm thấy file ghi âm');
        return null;
      }

      const token = await getAuthToken();
      if (!token) {
        Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để upload ghi âm lên server.');
        return null;
      }

      // mime type for uploaded audio; choose a generic audio/mp4 or audio/m4a
      const filename = `record_${Date.now()}.m4a`;
      const mimeType = 'audio/m4a';

      // On Android path might not have file:// prefix; ensure uri is correct for fetch
      const uri = Platform.OS === 'android' && !recordedPath.startsWith('file://') ? `file://${recordedPath}` : recordedPath;

      const up = await uploadFileToServer(uri, filename, mimeType, token);
      if (!up.ok) {
        Alert.alert('Upload thất bại', up.message || 'Không thể upload ghi âm');
        return null;
      }

      let fileUrl = up.data?.file?.url || null;
      if (!fileUrl) {
        Alert.alert('Upload thất bại', 'Server không trả về đường dẫn file');
        return null;
      }

      // Normalize and optionally download (similar logic to images)
      try { fileUrl = cleanReturnedUrl(fileUrl) || fileUrl; } catch {}
      // save to member audioNotes
      const nextMembers = familyMembers.map(m => {
        if (m.id !== memberId) return m;
        const existing = Array.isArray(m.audioNotes) ? [...m.audioNotes] : [];
        existing.push(fileUrl);
        return { ...m, audioNotes: existing };
      });

      setFamilyMembers(nextMembers);
      const fresh = nextMembers.find(mm => mm.id === memberId) || null;
      setSelectedMember(fresh);
      try {
        await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(nextMembers));
        DeviceEventEmitter.emit('giaPhaUpdated');
      } catch (e) {
        console.warn('persist family (audio) error', e);
      }

      Alert.alert('Đã upload', 'Ghi âm đã được upload và lưu vào hồ sơ thành viên.');
      return fileUrl;
    } catch (e) {
      console.warn('stopRecordingAndUpload error', e);
      setIsRecording(false);
      Alert.alert('Lỗi', 'Không thể dừng ghi âm/upload');
      return null;
    }
  };

  // If you want to upload an existing audio file from library instead:
  const pickAudioAndUploadForMember = async (memberId: string) => {
    try {
      // Check premium for audio uploads
      if (!isPremiumUser) {
        Alert.alert(
          'Nâng cấp Premium',
          'Tính năng upload ghi âm chỉ dành cho tài khoản Premium. Nâng cấp ngay để sử dụng!',
          [{ text: 'Đóng', style: 'cancel' }]
        );
        return null;
      }

      // You may use a library to pick audio files; as a simple fallback, ask user to provide a file path
      // Here we'll attempt to use image picker with audio (some platforms may not support)
      const res = await launchImageLibrary({
        mediaType: 'mixed',
        selectionLimit: 1,
      });
      if (res.didCancel) return null;
      const asset = res.assets && res.assets[0];
      if (!asset || !asset.uri) return null;

      const uri = asset.uri;
      const filename = asset.fileName || `audio_${Date.now()}.m4a`;
      const mimeType = asset.type || 'audio/m4a';
      const token = await getAuthToken();
      if (!token) {
        Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để upload ghi âm lên server.');
        return null;
      }

      const up = await uploadFileToServer(uri, filename, mimeType, token);
      if (!up.ok) {
        Alert.alert('Upload thất bại', up.message || 'Không thể upload ghi âm');
        return null;
      }

      let fileUrl = up.data?.file?.url || null;
      if (!fileUrl) {
        Alert.alert('Upload thất bại', 'Server không trả về đường dẫn file');
        return null;
      }
      try { fileUrl = cleanReturnedUrl(fileUrl) || fileUrl; } catch {}

      const nextMembers = familyMembers.map(m => {
        if (m.id !== memberId) return m;
        const existing = Array.isArray(m.audioNotes) ? [...m.audioNotes] : [];
        existing.push(fileUrl);
        return { ...m, audioNotes: existing };
      });

      setFamilyMembers(nextMembers);
      const fresh = nextMembers.find(mm => mm.id === memberId) || null;
      setSelectedMember(fresh);
      try {
        await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(nextMembers));
        DeviceEventEmitter.emit('giaPhaUpdated');
      } catch (e) {
        console.warn('persist family (audio) error', e);
      }

      Alert.alert('Đã upload', 'Ghi âm đã được upload và lưu vào hồ sơ thành viên.');
      return fileUrl;
    } catch (e) {
      console.warn('pickAudioAndUploadForMember error', e);
      Alert.alert('Lỗi', 'Không thể chọn/upload ghi âm');
      return null;
    }
  };

  // When user taps a node: center on node and open detail modal with data from state
  const onPressNode = async (member: FamilyMember) => {
    if (!member) return;
    centerOnNode(member.id, 1.6);
    
    // Use data from state (already loaded with media from backend)
    const freshest = familyMembers.find(m => m.id === member.id) || member;
    console.log('📋 Opening detail for:', freshest.name);
    console.log('📸 Albums count:', (freshest as any).albums?.length || 0);
    console.log('🎵 Audio notes count:', (freshest as any).audioNotes?.length || 0);
    
    setSelectedMember(freshest);
    setShowMemberDetail(true);
  };

  // Member CRUD + other handlers (unchanged logic) ...
  const resetMemberForm = () => { setMemberForm({ ...DEFAULT_MEMBER_FORM }); setSelectedMember(null); };
  const validateMemberForm = (form: any) => {
    if (!form || !form.name || form.name.trim().length < 2) { Alert.alert('Lỗi', 'Vui lòng nhập tên hợp lệ (ít nhất 2 ký tự).'); return false; }
    if (!form.gender || (form.gender !== 'male' && form.gender !== 'female')) { Alert.alert('Lỗi', 'Vui lòng chọn giới tính.'); return false; }
    if (!form.generation || typeof form.generation !== 'number' || form.generation <= 0) { Alert.alert('Lỗi', 'Vui lòng chọn thế hệ hợp lệ.'); return false; }
    if (form.birthYear && !/^\d{3,4}$/.test(String(form.birthYear))) { Alert.alert('Lỗi', 'Năm sinh không hợp lệ (ví dụ: 1980).'); return false; }
    if (form.deathYear && !/^\d{3,4}$/.test(String(form.deathYear))) { Alert.alert('Lỗi', 'Năm mất không hợp lệ (ví dụ: 1995).'); return false; }
    return true;
  };

  const handleAddMember = async () => {
    if (!validateMemberForm(memberForm)) return;
    
    // Check free tier limit: max 4 members
    if (!isPremiumUser && familyMembers.length >= 4) {
      Alert.alert(
        'Nâng cấp Premium',
        'Bạn đã đạt giới hạn 4 thành viên cho tài khoản miễn phí. Nâng cấp Premium để thêm không giới hạn thành viên.',
        [
          { text: 'Đóng', style: 'cancel' },
        ]
      );
      return;
    }
    
    try {
      const token = await getAuthToken();
      if (!token) {
        Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để thêm thành viên.');
        return;
      }

      // Ensure family tree exists
      let currentFamilyTreeId = familyTreeId;
      if (!currentFamilyTreeId) {
        try {
          const trees = await API.getFamilyTrees();
          if (trees && trees.length > 0) {
            currentFamilyTreeId = trees[0].id;
            setFamilyTreeId(currentFamilyTreeId);
          } else {
            // Create new family tree
            const newTree = await API.createFamilyTree({
              name: 'Gia đình của tôi',
              description: 'Cây gia phả gia đình',
              isPrivate: true,
            });
            currentFamilyTreeId = newTree.familyTree?.id || newTree.id;
            setFamilyTreeId(currentFamilyTreeId);
          }
        } catch (treeError) {
          console.warn('Failed to get/create family tree:', treeError);
          Alert.alert('Lỗi', 'Không thể tạo cây gia phả');
          return;
        }
      }

      // Prepare data for backend API
      const backendData = {
        name: memberForm.name,
        gender: memberForm.gender || 'male',
        birthDate: memberForm.birthYear ? `${memberForm.birthYear}-01-01` : undefined,
        deathDate: memberForm.deathYear ? `${memberForm.deathYear}-01-01` : undefined,
        biography: memberForm.biography,
        relationship: memberForm.spouseId || undefined,  // relationship = spouseId
        role: memberForm.role || undefined,  // role riêng (Ông nội, Bà nội...)
        generation: memberForm.generation || 1,
        parentId: memberForm.fatherId || memberForm.motherId || undefined,
        avatar: memberForm.avatar || undefined,
      };

      // POST to backend
      const result = await API.addFamilyMember(currentFamilyTreeId, backendData);
      const backendMember = result.member || result;

      // Create local member object with backend ID
      const created = {
        id: String(backendMember.id),
        name: memberForm.name,
        role: memberForm.role || '',
        birthYear: memberForm.birthYear || '',
        deathYear: memberForm.deathYear || '',
        generation: memberForm.generation || 1,
        biography: memberForm.biography || '',
        stories: memberForm.stories || '',
        avatar: memberForm.avatar || '',
        spouseId: memberForm.spouseId || '',
        gender: memberForm.gender || 'male',
        fatherId: memberForm.fatherId || '',
        motherId: memberForm.motherId || '',
        albums: [],
        audioNotes: [],
        isPremium: false,
      };

      const next = [...familyMembers, created];
      
      // If this member has a spouse, update the spouse's relationship too
      if (memberForm.spouseId) {
        const spouseIndex = next.findIndex(m => m.id === memberForm.spouseId);
        if (spouseIndex !== -1) {
          // Update spouse's spouseId to point back to this new member
          next[spouseIndex] = { ...next[spouseIndex], spouseId: String(backendMember.id) };
          
          // Also update spouse on backend
          try {
            await API.updateFamilyMember(currentFamilyTreeId, memberForm.spouseId, {
              relationship: String(backendMember.id),
            });
            console.log(`✅ Updated spouse relationship: ${memberForm.spouseId} <-> ${backendMember.id}`);
          } catch (spouseUpdateErr) {
            console.warn('Failed to update spouse relationship on backend:', spouseUpdateErr);
          }
        }
      }
      
      setFamilyMembers(next);
      
      try {
        await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(next));
        DeviceEventEmitter.emit('giaPhaUpdated');
      } catch (e) {
        console.warn('persist family (add) error', e);
      }

      setShowAddMemberModal(false);
      resetMemberForm();
      setInitialFitDone(false);
      Alert.alert('✅ Thành công', 'Đã thêm thành viên vào gia phả');
    } catch (e: any) {
      console.error('Add member error:', e);
      Alert.alert('Lỗi', e?.response?.data?.message || e?.response?.data?.error || 'Không thể thêm thành viên');
    }
  };

  const handleUpdateMember = async () => {
    if (!selectedMember) { Alert.alert('Lỗi', 'Không có thành viên để cập nhật.'); return; }
    if (!validateMemberForm(memberForm)) return;
    try {
      const token = await getAuthToken();
      if (!token) {
        Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để cập nhật thành viên.');
        return;
      }

      // Prepare data for backend API
      const backendData = {
        name: memberForm.name,
        gender: memberForm.gender || 'male',
        birthDate: memberForm.birthYear ? `${memberForm.birthYear}-01-01` : undefined,
        deathDate: memberForm.deathYear ? `${memberForm.deathYear}-01-01` : undefined,
        biography: memberForm.biography,
        relationship: memberForm.spouseId || undefined,  // relationship = spouseId
        role: memberForm.role || undefined,  // role riêng (Ông nội, Bà nội...)
        generation: memberForm.generation || 1,
        parentId: memberForm.fatherId || memberForm.motherId || undefined,
        avatar: memberForm.avatar || undefined,
      };

      // PUT to backend
      await API.updateFamilyMember(selectedMember.id, backendData);

      // Update local state
      const updated = {
        ...selectedMember,
        name: memberForm.name,
        role: memberForm.role,
        birthYear: memberForm.birthYear,
        deathYear: memberForm.deathYear,
        generation: memberForm.generation,
        biography: memberForm.biography,
        stories: memberForm.stories,
        avatar: memberForm.avatar,
        spouseId: memberForm.spouseId,
        gender: memberForm.gender,
        fatherId: memberForm.fatherId,
        motherId: memberForm.motherId,
      };

      const next = familyMembers.map(p => p.id === selectedMember.id ? updated : p);
      
      // Handle spouse relationship update (bidirectional)
      const oldSpouseId = selectedMember.spouseId;
      const newSpouseId = memberForm.spouseId;
      
      if (oldSpouseId !== newSpouseId) {
        // Remove old spouse link
        if (oldSpouseId) {
          const oldSpouseIndex = next.findIndex(m => m.id === oldSpouseId);
          if (oldSpouseIndex !== -1) {
            next[oldSpouseIndex] = { ...next[oldSpouseIndex], spouseId: '' };
            try {
              await API.updateFamilyMember(oldSpouseId, { relationship: null });
              console.log(`✅ Removed old spouse link: ${oldSpouseId}`);
            } catch (e) {
              console.warn('Failed to remove old spouse link:', e);
            }
          }
        }
        
        // Add new spouse link
        if (newSpouseId) {
          const newSpouseIndex = next.findIndex(m => m.id === newSpouseId);
          if (newSpouseIndex !== -1) {
            next[newSpouseIndex] = { ...next[newSpouseIndex], spouseId: selectedMember.id };
            try {
              await API.updateFamilyMember(newSpouseId, { relationship: selectedMember.id });
              console.log(`✅ Added new spouse link: ${selectedMember.id} <-> ${newSpouseId}`);
            } catch (e) {
              console.warn('Failed to add new spouse link:', e);
            }
          }
        }
      }
      
      setFamilyMembers(next);
      
      try {
        await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(next));
        DeviceEventEmitter.emit('giaPhaUpdated');
      } catch (e) {
        console.warn('persist family (update) error', e);
      }

      setShowEditMemberModal(false);
      resetMemberForm();
      setInitialFitDone(false);
      Alert.alert('✅ Thành công', 'Đã cập nhật thông tin thành viên');
    } catch (e: any) {
      console.error('Update member error:', e);
      Alert.alert('Lỗi', e?.response?.data?.message || e?.response?.data?.error || 'Không thể cập nhật thành viên');
    }
  };

  const handleDeleteMember = async (id: string) => {
    const member = familyMembers.find(m => m.id === id);
    if (!member) return;
    Alert.alert('Xóa thành viên', `Bạn có chắc muốn xóa ${member.name}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa', style: 'destructive', onPress: async () => {
          try {
            const token = await getAuthToken();
            if (token) {
              // DELETE from backend
              try {
                await API.deleteFamilyMember(id);
                console.log('✅ Deleted member from backend:', id);
              } catch (backendError) {
                console.warn('Backend delete error (continuing with local delete):', backendError);
              }
            }

            // Update local state
            const next = familyMembers.filter(m => m.id !== id).map(m => {
              if (m.spouseId === id) return { ...m, spouseId: '' };
              const upd: any = { ...m };
              if (m.fatherId === id) upd.fatherId = '';
              if (m.motherId === id) upd.motherId = '';
              return upd;
            });
            setFamilyMembers(next);
            
            try {
              await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(next));
              DeviceEventEmitter.emit('giaPhaUpdated');
            } catch (e) {
              console.warn('persist family (delete) error', e);
            }

            setMemorials(prev => prev.filter(r => r.memberId !== id));
            setTributes(prev => prev.filter(r => r.memberId !== id));
            if (selectedMember?.id === id) { setShowMemberDetail(false); resetMemberForm(); }
            setInitialFitDone(false);
            Alert.alert('✅ Thành công', 'Đã xóa thành viên');
          } catch (e: any) {
            console.error('Delete member error:', e);
            Alert.alert('Lỗi', 'Không thể xóa thành viên');
          }
        }
      }
    ]);
  };

  const openEditModal = (member: FamilyMember) => {
    const freshest = familyMembers.find(m => m.id === member.id) || member;
    setSelectedMember(freshest);
    setMemberForm({
      name: freshest.name || '',
      role: freshest.role || '',
      birthYear: freshest.birthYear || '',
      deathYear: freshest.deathYear || '',
      generation: freshest.generation || 1,
      biography: freshest.biography || '',
      stories: (freshest as any).stories || '',
      avatar: freshest.avatar || '',
      spouseId: freshest.spouseId || '',
      gender: freshest.gender || '',
      fatherId: freshest.fatherId || '',
      motherId: freshest.motherId || '',
      albums: freshest.albums || [],
      audioNotes: freshest.audioNotes || [],
    });
    setShowEditMemberModal(true);
  };

  const openMemberDetail = (member: FamilyMember) => {
    onPressNode(member);
  };

  const closeMemberDetail = () => {
    setShowMemberDetail(false);
    // Reset tree về vị trí ban đầu
    setTimeout(() => {
      setTreeRefreshKey(prev => prev + 1);
      centerAndFitTree();
    }, 100);
  };

  const getSpouseName = (spouseId?: string) => {
    if (!spouseId) return null;
    const spouse = familyMembers.find(m => m.id === spouseId);
    return spouse ? spouse.name : null;
  };

  const requestOpenMemorial = () => { ensurePremiumThen(() => { if (!selectedMember) { Alert.alert('Lỗi', 'Vui lòng chọn thành viên trước khi thêm kỷ niệm.'); return; } setShowMemorialModal(true); }); };
  const requestOpenTribute = () => { ensurePremiumThen(() => { if (!selectedMember) { Alert.alert('Lỗi', 'Vui lòng chọn thành viên trước khi thêm lời viếng.'); return; } setShowTributeModal(true); }); };

  const safeMemberForm = memberForm ?? { ...DEFAULT_MEMBER_FORM };
  const safeMemorialForm = memorialForm ?? { ...DEFAULT_MEMORIAL_FORM };
  const safeTributeForm = tributeForm ?? { ...DEFAULT_TRIBUTE_FORM };
  const safeEventForm = eventForm ?? { ...DEFAULT_EVENT_FORM };
  const safeSelectedMember = selectedMember ?? null;

  const handleSelectTab = (tab: 'tree' | 'members' | 'events') => {
    setCurrentTab(tab);
    if (tab === 'tree') {
      setTimeout(() => centerAndFitTree(), 60);
    }
  };

  const renderInitials = (name?: string) => {
    if (!name) return '?';
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  };

  const handleDeleteEvent = async (id: string) => {
    Alert.alert('Xóa sự kiện', 'Bạn có chắc muốn xóa sự kiện này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa', style: 'destructive', onPress: async () => {
          try {
            const ev = events.find(e => e.id === id);
            if (ev && ev.notifyId) {
              await cancelScheduledNotificationById(ev.notifyId);
            }
            const next = events.filter(e => e.id !== id);
            setEvents(next);
            await AsyncStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(next));
            DeviceEventEmitter.emit('giaPhaUpdated');
          } catch (e) {
            console.warn('delete event error', e);
          }
        }
      }
    ]);
  };

  // ADD event from MemberModals (or events tab)
  const handleAddEvent = async () => {
    if (!eventForm || !eventForm.title || !eventForm.date) {
      Alert.alert('Lỗi', 'Vui lòng nhập tiêu đề và chọn ngày cho sự kiện.');
      return;
    }
    try {
      const payload = { ...eventForm };
      const created = await apiCall.createEvent(payload);
      await createNotifeeChannel();
      const notifyId = await scheduleLocalNotificationForEvent({ ...created, title: created.title, date: created.date, time: created.time });
      const createdWithNotify = { ...created, notifyId: notifyId || null };
      const next = [createdWithNotify, ...events];
      setEvents(next);
      await AsyncStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(next));
      DeviceEventEmitter.emit('giaPhaUpdated');
      setShowEventModal(false);
      setEventForm({ ...DEFAULT_EVENT_FORM, memberId: eventForm.memberId || '' });
      Alert.alert('Đã tạo', 'Sự kiện đã được lưu và (nếu khả dụng) lập lịch thông báo.');
    } catch (e) {
      console.warn('add event error', e);
      Alert.alert('Lỗi', 'Không thể tạo sự kiện');
    }
  };

  // center on a specific node and open event modal (used by detail quick action)
  const openEventForMember = (member?: FamilyMember) => {
    if (!member) return;
    setShowEventModal(true);
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    setEventForm({ ...DEFAULT_EVENT_FORM, title: `Giỗ ${member.name}`, date: iso, memberId: member.id });
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={BEIGE} translucent={false} />
      <SafeAreaView style={{ flex: 1, backgroundColor: BEIGE }}>
        <Header onAccountPress={() => console.log('Account pressed')} onSearchPress={() => console.log('Search pressed')} />

        {/* Tabs: beige band under header for seamless top area */}
        <View style={{ backgroundColor: BEIGE, borderBottomWidth: 1, borderBottomColor: '#efe7dd' }}>
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tab, currentTab === 'tree' && styles.tabActive, { flex: 1, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }]}
              onPress={() => handleSelectTab('tree')}
              activeOpacity={0.8}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: GOLD, marginRight: 8 }} />
              <Text style={[styles.tabText, currentTab === 'tree' && styles.tabTextActive]}>Cây gia phả</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, currentTab === 'members' && styles.tabActive, { flex: 1, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }]}
              onPress={() => handleSelectTab('members')}
              activeOpacity={0.8}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: RED, marginRight: 8 }} />
              <Text style={[styles.tabText, currentTab === 'members' && styles.tabTextActive]}>Thành viên</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, currentTab === 'events' && styles.tabActive, { flex: 1, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }]}
              onPress={() => handleSelectTab('events')}
              activeOpacity={0.8}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: GOLD, marginRight: 8 }} />
              <Text style={[styles.tabText, currentTab === 'events' && styles.tabTextActive]}>Sự kiện</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ flex: 1, backgroundColor: BEIGE }}>
          {currentTab === 'tree' && (
            <View key={treeRefreshKey} style={{ flex: 1 }} onLayout={onTreeContainerLayout}>
              {showPremiumCard && (
                <View style={[styles.floatingPremium, { backgroundColor: '#fff8ef', borderColor: GOLD }]}>
                  <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: GOLD, justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ color: '#fff', fontWeight: '700' }}>P</Text>
                  </View>
                  <View style={{ marginLeft: 8, flex: 1 }}>
                    <Text style={styles.floatingPremiumText}>Premium</Text>
                    <Text style={{ color: MUTED_TEXT, fontSize: 12 }}>Số dư: {userBalance} coins</Text>
                  </View>
                  <TouchableOpacity 
                    style={[styles.floatingPremiumUpgrade, { backgroundColor: RED }]} 
                    onPress={() => setShowPremiumModal(true)}
                  >
                    <Text style={[styles.floatingPremiumUpgradeText, { color: '#fff' }]}>Nâng cấp</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.zoomControls}>
                <TouchableOpacity style={[styles.zoomButton, scale <= 0.5 && styles.zoomButtonDisabled]} onPress={handleZoomOut} disabled={scale <= 0.5}>
                  <Text style={styles.zoomButtonText}>−</Text>
                </TouchableOpacity>
                <View style={{ width: 8 }} />
                <TouchableOpacity style={[styles.zoomButton, scale >= 3 && styles.zoomButtonDisabled]} onPress={handleZoomIn} disabled={scale >= 3}>
                  <Text style={styles.zoomButtonText}>+</Text>
                </TouchableOpacity>
              </View>

              <ScrollView 
                ref={scrollViewHorizontalRef}
                horizontal
                scrollEnabled={true}
                showsHorizontalScrollIndicator={false}
                removeClippedSubviews={false}
                style={{ flex: 1, backgroundColor: '#fff', margin: 12, borderRadius: 12 }}
              >
                <ScrollView 
                  ref={scrollViewVerticalRef}
                  scrollEnabled={true}
                  showsVerticalScrollIndicator={false}
                  removeClippedSubviews={false}
                  contentContainerStyle={{ paddingBottom: 100, paddingRight: 100 }}
                >
                  <View
                    style={{
                      transform: [
                        { translateX: panX },
                        { translateY: panY },
                        { scale },
                      ],
                    }}
                  >
                    <TreeCanvas personPositions={personPositions} connections={connections} canvas={canvas} onPressNode={onPressNode} scale={1} />
                  </View>

                  {(!personPositions || personPositions.size === 0 || familyMembers.length === 0) && (
                    <View style={[styles.centerEmptyContainer, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }]} pointerEvents="box-none">
                      <TouchableOpacity style={styles.centerAddButton} onPress={() => setShowAddMemberModal(true)}>
                        <Text style={styles.centerAddIcon}>＋</Text>
                        <Text style={styles.centerAddText}>Thêm thành viên</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </ScrollView>
              </ScrollView>
            </View>
          )}

          {currentTab === 'members' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16 }}>
                <View style={{ width: 8, height: 24, backgroundColor: RED, borderRadius: 4, marginRight: 8 }} />
                <Text style={{ fontSize: 16, fontWeight: '700', color: MUTED_TEXT }}>Thành viên gia đình</Text>
                <View style={{ flex: 1 }} />
                <TouchableOpacity style={{ backgroundColor: RED, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }} onPress={() => { resetMemberForm(); setShowAddMemberModal(true); }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>+ Thêm</Text>
                </TouchableOpacity>
              </View>

              {familyMembers.map((member: FamilyMember) => (
                <View key={member.id} style={[styles.memberCardList, { backgroundColor: '#fff', marginHorizontal: 12, marginBottom: 12, padding: 12, borderRadius: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6 }]}>
                  <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={() => openMemberDetail(member)}>
                    <TouchableOpacity onPress={() => openEditModal(member)} activeOpacity={0.8}>
                      <View style={[
                        { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
                        { backgroundColor: member.gender === 'male' ? GOLD : member.gender === 'female' ? RED : '#D1C4B7' }
                      ]}>
                        {member.avatar ? (
                          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                          // @ts-ignore
                          <Image
                            source={{ uri: safeImageUri(member.avatar) }}
                            style={{ width: 64, height: 64, borderRadius: 32 }}
                            onLoad={() => console.log('Image loaded for member', member.id, member.avatar)}
                            onError={(e) => console.warn('Image load error', member.id, member.avatar, e.nativeEvent)}
                          />
                        ) : (
                          <Text style={{ fontSize: 20, color: '#fff', fontWeight: '700' }}>{renderInitials(member.name)}</Text>
                        )}
                      </View>
                    </TouchableOpacity>

                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827' }}>{member.name}</Text>
                        {member.isPremium && <Text style={{ fontSize: 13, color: '#B97A00', marginLeft: 8 }}> (Premium)</Text>}
                      </View>
                      <Text style={{ fontSize: 14, color: '#6b7280', marginTop: 2 }}>{member.role}</Text>
                      <Text style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>{member.birthYear} - {member.deathYear || 'Hiện tại'}</Text>
                      {getSpouseName(member.spouseId) && <Text style={{ fontSize: 12, color: RED, marginTop: 2, fontStyle: 'italic' }}>Vợ/Chồng: {getSpouseName(member.spouseId)}</Text>}
                    </View>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row' }}>
                    <TouchableOpacity style={{ paddingHorizontal: 12, height: 40, justifyContent: 'center', alignItems: 'center', borderRadius: 8, backgroundColor: '#f3f4f6', marginRight: 8 }} onPress={() => openEditModal(member)}>
                      <Text style={{ fontSize: 14, color: '#111827' }}>Sửa</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={{ paddingHorizontal: 12, height: 40, justifyContent: 'center', alignItems: 'center', borderRadius: 8, backgroundColor: '#fff0f1' }} onPress={() => handleDeleteMember(member.id)}>
                      <Text style={{ fontSize: 14, color: '#B91C1C' }}>Xóa</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}

          {currentTab === 'events' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: 8, height: 24, backgroundColor: RED, borderRadius: 4, marginRight: 8 }} />
                  <Text style={{ fontSize: 16, fontWeight: '700', color: MUTED_TEXT }}>Sự kiện & Ngày giỗ</Text>
                </View>
                <TouchableOpacity style={{ backgroundColor: RED, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }} onPress={() => { setShowEventModal(true); setEventForm({ ...DEFAULT_EVENT_FORM }); }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>+ Tạo</Text>
                </TouchableOpacity>
              </View>

              {events.length === 0 ? (
                <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 32, margin: 16, alignItems: 'center' }}>
                  <View style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: '#fff7f7', justifyContent: 'center', alignItems: 'center', marginBottom: 12 }}>
                    <Text style={{ color: RED, fontWeight: '700' }}>—</Text>
                  </View>
                  <Text style={{ fontSize: 16, color: '#6b7280', fontWeight: '600' }}>Chưa có sự kiện nào</Text>
                  <Text style={{ fontSize: 13, color: '#9ca3af', marginTop: 4 }}>Thêm sự kiện để nhận thông báo</Text>
                </View>
              ) : events.map(event => (
                <View key={event.id} style={{ backgroundColor: '#fff', borderRadius: 12, padding: 16, marginHorizontal: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <View style={{ width: 48, height: 48, backgroundColor: '#fff8f0', borderRadius: 8, justifyContent: 'center', alignItems: 'center' }}>
                      <View style={{ width: 28, height: 28, borderRadius: 6, backgroundColor: RED, justifyContent: 'center', alignItems: 'center' }}>
                        <Text style={{ color: '#fff', fontWeight: '700' }}>{event.title ? event.title.charAt(0).toUpperCase() : 'S'}</Text>
                      </View>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontWeight: '700', color: '#1f2937' }}>{event.title}</Text>
                      <Text style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>{event.date} {event.time ? `— ${event.time}` : ''}</Text>
                      {event.notifyVia && event.notifyVia.length > 0 && <Text style={{ fontSize: 11, color: GOLD, marginTop: 4 }}>Thông báo: {event.notifyVia.join(', ').toUpperCase()}</Text>}
                    </View>
                  </View>
                  <TouchableOpacity style={{ paddingHorizontal: 12, height: 40, justifyContent: 'center', alignItems: 'center', borderRadius: 8, backgroundColor: '#fff0f1' }} onPress={() => handleDeleteEvent(event.id)}>
                    <Text style={{ fontSize: 14, color: '#b91c1c' }}>Xóa</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}
        </View>

        <MemberModals
          showAddMemberModal={showAddMemberModal}
          showEditMemberModal={showEditMemberModal}
          showMemorialModal={showMemorialModal}
          showTributeModal={showTributeModal}
          showEventModal={showEventModal}
          showMemberDetail={showMemberDetail}
          familyMembers={familyMembers}
          selectedMember={safeSelectedMember}
          memberForm={safeMemberForm}
          memorialForm={safeMemorialForm}
          tributeForm={safeTributeForm}
          eventForm={safeEventForm}
          memorials={memorials}
          tributes={tributes}
          events={events}
          setShowAddMemberModal={setShowAddMemberModal}
          setShowEditMemberModal={setShowEditMemberModal}
          setShowMemorialModal={setShowMemorialModal}
          setShowTributeModal={setShowTributeModal}
          setShowEventModal={setShowEventModal}
          setShowMemberDetail={closeMemberDetail}
          setMemberForm={setMemberForm}
          setMemorialForm={setMemorialForm}
          setTributeForm={setTributeForm}
          setEventForm={setEventForm}
          handleAddMember={handleAddMember}
          handleUpdateMember={handleUpdateMember}
          handleDeleteMember={handleDeleteMember}
          handleAddMemorial={() => {}}
          handleUpdateMemorial={() => {}}
          handleDeleteMemorial={() => {}}
          handleAddTribute={() => {}}
          handleUpdateTribute={() => {}}
          handleDeleteTribute={() => {}}
          handleAddEvent={handleAddEvent}
          handleDeleteEvent={handleDeleteEvent}
          openEditModal={openEditModal}
          openMemberDetail={openMemberDetail}
          requestOpenMemorial={requestOpenMemorial}
          requestOpenTribute={requestOpenTribute}

          // media handlers passed to MemberModals
          pickImageForMember={pickImageForMember}
          startRecordingForMember={startRecordingForMember}
          stopRecordingAndUpload={stopRecordingAndUpload}
          pickAudioAndUploadForMember={pickAudioAndUploadForMember}
        />

        {/* Premium Modal */}
        <Modal visible={showPremiumModal} transparent animationType="fade" onRequestClose={() => setShowPremiumModal(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ 
              backgroundColor: '#fff', 
              borderRadius: 20, 
              width: '90%', 
              maxWidth: 400,
              padding: 24,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 10,
            }}>
              {/* Header */}
              <View style={{ alignItems: 'center', marginBottom: 24 }}>
                <View style={{ 
                  width: 60, 
                  height: 60, 
                  borderRadius: 30, 
                  backgroundColor: GOLD, 
                  justifyContent: 'center', 
                  alignItems: 'center',
                  marginBottom: 12,
                }}>
                  <Text style={{ fontSize: 32, color: '#fff' }}>👑</Text>
                </View>
                <Text style={{ fontSize: 24, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 }}>
                  Nâng cấp Premium
                </Text>
                <Text style={{ fontSize: 14, color: MUTED_TEXT, textAlign: 'center' }}>
                  Mở khóa tất cả tính năng cao cấp
                </Text>
              </View>

              {/* Balance */}
              <View style={{ 
                backgroundColor: '#f5f5f5', 
                padding: 12, 
                borderRadius: 12, 
                marginBottom: 20,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
                <Text style={{ fontSize: 14, color: MUTED_TEXT }}>Số dư hiện tại:</Text>
                <Text style={{ fontSize: 18, fontWeight: '700', color: GOLD }}>
                  {userBalance} coins
                </Text>
              </View>

              {/* Plans */}
              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
                {/* 1 Month Plan */}
                <TouchableOpacity 
                  style={{
                    flex: 1,
                    backgroundColor: '#fff',
                    borderWidth: 2,
                    borderColor: GOLD,
                    borderRadius: 16,
                    padding: 16,
                    alignItems: 'center',
                  }}
                  onPress={async () => {
                    if (userBalance < 50) {
                      Alert.alert('Không đủ coins', `Bạn cần 50 coins để mua gói này.\nSố dư hiện tại: ${userBalance} coins`);
                      return;
                    }
                    Alert.alert(
                      'Xác nhận',
                      'Mua gói Premium 1 tháng với 50 coins?',
                      [
                        { text: 'Hủy', style: 'cancel' },
                        {
                          text: 'Mua',
                          onPress: async () => {
                            const success = await setPremium(true);
                            if (success) {
                              setShowPremiumModal(false);
                              Alert.alert('✅ Thành công', 'Bạn đã nâng cấp Premium 1 tháng!\n-50 coins');
                            }
                          }
                        }
                      ]
                    );
                  }}
                >
                  <Text style={{ fontSize: 16, fontWeight: '700', color: GOLD, marginBottom: 8 }}>
                    1 Tháng
                  </Text>
                  <Text style={{ fontSize: 32, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 }}>
                    50
                  </Text>
                  <Text style={{ fontSize: 14, color: MUTED_TEXT }}>coins</Text>
                </TouchableOpacity>

                {/* 3 Months Plan - BEST VALUE */}
                <TouchableOpacity 
                  style={{
                    flex: 1,
                    backgroundColor: GOLD,
                    borderRadius: 16,
                    padding: 16,
                    alignItems: 'center',
                    position: 'relative',
                  }}
                  onPress={async () => {
                    if (userBalance < 130) {
                      Alert.alert('Không đủ coins', `Bạn cần 130 coins để mua gói này.\nSố dư hiện tại: ${userBalance} coins`);
                      return;
                    }
                    Alert.alert(
                      'Xác nhận',
                      'Mua gói Premium 3 tháng với 130 coins?',
                      [
                        { text: 'Hủy', style: 'cancel' },
                        {
                          text: 'Mua',
                          onPress: async () => {
                            const success = await setPremium(true);
                            if (success) {
                              setShowPremiumModal(false);
                              Alert.alert('✅ Thành công', 'Bạn đã nâng cấp Premium 3 tháng!\n-130 coins');
                            }
                          }
                        }
                      ]
                    );
                  }}
                >
                  <View style={{
                    position: 'absolute',
                    top: -8,
                    backgroundColor: RED,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#fff' }}>TIẾT KIỆM</Text>
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: '#fff', marginBottom: 8 }}>
                    3 Tháng
                  </Text>
                  <Text style={{ fontSize: 32, fontWeight: '700', color: '#fff', marginBottom: 4 }}>
                    130
                  </Text>
                  <Text style={{ fontSize: 14, color: '#fff', opacity: 0.9 }}>coins</Text>
                  <Text style={{ fontSize: 11, color: '#fff', opacity: 0.8, marginTop: 4 }}>
                    (~43 coins/tháng)
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Features */}
              <View style={{ marginBottom: 20 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: MUTED_TEXT, marginBottom: 8 }}>
                  ✨ Quyền lợi Premium:
                </Text>
                {[
                  'Thêm không giới hạn thành viên',
                  'Upload ảnh album không giới hạn',
                  'Ghi âm và lưu trữ kỷ niệm',
                  'Thêm ghi chú văn bản',
                ].map((feature, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={{ color: GREEN, marginRight: 8, fontSize: 14 }}>✓</Text>
                    <Text style={{ fontSize: 13, color: '#1a1a1a' }}>{feature}</Text>
                  </View>
                ))}
              </View>

              {/* Close Button */}
              <TouchableOpacity 
                style={{
                  backgroundColor: '#f5f5f5',
                  padding: 14,
                  borderRadius: 12,
                  alignItems: 'center',
                }}
                onPress={() => setShowPremiumModal(false)}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: MUTED_TEXT }}>Đóng</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </>
  );
};

export default GiaPhaScreen;