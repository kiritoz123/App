// GiaPhaScreen.tsx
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
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TreeCanvas from '../components/TreeCanvas';
import MemberModals from '../components/MemberModals';
import Header from '../components/Header';
import { styles } from './GiaPha/GiaPhaStyles';
import { FamilyMember, Memorial, Tribute, Event } from './GiaPha/type.ts';
import { computeTreeLayout } from './GiaPha/treeLayout.ts';

// media deps (ensure installed in project)
import { launchImageLibrary } from 'react-native-image-picker';
import RNFS from 'react-native-fs';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const BASE_NODE_WIDTH = 100;
const BASE_NODE_HEIGHT = 100;

const PREMIUM_STORAGE_KEY = 'giapha_isPremium_v1';
const FAMILY_STORAGE_KEY = 'giapha_family_v1';

// Palette
const BEIGE = '#F5E6D0';
const RED = '#E0163D';
const GOLD = '#FBB03B';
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
const DEFAULT_EVENT_FORM = { title: '', date: '', time: '', type: 'memorial' as 'anniversary' | 'memorial' | 'other', notifyVia: [] as ('sms' | 'email')[], description: '' };

const GiaPhaScreen: React.FC = () => {
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(defaultSampleMembers as any);
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [tributes, setTributes] = useState<Tribute[]>([]);
  const [events, setEvents] = useState<Event[]>([]);

  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [showEditMemberModal, setShowEditMemberModal] = useState(false);
  const [showMemorialModal, setShowMemorialModal] = useState(false);
  const [showTributeModal, setShowTributeModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showMemberDetail, setShowMemberDetail] = useState(false);

  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [currentTab, setCurrentTab] = useState<'tree' | 'members' | 'events'>('tree');

  const [showPremiumCard, setShowPremiumCard] = useState(true);
  const [isPremiumUser, setIsPremiumUser] = useState(false);

  // Zoom & Pan states (simplified without Animated)
  const [scale, setScale] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);

  const [initialFitDone, setInitialFitDone] = useState(false);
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
    updateEvent: async (id: string, data: any) => {},
    deleteEvent: async (id: string) => {},
  };

  useEffect(() => {
    (async () => {
      try {
        const v = await AsyncStorage.getItem(PREMIUM_STORAGE_KEY);
        if (v === '1') {
          setIsPremiumUser(true);
          setShowPremiumCard(false);
        }
      } catch (e) {}
      try {
        const data = await AsyncStorage.getItem(FAMILY_STORAGE_KEY);
        if (data) {
          const parsed = JSON.parse(data);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setFamilyMembers(parsed);
          }
        }
      } catch (e) {}
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await AsyncStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(familyMembers));
      } catch (e) {}
    })();
  }, [familyMembers]);

  const setPremium = async (value: boolean) => {
    setIsPremiumUser(value);
    try {
      if (value) {
        await AsyncStorage.setItem(PREMIUM_STORAGE_KEY, '1');
        setShowPremiumCard(false);
      } else {
        await AsyncStorage.removeItem(PREMIUM_STORAGE_KEY);
        setShowPremiumCard(true);
      }
    } catch (e) {}
  };

  const ensurePremiumThen = (action: () => void) => {
    if (isPremiumUser) { action(); return; }
    Alert.alert(
      'Premium required',
      'Tính năng này yêu cầu nâng cấp Premium. Bạn muốn nâng cấp để tiếp tục?',
      [
        { text: 'Không', style: 'cancel' },
        {
          text: 'Nâng cấp và tiếp tục', onPress: async () => {
            await setPremium(true);
            setTimeout(() => { action(); }, 150);
            Alert.alert('Đã nâng cấp', 'Bạn đã được cấp quyền sử dụng tính năng Premium (demo).');
          }
        },
        {
          text: 'Chỉ nâng cấp', onPress: async () => {
            await setPremium(true);
            Alert.alert('Đã nâng cấp', 'Bạn đã được cấp quyền sử dụng tính năng Premium (demo).');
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

  const onTreeContainerLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== containerSize.width || height !== containerSize.height) {
      setContainerSize({ width, height });
      setInitialFitDone(false);
      setTimeout(() => centerAndFitTree(), 60);
    }
  };

  // --- image pick handler (no audio) ---
  const pickImageForMember = async (memberId: string | null, mode: 'avatar' | 'album' = 'album'): Promise<string | null> => {
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
      });

      if (res.didCancel) return null;
      const asset = res.assets && res.assets[0];
      if (!asset || !asset.uri) return null;
      const uri = asset.uri;

      // If adding a new member (memberId null), just return the uri so Add modal can set memberForm
      if (!memberId) {
        return uri;
      }

      // Build nextMembers and update both state and selectedMember for immediate sync (no stale UI)
      setFamilyMembers(prev => {
        const next = prev.map(m => {
          if (m.id !== memberId) return m;
          const existingAlbums = Array.isArray(m.albums) ? [...m.albums] : [];
          if (!existingAlbums.includes(uri)) existingAlbums.push(uri);
          if (mode === 'avatar') {
            return { ...m, avatar: uri, albums: existingAlbums };
          } else {
            return { ...m, albums: existingAlbums };
          }
        });
        // update selectedMember to the freshest object so UI reading selectedMember shows updated albums/avatar
        const fresh = next.find(mm => mm.id === memberId) || null;
        setSelectedMember(fresh);
        return next;
      });

      // return uri as confirmation to caller
      return uri;
    } catch (e) {
      console.warn('pickImage error', e);
      Alert.alert('Lỗi', 'Không thể chọn ảnh');
      return null;
    }
  };

  // When user taps a node: center on node, then open detail modal
  const onPressNode = (member: FamilyMember) => {
    if (!member) return;
    centerOnNode(member.id, 1.6);
    setTimeout(() => {
      // ensure selectedMember is the latest object from familyMembers (to get updated avatar/albums)
      const freshest = familyMembers.find(m => m.id === member.id) || member;
      setSelectedMember(freshest);
      setShowMemberDetail(true);
    }, 100);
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
    try {
      const payload = { ...memberForm, spouseId: memberForm.spouseId || undefined, fatherId: memberForm.fatherId || undefined, motherId: memberForm.motherId || undefined, albums: memberForm.albums || [], audioNotes: memberForm.audioNotes || [] };
      const created = await apiCall.createMember(payload);
      setFamilyMembers(prev => [...prev, created]);
      setShowAddMemberModal(false);
      resetMemberForm();
      setInitialFitDone(false);
    } catch (e) { Alert.alert('Lỗi', 'Không thể thêm thành viên'); }
  };

  const handleUpdateMember = async () => {
    if (!selectedMember) { Alert.alert('Lỗi', 'Không có thành viên để cập nhật.'); return; }
    if (!validateMemberForm(memberForm)) return;
    try {
      const updated = await apiCall.updateMember(selectedMember.id, memberForm);
      setFamilyMembers(prev => prev.map(p => p.id === selectedMember.id ? { ...p, ...updated } : p));
      setShowEditMemberModal(false);
      resetMemberForm();
      setInitialFitDone(false);
    } catch (e) { Alert.alert('Lỗi', 'Không thể cập nhật thành viên'); }
  };

  const handleDeleteMember = async (id: string) => {
    const member = familyMembers.find(m => m.id === id);
    if (!member) return;
    Alert.alert('Xóa thành viên', `Bạn có chắc muốn xóa ${member.name}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa', style: 'destructive', onPress: async () => {
          try {
            await apiCall.deleteMember(id);
            setFamilyMembers(prev => prev.filter(m => m.id !== id).map(m => {
              if (m.spouseId === id) return { ...m, spouseId: '' };
              const upd: any = { ...m };
              if (m.fatherId === id) upd.fatherId = '';
              if (m.motherId === id) upd.motherId = '';
              return upd;
            }));
            setMemorials(prev => prev.filter(r => r.memberId !== id));
            setTributes(prev => prev.filter(r => r.memberId !== id));
            if (selectedMember?.id === id) { setShowMemberDetail(false); resetMemberForm(); }
            setInitialFitDone(false);
          } catch (e) { Alert.alert('Lỗi', 'Không thể xóa thành viên'); }
        }
      }
    ]);
  };

  const openEditModal = (member: FamilyMember) => {
    // use freshest member data from state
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

  const handleDeleteEvent = (id: string) => {
    Alert.alert('Xóa sự kiện', 'Bạn có chắc muốn xóa sự kiện này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa', style: 'destructive', onPress: () => {
          setEvents(prev => prev.filter(e => e.id !== id));
        }
      }
    ]);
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
            <View style={{ flex: 1 }} onLayout={onTreeContainerLayout}>
              {showPremiumCard && (
                <View style={[styles.floatingPremium, { backgroundColor: '#fff8ef', borderColor: GOLD }]}>
                  <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: GOLD, justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ color: '#fff', fontWeight: '700' }}>P</Text>
                  </View>
                  <View style={{ marginLeft: 8 }}>
                    <Text style={styles.floatingPremiumText}>Premium</Text>
                    <Text style={{ color: MUTED_TEXT, fontSize: 12 }}>Tính năng nâng cao</Text>
                  </View>
                  <TouchableOpacity style={[styles.floatingPremiumUpgrade, { backgroundColor: RED }]} onPress={() => {
                    Alert.alert('Nâng cấp Premium', 'Bạn có muốn nâng cấp Premium không?', [
                      { text: 'Hủy', style: 'cancel' },
                      { text: 'Nâng cấp', onPress: async () => { await setPremium(true); Alert.alert('Đã nâng cấp', 'Bạn đã nâng cấp Premium (demo).'); } }
                    ]);
                  }}>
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

              <View style={{ flex: 1, backgroundColor: '#fff', overflow: 'hidden', margin: 12, borderRadius: 12 }}>
                <View
                  style={{
                    transform: [
                      { translateX: panX * scale },
                      { translateY: panY * scale },
                      { scale },
                    ],
                    alignSelf: 'flex-start',
                  }}
                >
                  <TreeCanvas personPositions={personPositions} connections={connections} canvas={canvas} onPressNode={onPressNode} scale={1} />
                </View>

                {(!personPositions || personPositions.size === 0 || familyMembers.length === 0) && (
                  <View style={styles.centerEmptyContainer} pointerEvents="box-none">
                    <TouchableOpacity style={styles.centerAddButton} onPress={() => setShowAddMemberModal(true)}>
                      <Text style={styles.centerAddIcon}>＋</Text>
                      <Text style={styles.centerAddText}>Thêm thành viên</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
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
                          <Image source={{ uri: member.avatar }} style={{ width: 64, height: 64, borderRadius: 32 }} />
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
                <TouchableOpacity style={{ backgroundColor: RED, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }} onPress={() => setShowEventModal(true)}>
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
                      {event.notifyVia.length > 0 && <Text style={{ fontSize: 11, color: GOLD, marginTop: 4 }}>Thông báo: {event.notifyVia.join(', ').toUpperCase()}</Text>}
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
          setShowMemberDetail={setShowMemberDetail}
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
          handleAddEvent={() => {}}
          handleDeleteEvent={() => {}}
          openEditModal={openEditModal}
          openMemberDetail={openMemberDetail}
          requestOpenMemorial={requestOpenMemorial}
          requestOpenTribute={requestOpenTribute}

          // media handlers passed to MemberModals (no audio)
          pickImageForMember={pickImageForMember}
        />
      </SafeAreaView>
    </>
  );
};

export default GiaPhaScreen;