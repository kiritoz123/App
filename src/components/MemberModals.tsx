import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  Alert,
  FlatList,
  ActivityIndicator,
  SafeAreaView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FamilyMember, Memorial, Tribute, Event } from '../screens/GiaPha/type';
import { styles as sharedStyles } from '../screens/GiaPha/GiaPhaStyles';
import { Calendar } from 'react-native-calendars';

type Props = {
  showAddMemberModal: boolean;
  showEditMemberModal: boolean;
  showMemorialModal: boolean;
  showTributeModal: boolean;
  showEventModal: boolean;
  showMemberDetail: boolean;

  familyMembers: FamilyMember[];
  selectedMember: FamilyMember | null;
  memberForm: any;
  memorialForm: any;
  tributeForm: any;
  eventForm: any;
  memorials: Memorial[];
  tributes: Tribute[];
  events: Event[];

  setShowAddMemberModal: (v: boolean) => void;
  setShowEditMemberModal: (v: boolean) => void;
  setShowMemorialModal: (v: boolean) => void;
  setShowTributeModal: (v: boolean) => void;
  setShowEventModal: (v: boolean) => void;
  setShowMemberDetail: (v: boolean) => void;

  setMemberForm: (v: any) => void;
  setMemorialForm: (v: any) => void;
  setTributeForm: (v: any) => void;
  setEventForm: (v: any) => void;

  handleAddMember: () => Promise<void>;
  handleUpdateMember: () => Promise<void>;
  handleDeleteMember: (id: string) => void;

  handleAddMemorial: () => Promise<void>;
  handleUpdateMemorial: (id: string) => Promise<void>;
  handleDeleteMemorial: (id: string) => void;

  handleAddTribute: () => Promise<void>;
  handleUpdateTribute: (id: string) => Promise<void>;
  handleDeleteTribute: (id: string) => void;

  handleAddEvent: () => Promise<void>;
  handleDeleteEvent: (id: string) => void;

  openEditModal: (member: FamilyMember) => void;
  openMemberDetail: (member: FamilyMember) => void;

  requestOpenMemorial: () => void;
  requestOpenTribute: () => void;

  // media handlers from parent (images)
  pickImageForMember: (memberId: string | null, mode?: 'avatar'|'album') => Promise<string | null>;

  // NEW: audio handlers (parent must pass)
  startRecordingForMember?: (memberId: string) => Promise<void>;
  stopRecordingAndUpload?: (memberId: string) => Promise<string | null>; // returns uploaded fileUrl or null
  pickAudioAndUploadForMember?: (memberId: string) => Promise<string | null>; // pick audio file and upload
};

const STORAGE_KEYS = {
  EVENTS: '@gia_pha_events_v1',
  EVENT_DRAFT: '@gia_pha_event_draft_v1',
};

const MemberModals: React.FC<Props> = (props) => {
  const {
    showAddMemberModal,
    showEditMemberModal,
    showMemorialModal,
    showTributeModal,
    showEventModal,
    showMemberDetail,
    familyMembers,
    selectedMember,
    memberForm,
    memorialForm,
    tributeForm,
    eventForm,
    memorials,
    tributes,
    events,
    setShowAddMemberModal,
    setShowEditMemberModal,
    setShowMemorialModal,
    setShowTributeModal,
    setShowEventModal,
    setShowMemberDetail,
    setMemberForm,
    setMemorialForm,
    setTributeForm,
    setEventForm,
    handleAddMember,
    handleUpdateMember,
    handleDeleteMember,
    handleAddMemorial,
    handleUpdateMemorial,
    handleDeleteMemorial,
    handleAddTribute,
    handleUpdateTribute,
    handleDeleteTribute,
    handleAddEvent,
    handleDeleteEvent,
    openEditModal,
    openMemberDetail,
    requestOpenMemorial,
    requestOpenTribute,
    pickImageForMember,
    startRecordingForMember,
    stopRecordingAndUpload,
    pickAudioAndUploadForMember,
  } = props;

  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [isRecordingLocal, setIsRecordingLocal] = useState(false); // simple local UI state

  // optimistic local lists so UI updates immediately even if backend / parent update is async
  const [localAlbums, setLocalAlbums] = useState<string[]>([]);
  const [optimisticMemorials, setOptimisticMemorials] = useState<Memorial[]>([]);
  const [showDatePickerForEvent, setShowDatePickerForEvent] = useState(false);
  const [showTimePickerForEvent, setShowTimePickerForEvent] = useState(false);

  // Local persistent events (fallback for persistence across tabs)
  const [localEvents, setLocalEvents] = useState<Event[]>([]);
  const [loadingLocalEvents, setLoadingLocalEvents] = useState(true);

  useEffect(() => {
    if (selectedMember) {
      setLocalAlbums(selectedMember.albums || []);
      // Đồng bộ avatar vào memberForm (nếu parent cập nhật avatar)
      setMemberForm((prev: any) => ({ ...prev, avatar: selectedMember.avatar || prev.avatar, albums: selectedMember.albums || prev.albums || [] }));
    } else {
      setLocalAlbums([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMember]);

  // Load persisted events and draft on mount
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.EVENTS);
        const parsed = raw ? JSON.parse(raw) : [];
        if (mounted) {
          setLocalEvents(Array.isArray(parsed) ? parsed : []);
        }

        // restore draft if exists and modal is opening
        const draftRaw = await AsyncStorage.getItem(STORAGE_KEYS.EVENT_DRAFT);
        const draft = draftRaw ? JSON.parse(draftRaw) : null;
        if (mounted && draft && !showEventModal) {
          // keep draft saved but do not auto-open; parent will open modal when user requests
        }
      } catch (e) {
        console.warn('Failed to load local events', e);
      } finally {
        if (mounted) setLoadingLocalEvents(false);
      }
    };
    load();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When parent memorials update, remove any optimistic entries that have been persisted
  useEffect(() => {
    if (!optimisticMemorials.length) return;
    // remove optimistic memorials whose content exists in real memorials
    setOptimisticMemorials(prev => prev.filter(opt => !memorials.some(m => m.content === opt.content)));
  }, [memorials]);

  // Persist event draft when editing/typing in modal so switching tab won't lose it
  useEffect(() => {
    let mounted = true;
    const saveDraft = async () => {
      try {
        if (!showEventModal) return;
        await AsyncStorage.setItem(STORAGE_KEYS.EVENT_DRAFT, JSON.stringify(eventForm || {}));
      } catch (e) {
        // ignore
      }
    };
    saveDraft();
    return () => { mounted = false; };
  }, [eventForm, showEventModal]);

  // When event modal opens, restore draft if exists
  useEffect(() => {
    if (!showEventModal) return;
    let mounted = true;
    const restore = async () => {
      try {
        const draftRaw = await AsyncStorage.getItem(STORAGE_KEYS.EVENT_DRAFT);
        const draft = draftRaw ? JSON.parse(draftRaw) : null;
        if (mounted && draft) {
          // Only restore if parent eventForm is empty or belongs to a different id
          setEventForm((prev: any) => {
            if (!prev || (!prev.title && !prev.date && !prev.time)) return { ...prev, ...draft };
            return prev;
          });
        }
      } catch (e) {
        console.warn('restore draft error', e);
      }
    };
    restore();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showEventModal]);

  // helper: save local events to AsyncStorage
  const persistLocalEvents = async (arr: Event[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(arr || []));
      setLocalEvents(arr || []);
    } catch (e) {
      console.warn('persistLocalEvents error', e);
    }
  };

  const addLocalEvent = async (ev: Event) => {
    const next = [ev, ...localEvents];
    await persistLocalEvents(next);
  };

  const removeLocalEvent = async (id: string) => {
    const next = (localEvents || []).filter(e => e.id !== id);
    await persistLocalEvents(next);
  };

  // Combined events shown by this component: parent events plus locally persisted fallback (dedupe)
  const combinedEvents = useMemo(() => {
    // dedupe by id if present, else by title+date+memberId
    const map = new Map<string, Event>();
    (events || []).forEach((e) => {
      const key = e.id || `${e.title}-${e.date}-${e.memberId || ''}`;
      map.set(key, e);
    });
    (localEvents || []).forEach((e) => {
      const key = e.id || `${e.title}-${e.date}-${e.memberId || ''}`;
      if (!map.has(key)) map.set(key, e);
    });
    return Array.from(map.values()).sort((a, b) => (a.date > b.date ? -1 : 1));
  }, [events, localEvents]);

  const validateBeforeAdd = () => {
    if (!memberForm.name || memberForm.name.trim().length < 2) {
      Alert.alert('Lỗi', 'Tên phải có ít nhất 2 ký tự');
      return false;
    }
    if (!memberForm.gender) {
      Alert.alert('Lỗi', 'Vui lòng chọn giới tính');
      return false;
    }
    if (!memberForm.generation || memberForm.generation <= 0) {
      Alert.alert('Lỗi', 'Vui lòng chọn thế hệ');
      return false;
    }
    return true;
  };

  const onAddPress = () => {
    if (!validateBeforeAdd()) return;
    handleAddMember();
  };

  const validateBeforeUpdate = () => {
    if (!memberForm.name || memberForm.name.trim().length < 2) {
      Alert.alert('Lỗi', 'Tên phải có ít nhất 2 ký tự');
      return false;
    }
    if (!memberForm.gender) {
      Alert.alert('Lỗi', 'Vui lòng chọn giới tính');
      return false;
    }
    if (!memberForm.generation || memberForm.generation <= 0) {
      Alert.alert('Lỗi', 'Vui lòng chọn thế hệ');
      return false;
    }
    return true;
  };

  const onUpdatePress = () => {
    if (!validateBeforeUpdate()) return;
    handleUpdateMember();
  };

  const confirmDeleteMember = (id?: string) => {
    if (!id) return;
    Alert.alert('Xóa thành viên', 'Bạn có chắc muốn xóa thành viên này?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => handleDeleteMember(id) }
    ]);
  };

  const [editingMemorialId, setEditingMemorialId] = useState<string | null>(null);
  const [editingTributeId, setEditingTributeId] = useState<string | null>(null);

  useEffect(() => {
    if (!showMemorialModal) {
      setEditingMemorialId(null);
      setMemorialForm({ type: 'text', title: '', content: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMemorialModal]);

  useEffect(() => {
    if (!showTributeModal) {
      setEditingTributeId(null);
      setTributeForm({ type: 'text', content: '', author: '' });
      setIsUploadingAudio(false);
      setIsRecordingLocal(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTributeModal]);

  const openEditMemorial = (memorial: Memorial) => {
    setMemorialForm({ type: memorial.type || 'text', title: memorial.title || '', content: memorial.content || '', memberId: memorial.memberId || selectedMember?.id });
    setEditingMemorialId(memorial.id);
    setShowMemorialModal(true);
  };

  const openEditTribute = (tribute: Tribute) => {
    setTributeForm({ type: tribute.type || 'text', content: tribute.content || '', author: tribute.author || '', memberId: tribute.memberId || selectedMember?.id });
    setEditingTributeId(tribute.id);
    setShowTributeModal(true);
  };

  const onSaveMemorial = async () => {
    if (!memorialForm.title || memorialForm.title.trim() === '') {
      Alert.alert('Lỗi', 'Tiêu đề kỷ niệm không được để trống.');
      return;
    }
    if (editingMemorialId) {
      await handleUpdateMemorial(editingMemorialId);
    } else {
      await handleAddMemorial();
    }
  };

  const onSaveTribute = async () => {
    if (!tributeForm.author || tributeForm.author.trim() === '') {
      Alert.alert('Lỗi', 'Vui lòng nhập tên người viết.');
      return;
    }
    // for audio tribute, ensure content is set (uploaded URL)
    if (tributeForm.type === 'audio' && (!tributeForm.content || tributeForm.content.trim() === '')) {
      Alert.alert('Lỗi', 'Vui lòng ghi âm hoặc chọn file audio trước khi lưu.');
      return;
    }

    if (editingTributeId) {
      await handleUpdateTribute(editingTributeId);
    } else {
      await handleAddTribute();
    }
  };

  const confirmDeleteMemorial = (id?: string) => {
    if (!id) return;
    Alert.alert('Xóa kỷ niệm', 'Bạn có chắc muốn xóa kỷ niệm này?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => handleDeleteMemorial(id) }
    ]);
  };

  const confirmDeleteTribute = (id?: string) => {
    if (!id) return;
    Alert.alert('Xóa lời viếng', 'Bạn có chắc muốn xóa lời viếng này?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => handleDeleteTribute(id) }
    ]);
  };

  const waitTick = (ms = 250) => new Promise(resolve => setTimeout(resolve, ms));

  // ADD modal: pick image for NEW member (memberId null) => parent returns uri
  const handlePickImageForAdd = async (asAvatar = false) => {
    setIsUploadingImage(true);
    try {
      const uri = await pickImageForMember(null, asAvatar ? 'avatar' : 'album');
      setIsUploadingImage(false);
      if (!uri) return;
      const updatedAlbums = Array.isArray(memberForm.albums) ? [...memberForm.albums] : [];
      if (!updatedAlbums.includes(uri)) updatedAlbums.push(uri);
      setMemberForm({ ...memberForm, albums: updatedAlbums, avatar: asAvatar ? uri : memberForm.avatar });
      setLocalAlbums(prev => prev.includes(uri) ? prev : [...prev, uri]);
    } catch (e) {
      setIsUploadingImage(false);
      Alert.alert('Lỗi', 'Không thể chọn ảnh');
    }
  };

  // Edit: press avatar -> replace avatar (delegate to parent)
  const handleAvatarPressInEdit = async () => {
    if (!selectedMember) return;
    setIsUploadingImage(true);
    try {
      const uri = await pickImageForMember(selectedMember.id, 'avatar');
      setIsUploadingImage(false);
      if (uri) {
        setMemberForm((prev: any) => ({ ...prev, avatar: uri, albums: Array.from(new Set([...(prev.albums || []), uri])) }));
        setLocalAlbums(prev => prev.includes(uri) ? prev : [...prev, uri]);
      }
    } catch (e) {
      setIsUploadingImage(false);
      Alert.alert('Lỗi', 'Không thể đổi ảnh');
    }
  };

  // Detail: upload ảnh nhưng TẠO luôn memorial (và tối ưu hiển thị ngay)
  const handleAddImageToAlbum = async () => {
    if (!selectedMember) { Alert.alert('Lỗi', 'Không có thành viên được chọn'); return; }
    setIsUploadingImage(true);
    try {
      const uri = await pickImageForMember(selectedMember.id, 'album');
      setIsUploadingImage(false);
      if (uri) {
        // optimistic local memorial so UI shows immediately
        const localMem: Memorial = {
          id: `local-${Date.now()}`,
          memberId: selectedMember.id,
          type: 'image',
          title: 'Ảnh mới',
          content: uri,
          date: new Date().toISOString(),
        } as Memorial;
        setOptimisticMemorials(prev => [localMem, ...prev]);
        setLocalAlbums(prev => prev.includes(uri) ? prev : [...prev, uri]);

        // create memorial for real (parent function should persist and update props.memorials)
        setMemorialForm({ type: 'image', title: 'Ảnh mới', content: uri, memberId: selectedMember.id });
        // ensure parent has updated memorialForm
        await waitTick(250);
        await handleAddMemorial();
      }
    } catch (e) {
      setIsUploadingImage(false);
      Alert.alert('Lỗi', 'Không thể thêm ảnh vào album');
    } finally {
      setIsUploadingImage(false);
    }
  };

  // QUICK: record/select audio and create tribute immediately (used by detail quick button)
  const quickRecordOrPickAudioAndCreateTribute = async () => {
    if (!selectedMember) {
      Alert.alert('Lỗi', 'Chọn thành viên trước khi tạo lời viếng.');
      return;
    }
    // prefer pickAudioAndUpload if available (opens file picker), otherwise try recording flow
    try {
      let fileUrl: string | null = null;
      if (pickAudioAndUploadForMember) {
        setIsUploadingAudio(true);
        fileUrl = await pickAudioAndUploadForMember(selectedMember.id);
        setIsUploadingAudio(false);
      } else {
        // try record flow: start -> user should press stop (we can't stop from here reliably)
        Alert.alert('Ghi âm', 'Bạn sẽ bắt đầu ghi âm. Nhấn OK để bắt đầu rồi trở lại Member Detail để dừng & upload.', [
          { text: 'Hủy', style: 'cancel' },
          {
            text: 'OK', onPress: async () => {
              if (!startRecordingForMember) { Alert.alert('Không hỗ trợ', 'Ghi âm không được cấu hình.'); return; }
              setIsRecordingLocal(true);
              await startRecordingForMember(selectedMember.id);
              Alert.alert('Đang ghi âm', 'Đang ghi... khi bạn đã xong, mở lại chi tiết thành viên và dùng nút "Dừng & Upload" trong modal Lời viếng.');
            }
          }
        ]);
        return;
      }

      if (!fileUrl) {
        Alert.alert('Lỗi', 'Không có file audio được chọn/ghi âm.');
        return;
      }

      // prepare tributeForm and submit
      setTributeForm({ type: 'audio', content: fileUrl, author: 'Bạn', memberId: selectedMember.id });
      await waitTick(150);
      await handleAddTribute();
      Alert.alert('Đã tạo', 'Lời viếng bằng audio đã được thêm.');
    } catch (e) {
      setIsUploadingAudio(false);
      console.warn('quickRecordOrPick error', e);
      Alert.alert('Lỗi', 'Không thể ghi âm hoặc upload audio');
    }
  };

  // helper: filter memorials cho member and include optimistic ones
  const memberMemorials = selectedMember
    ? [
        // merge real memorials first (dedupe by content)
        ...memorials.filter(m => m.memberId === selectedMember.id),
        // then optimistic ones that don't duplicate content
        ...optimisticMemorials.filter(opt => opt.memberId === selectedMember.id && !memorials.some(m => m.content === opt.content)),
      ]
    : [];

  const imageMemorials = memberMemorials.filter(m => m.type === 'image');
  const otherMemorials = memberMemorials.filter(m => m.type !== 'image');

  // Event modal: handle date pick
  const openDatePickerForEvent = () => {
    setShowDatePickerForEvent(true);
  };
  const onPickDateForEvent = (day: any) => {
    setEventForm({ ...eventForm, date: day.dateString });
    setShowDatePickerForEvent(false);
  };

  // Validate time string HH:MM (24h)
  const isValidTime = (t?: string) => {
    if (!t) return false;
    return /^([01]\d|2[0-3]):([0-5]\d)$/.test(t);
  };

  const onSaveEventFromModal = async () => {
    // ensure date and title filled
    if (!eventForm.date || !eventForm.title) {
      Alert.alert('Lỗi', 'Vui lòng nhập tiêu đề và chọn ngày.');
      return;
    }
    // if time provided, validate
    if (eventForm.time && !isValidTime(eventForm.time)) {
      Alert.alert('Lỗi', 'Giờ không hợp lệ. Vui lòng nhập theo định dạng HH:MM (24h).');
      return;
    }

    // Prepare event object
    const ev: Event = {
      id: eventForm.id || `evt-${Date.now()}`,
      title: eventForm.title,
      description: eventForm.description || '',
      date: eventForm.date, // YYYY-MM-DD
      time: eventForm.time || '',
      memberId: eventForm.memberId || null,
      createdAt: new Date().toISOString(),
    } as Event;

    try {
      // ask parent to persist (if parent implements)
      await handleAddEvent();
    } catch (e) {
      console.warn('parent handleAddEvent failed (or not implemented):', e);
    }

    // persist locally as fallback / offline
    try {
      await addLocalEvent(ev);
    } catch (e) {
      console.warn('Failed to persist event locally', e);
    }

    // clear draft
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.EVENT_DRAFT);
    } catch (e) {}

    setShowEventModal(false);
    Alert.alert('Đã lưu', 'Sự kiện đã được lưu.');
  };

  const confirmDeleteEventLocalAndParent = (id?: string) => {
    if (!id) return;
    Alert.alert('Xóa sự kiện', 'Bạn có chắc muốn xóa sự kiện này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            // parent
            handleDeleteEvent(id);
          } catch (e) {
            // ignore
          }
          // local
          await removeLocalEvent(id);
          Alert.alert('Đã xóa', 'Sự kiện đã được xóa.');
        }
      }
    ]);
  };

  // Tribute modal audio controls
  const handleStartRecordingInModal = async () => {
    if (!selectedMember) { Alert.alert('Lỗi', 'Chọn thành viên trước'); return; }
    if (!startRecordingForMember) { Alert.alert('Không hỗ trợ', 'Ghi âm chưa được cấu hình.'); return; }
    try {
      setIsRecordingLocal(true);
      await startRecordingForMember(selectedMember.id);
    } catch (e) {
      console.warn('startRecordingInModal error', e);
      setIsRecordingLocal(false);
      Alert.alert('Lỗi', 'Không thể bắt đầu ghi âm.');
    }
  };

  const handleStopRecordingAndUploadInModal = async () => {
    if (!selectedMember) { Alert.alert('Lỗi', 'Chọn thành viên trước'); return; }
    if (!stopRecordingAndUpload) { Alert.alert('Không hỗ trợ', 'Ghi âm chưa được cấu hình.'); return; }
    try {
      setIsUploadingAudio(true);
      const uploadedUrl = await stopRecordingAndUpload(selectedMember.id);
      setIsUploadingAudio(false);
      setIsRecordingLocal(false);
      if (!uploadedUrl) {
        Alert.alert('Lỗi', 'Không upload được file ghi âm.');
        return;
      }
      // set tributeForm to audio
      setTributeForm({ ...tributeForm, type: 'audio', content: uploadedUrl, memberId: selectedMember.id });
      Alert.alert('Đã upload', 'Ghi âm đã được upload. Bạn có thể thêm tên tác giả rồi lưu lời viếng.');
    } catch (e) {
      console.warn('stopRecordingInModal error', e);
      setIsUploadingAudio(false);
      setIsRecordingLocal(false);
      Alert.alert('Lỗi', 'Không thể dừng ghi âm hoặc upload.');
    }
  };

  const handlePickAudioInModal = async () => {
    if (!selectedMember) { Alert.alert('Lỗi', 'Chọn thành viên trước'); return; }
    if (!pickAudioAndUploadForMember) { Alert.alert('Không hỗ trợ', 'Chọn file audio chưa được cấu hình.'); return; }
    try {
      setIsUploadingAudio(true);
      const uploadedUrl = await pickAudioAndUploadForMember(selectedMember.id);
      setIsUploadingAudio(false);
      if (!uploadedUrl) {
        Alert.alert('Lỗi', 'Không upload được file audio.');
        return;
      }
      setTributeForm({ ...tributeForm, type: 'audio', content: uploadedUrl, memberId: selectedMember.id });
      Alert.alert('Đã upload', 'Ghi âm đã được upload. Bạn có thể thêm tên tác giả rồi lưu lời viếng.');
    } catch (e) {
      console.warn('pickAudioInModal error', e);
      setIsUploadingAudio(false);
      Alert.alert('Lỗi', 'Không thể chọn/upload file audio.');
    }
  };

  // helper to safe-encode image URIs for RN Image
  const safeImageUri = (uri?: string | null) => {
    if (!uri) return uri;
    try {
      return encodeURI(uri);
    } catch (e) {
      return uri;
    }
  };

  return (
    <>
      {/* Add Member Modal */}
      <Modal
        visible={showAddMemberModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddMemberModal(false)}
      >
        <View style={sharedStyles.modalOverlay}>
          <View style={sharedStyles.modalContainer}>
            <View style={sharedStyles.modalHeader}>
              <Text style={sharedStyles.modalTitle}>Thêm thành viên</Text>
              <TouchableOpacity onPress={() => setShowAddMemberModal(false)}>
                <Text style={sharedStyles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={sharedStyles.modalContent}>
              <TouchableOpacity onPress={() => handlePickImageForAdd(true)} style={{ alignSelf: 'center', marginBottom: 12 }}>
                {memberForm.avatar ? (
                  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                  // @ts-ignore
                  <Image source={{ uri: safeImageUri(memberForm.avatar) }} style={{ width: 96, height: 96, borderRadius: 48 }} />
                ) : (
                  <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#eee', justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ fontSize: 24, color: '#666' }}>Ảnh</Text>
                  </View>
                )}
                <Text style={{ textAlign: 'center', marginTop: 6, color: '#6b7280' }}>Bấm để chọn avatar</Text>
              </TouchableOpacity>

              <TextInput
                style={sharedStyles.input}
                placeholder="Họ và tên"
                value={memberForm.name}
                onChangeText={(text) => setMemberForm({ ...memberForm, name: text })}
              />

              <TextInput
                style={sharedStyles.input}
                placeholder="Vai trò (Ông nội, Bà nội...)"
                value={memberForm.role}
                onChangeText={(text) => setMemberForm({ ...memberForm, role: text })}
              />

              <Text style={sharedStyles.inputLabel}>Giới tính:</Text>
              <View style={sharedStyles.genderPicker}>
                <TouchableOpacity
                  style={[
                    sharedStyles.genderOption,
                    memberForm.gender === 'male' && sharedStyles.genderOptionActive
                  ]}
                  onPress={() => setMemberForm({ ...memberForm, gender: 'male' })}
                >
                  <Text style={[
                    sharedStyles.genderOptionText,
                    memberForm.gender === 'male' && sharedStyles.genderOptionTextActive
                  ]}>Nam</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    sharedStyles.genderOption,
                    memberForm.gender === 'female' && sharedStyles.genderOptionActive
                  ]}
                  onPress={() => setMemberForm({ ...memberForm, gender: 'female' })}
                >
                  <Text style={[
                    sharedStyles.genderOptionText,
                    memberForm.gender === 'female' && sharedStyles.genderOptionTextActive
                  ]}>Nữ</Text>
                </TouchableOpacity>
              </View>

              <Text style={sharedStyles.inputLabel}>Chọn thế hệ:</Text>
              <View style={sharedStyles.generationPicker}>
                {[1, 2, 3, 4, 5, 6].map(gen => (
                  <TouchableOpacity
                    key={gen}
                    style={[
                      sharedStyles.generationOption,
                      memberForm.generation === gen && sharedStyles.generationOptionActive
                    ]}
                    onPress={() => setMemberForm({ ...memberForm, generation: gen })}
                  >
                    <Text style={[
                      sharedStyles.generationOptionText,
                      memberForm.generation === gen && sharedStyles.generationOptionTextActive
                    ]}>
                      TH {gen}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={sharedStyles.inputLabel}>Vợ/Chồng (tùy chọn):</Text>
              <View style={sharedStyles.spousePicker}>
                <TouchableOpacity
                  style={[
                    sharedStyles.spouseOption,
                    !memberForm.spouseId && sharedStyles.spouseOptionActive
                  ]}
                  onPress={() => setMemberForm({ ...memberForm, spouseId: '' })}
                >
                  <Text style={[
                    sharedStyles.spouseOptionText,
                    !memberForm.spouseId && sharedStyles.spouseOptionTextActive
                  ]}>Độc thân</Text>
                </TouchableOpacity>
                {familyMembers
                  .filter(m => m.generation === memberForm.generation && !m.spouseId)
                  .map(m => (
                    <TouchableOpacity
                      key={m.id}
                      style={[
                        sharedStyles.spouseOption,
                        memberForm.spouseId === m.id && sharedStyles.spouseOptionActive
                      ]}
                      onPress={() => setMemberForm({ ...memberForm, spouseId: m.id })}
                    >
                      <Text style={[
                        sharedStyles.spouseOptionText,
                        memberForm.spouseId === m.id && sharedStyles.spouseOptionTextActive
                      ]}>
                        {m.name} ({m.role})
                      </Text>
                    </TouchableOpacity>
                  ))}
                {memberForm.generation > 0 && familyMembers.filter(m => m.generation === memberForm.generation && !m.spouseId).length === 0 && (
                  <Text style={sharedStyles.noSpouseText}>Chưa có thành viên nào trong thế hệ này chưa có vợ/chồng</Text>
                )}
              </View>

              {memberForm.generation > 1 && (
                <>
                  <Text style={sharedStyles.inputLabel}>Cha (tùy chọn):</Text>
                  <View style={sharedStyles.spousePicker}>
                    <TouchableOpacity
                      style={[
                        sharedStyles.spouseOption,
                        !memberForm.fatherId && sharedStyles.spouseOptionActive
                      ]}
                      onPress={() => setMemberForm({ ...memberForm, fatherId: '' })}
                    >
                      <Text style={[
                        sharedStyles.spouseOptionText,
                        !memberForm.fatherId && sharedStyles.spouseOptionTextActive
                      ]}>Không có</Text>
                    </TouchableOpacity>
                    {familyMembers
                      .filter(m => m.generation === memberForm.generation - 1 && m.gender === 'male')
                      .map(m => (
                        <TouchableOpacity
                          key={m.id}
                          style={[
                            sharedStyles.spouseOption,
                            memberForm.fatherId === m.id && sharedStyles.spouseOptionActive
                          ]}
                          onPress={() => setMemberForm({ ...memberForm, fatherId: m.id })}
                        >
                          <Text style={[
                            sharedStyles.spouseOptionText,
                            memberForm.fatherId === m.id && sharedStyles.spouseOptionTextActive
                          ]}>
                            {m.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>

                  <Text style={sharedStyles.inputLabel}>Mẹ (tùy chọn):</Text>
                  <View style={sharedStyles.spousePicker}>
                    <TouchableOpacity
                      style={[
                        sharedStyles.spouseOption,
                        !memberForm.motherId && sharedStyles.spouseOptionActive
                      ]}
                      onPress={() => setMemberForm({ ...memberForm, motherId: '' })}
                    >
                      <Text style={[
                        sharedStyles.spouseOptionText,
                        !memberForm.motherId && sharedStyles.spouseOptionTextActive
                      ]}>Không có</Text>
                    </TouchableOpacity>
                    {familyMembers
                      .filter(m => m.generation === memberForm.generation - 1 && m.gender === 'female')
                      .map(m => (
                        <TouchableOpacity
                          key={m.id}
                          style={[
                            sharedStyles.spouseOption,
                            memberForm.motherId === m.id && sharedStyles.spouseOptionActive
                          ]}
                          onPress={() => setMemberForm({ ...memberForm, motherId: m.id })}
                        >
                          <Text style={[
                            sharedStyles.spouseOptionText,
                            memberForm.motherId === m.id && sharedStyles.spouseOptionTextActive
                          ]}>
                            {m.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>
                </>
              )}

              <View style={sharedStyles.inputRow}>
                <TextInput
                  style={[sharedStyles.input, sharedStyles.inputHalf]}
                  placeholder="Năm sinh"
                  value={memberForm.birthYear}
                  onChangeText={(text) => setMemberForm({ ...memberForm, birthYear: text })}
                  keyboardType="numeric"
                />

                <TextInput
                  style={[sharedStyles.input, sharedStyles.inputHalf]}
                  placeholder="Năm mất"
                  value={memberForm.deathYear}
                  onChangeText={(text) => setMemberForm({ ...memberForm, deathYear: text })}
                  keyboardType="numeric"
                />
              </View>

              <TextInput
                style={[sharedStyles.input, sharedStyles.textArea]}
                placeholder="Tiểu sử (Premium)"
                value={memberForm.biography}
                onChangeText={(text) => setMemberForm({ ...memberForm, biography: text })}
                multiline
                numberOfLines={4}
              />

              <TextInput
                style={[sharedStyles.input, sharedStyles.textArea]}
                placeholder="Câu chuyện đời sống (Premium)"
                value={memberForm.stories}
                onChangeText={(text) => setMemberForm({ ...memberForm, stories: text })}
                multiline
                numberOfLines={4}
              />

              <TouchableOpacity style={sharedStyles.submitButton} onPress={onAddPress}>
                <Text style={sharedStyles.submitButtonText}>Thêm thành viên</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Edit Member Modal */}
      <Modal
        visible={showEditMemberModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEditMemberModal(false)}
      >
        <View style={sharedStyles.modalOverlay}>
          <View style={sharedStyles.modalContainer}>
            <View style={sharedStyles.modalHeader}>
              <Text style={sharedStyles.modalTitle}>Chỉnh sửa thông tin</Text>
              <TouchableOpacity onPress={() => setShowEditMemberModal(false)}>
                <Text style={sharedStyles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={sharedStyles.modalContent}>
              <TouchableOpacity onPress={handleAvatarPressInEdit} style={{ alignSelf: 'center', marginBottom: 12 }}>
                {memberForm.avatar ? (
                  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                  // @ts-ignore
                  <Image source={{ uri: safeImageUri(memberForm.avatar) }} style={{ width: 96, height: 96, borderRadius: 48 }} />
                ) : (
                  <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#eee', justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ fontSize: 24, color: '#666' }}>Ảnh</Text>
                  </View>
                )}
                <Text style={{ textAlign: 'center', marginTop: 6, color: '#6b7280' }}>Bấm để đổi avatar</Text>
              </TouchableOpacity>

              <TextInput
                style={sharedStyles.input}
                placeholder="Họ và tên"
                value={memberForm.name}
                onChangeText={(text) => setMemberForm({ ...memberForm, name: text })}
              />

              <TextInput
                style={sharedStyles.input}
                placeholder="Vai trò"
                value={memberForm.role}
                onChangeText={(text) => setMemberForm({ ...memberForm, role: text })}
              />

              <Text style={sharedStyles.inputLabel}>Giới tính:</Text>
              <View style={sharedStyles.genderPicker}>
                <TouchableOpacity
                  style={[
                    sharedStyles.genderOption,
                    memberForm.gender === 'male' && sharedStyles.genderOptionActive
                  ]}
                  onPress={() => setMemberForm({ ...memberForm, gender: 'male' })}
                >
                  <Text style={[
                    sharedStyles.genderOptionText,
                    memberForm.gender === 'male' && sharedStyles.genderOptionTextActive
                  ]}>Nam</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    sharedStyles.genderOption,
                    memberForm.gender === 'female' && sharedStyles.genderOptionActive
                  ]}
                  onPress={() => setMemberForm({ ...memberForm, gender: 'female' })}
                >
                  <Text style={[
                    sharedStyles.genderOptionText,
                    memberForm.gender === 'female' && sharedStyles.genderOptionTextActive
                  ]}>Nữ</Text>
                </TouchableOpacity>
              </View>

              <Text style={sharedStyles.inputLabel}>Thế hệ:</Text>
              <View style={sharedStyles.generationPicker}>
                {[1, 2, 3, 4, 5, 6].map(gen => (
                  <TouchableOpacity
                    key={gen}
                    style={[
                      sharedStyles.generationOption,
                      memberForm.generation === gen && sharedStyles.generationOptionActive
                    ]}
                    onPress={() => setMemberForm({ ...memberForm, generation: gen })}
                  >
                    <Text style={[
                      sharedStyles.generationOptionText,
                      memberForm.generation === gen && sharedStyles.generationOptionTextActive
                    ]}>
                      TH {gen}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={sharedStyles.inputLabel}>Vợ/Chồng (tùy chọn):</Text>
              <View style={sharedStyles.spousePicker}>
                <TouchableOpacity
                  style={[
                    sharedStyles.spouseOption,
                    !memberForm.spouseId && sharedStyles.spouseOptionActive
                  ]}
                  onPress={() => setMemberForm({ ...memberForm, spouseId: '' })}
                >
                  <Text style={[
                    sharedStyles.spouseOptionText,
                    !memberForm.spouseId && sharedStyles.spouseOptionTextActive
                  ]}>Độc thân</Text>
                </TouchableOpacity>
                {familyMembers
                  .filter(m => m.generation === memberForm.generation && !m.spouseId && m.id !== selectedMember?.id)
                  .map(m => (
                    <TouchableOpacity
                      key={m.id}
                      style={[
                        sharedStyles.spouseOption,
                        memberForm.spouseId === m.id && sharedStyles.spouseOptionActive
                      ]}
                      onPress={() => setMemberForm({ ...memberForm, spouseId: m.id })}
                    >
                      <Text style={[
                        sharedStyles.spouseOptionText,
                        memberForm.spouseId === m.id && sharedStyles.spouseOptionTextActive
                      ]}>
                        {m.name} ({m.role})
                      </Text>
                    </TouchableOpacity>
                  ))}
                {memberForm.generation > 0 && familyMembers.filter(m => m.generation === memberForm.generation && !m.spouseId && m.id !== selectedMember?.id).length === 0 && (
                  <Text style={sharedStyles.noSpouseText}>Chưa có thành viên nào trong thế hệ này chưa có vợ/chồng</Text>
                )}
              </View>

              {/* Parent pickers */}
              {selectedMember?.generation > 1 && (
                <>
                  <Text style={sharedStyles.inputLabel}>Cha:</Text>
                  <View style={sharedStyles.spousePicker}>
                    <TouchableOpacity
                      style={[
                        sharedStyles.spouseOption,
                        !memberForm.fatherId && sharedStyles.spouseOptionActive
                      ]}
                      onPress={() => setMemberForm({ ...memberForm, fatherId: '' })}
                    >
                      <Text style={[
                        sharedStyles.spouseOptionText,
                        !memberForm.fatherId && sharedStyles.spouseOptionTextActive
                      ]}>Không có</Text>
                    </TouchableOpacity>
                    {familyMembers
                      .filter(m => m.generation === memberForm.generation - 1 && m.gender === 'male')
                      .map(m => (
                        <TouchableOpacity
                          key={m.id}
                          style={[
                            sharedStyles.spouseOption,
                            memberForm.fatherId === m.id && sharedStyles.spouseOptionActive
                          ]}
                          onPress={() => setMemberForm({ ...memberForm, fatherId: m.id })}
                        >
                          <Text style={[
                            sharedStyles.spouseOptionText,
                            memberForm.fatherId === m.id && sharedStyles.spouseOptionTextActive
                          ]}>
                            {m.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>

                  <Text style={sharedStyles.inputLabel}>Mẹ:</Text>
                  <View style={sharedStyles.spousePicker}>
                    <TouchableOpacity
                      style={[
                        sharedStyles.spouseOption,
                        !memberForm.motherId && sharedStyles.spouseOptionActive
                      ]}
                      onPress={() => setMemberForm({ ...memberForm, motherId: '' })}
                    >
                      <Text style={[
                        sharedStyles.spouseOptionText,
                        !memberForm.motherId && sharedStyles.spouseOptionTextActive
                      ]}>Không có</Text>
                    </TouchableOpacity>
                    {familyMembers
                      .filter(m => m.generation === memberForm.generation - 1 && m.gender === 'female')
                      .map(m => (
                        <TouchableOpacity
                          key={m.id}
                          style={[
                            sharedStyles.spouseOption,
                            memberForm.motherId === m.id && sharedStyles.spouseOptionActive
                          ]}
                          onPress={() => setMemberForm({ ...memberForm, motherId: m.id })}
                        >
                          <Text style={[
                            sharedStyles.spouseOptionText,
                            memberForm.motherId === m.id && sharedStyles.spouseOptionTextActive
                          ]}>
                            {m.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>
                </>
              )}

              <View style={sharedStyles.inputRow}>
                <TextInput
                  style={[sharedStyles.input, sharedStyles.inputHalf]}
                  placeholder="Năm sinh"
                  value={memberForm.birthYear}
                  onChangeText={(text) => setMemberForm({ ...memberForm, birthYear: text })}
                  keyboardType="numeric"
                />

                <TextInput
                  style={[sharedStyles.input, sharedStyles.inputHalf]}
                  placeholder="Năm mất"
                  value={memberForm.deathYear}
                  onChangeText={(text) => setMemberForm({ ...memberForm, deathYear: text })}
                  keyboardType="numeric"
                />
              </View>

              <TextInput
                style={[sharedStyles.input, sharedStyles.textArea]}
                placeholder="Tiểu sử"
                value={memberForm.biography}
                onChangeText={(text) => setMemberForm({ ...memberForm, biography: text })}
                multiline
                numberOfLines={4}
              />

              <TextInput
                style={[sharedStyles.input, sharedStyles.textArea]}
                placeholder="Câu chuyện"
                value={memberForm.stories}
                onChangeText={(text) => setMemberForm({ ...memberForm, stories: text })}
                multiline
                numberOfLines={4}
              />

              <TouchableOpacity style={sharedStyles.submitButton} onPress={onUpdatePress}>
                <Text style={sharedStyles.submitButtonText}>Cập nhật</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Member Detail Modal */}
      <Modal
        visible={showMemberDetail}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowMemberDetail(false)}
      >
        <View style={sharedStyles.modalOverlay}>
          <View style={sharedStyles.modalContainer}>
            <View style={[sharedStyles.modalHeader, { backgroundColor: '#dc2626' }]}>
              <Text style={[sharedStyles.modalTitle, { color: '#fff' }]}>Chi tiết thành viên</Text>
              <TouchableOpacity onPress={() => setShowMemberDetail(false)}>
                <Text style={[sharedStyles.modalClose, { color: '#fff' }]}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={sharedStyles.modalContent}>
              {selectedMember && (
                <>
                  <View style={sharedStyles.detailHeader}>
                    {selectedMember.avatar ? (
                      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                      // @ts-ignore
                      <Image source={{ uri: safeImageUri(selectedMember.avatar) }} style={sharedStyles.detailAvatar} />
                    ) : (
                      <View style={sharedStyles.detailAvatar}>
                        <Text style={sharedStyles.detailAvatarText}>{selectedMember.name?.charAt(0) || '?'}</Text>
                      </View>
                    )}

                    <View style={sharedStyles.detailHeaderInfo}>
                      <View style={sharedStyles.detailNameRow}>
                        <Text style={sharedStyles.detailName}>{selectedMember.name}</Text>
                        {selectedMember.isPremium && <Text style={sharedStyles.detailPremium}> (Premium)</Text>}
                      </View>
                      <Text style={sharedStyles.detailRole}>{selectedMember.role}</Text>
                      <Text style={sharedStyles.detailYears}>
                        {selectedMember.birthYear} - {selectedMember.deathYear || 'Hiện tại'}
                      </Text>
                      {selectedMember.gender && (
                        <Text style={sharedStyles.detailGender}>
                          {selectedMember.gender === 'male' ? 'Nam' : 'Nữ'}
                        </Text>
                      )}
                      {selectedMember.spouseId && (
                        <Text style={sharedStyles.detailSpouse}>Vợ/Chồng: {familyMembers.find(m => m.id === selectedMember.spouseId)?.name}</Text>
                      )}
                      {selectedMember.fatherId && (
                        <Text style={sharedStyles.detailSpouse}>Cha: {familyMembers.find(m => m.id === selectedMember.fatherId)?.name}</Text>
                      )}
                      {selectedMember.motherId && (
                        <Text style={sharedStyles.detailSpouse}>Mẹ: {familyMembers.find(m => m.id === selectedMember.motherId)?.name}</Text>
                      )}
                    </View>
                  </View>

                  {selectedMember.biography && (
                    <View style={sharedStyles.detailSection}>
                      <Text style={sharedStyles.detailSectionTitle}>Tiểu sử</Text>
                      <Text style={sharedStyles.detailSectionText}>{selectedMember.biography}</Text>
                    </View>
                  )}

                  {selectedMember.stories && (
                    <View style={sharedStyles.detailSection}>
                      <Text style={sharedStyles.detailSectionTitle}>Câu chuyện đời sống</Text>
                      <Text style={sharedStyles.detailSectionText}>{selectedMember.stories}</Text>
                    </View>
                  )}

                  <View style={sharedStyles.detailSection}>
                    <View style={sharedStyles.detailSectionHeader}>
                      <Text style={sharedStyles.detailSectionTitle}>Album ảnh</Text>
                      <TouchableOpacity style={[sharedStyles.addSmallButton, { backgroundColor: '#ef4444' }]} onPress={handleAddImageToAlbum}>
                        <Text style={sharedStyles.addSmallButtonText}>📸 Chọn ảnh mới</Text>
                      </TouchableOpacity>
                    </View>

                    {isUploadingImage && (
                      <View style={{ alignItems: 'center', marginVertical: 10 }}>
                        <ActivityIndicator size="large" color="#3b82f6" />
                        <Text style={{ marginTop: 5, color: '#6b7280' }}>Đang tải ảnh...</Text>
                      </View>
                    )}

                    {/* Display albums from backend (array of objects with uri) */}
                    {Array.isArray((selectedMember as any).albums) && (selectedMember as any).albums.length > 0 ? (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                        {(selectedMember as any).albums.map((album: any, index: number) => {
                          const imageUri = typeof album === 'string' ? album : (album.uri || album.url);
                          return (
                            <View key={index} style={{ marginRight: 10 }}>
                              <Image
                                source={{ uri: safeImageUri(imageUri) }}
                                style={{
                                  width: 120,
                                  height: 120,
                                  borderRadius: 12,
                                }}
                                resizeMode="cover"
                              />
                              {album.description && typeof album.description === 'string' && (
                                <Text style={{ marginTop: 4, fontSize: 12, color: '#6b7280', textAlign: 'center' }} numberOfLines={1}>
                                  {album.description}
                                </Text>
                              )}
                            </View>
                          );
                        })}
                      </ScrollView>
                    ) : (
                      <View style={sharedStyles.emptyBox}>
                        <Text style={sharedStyles.emptyBoxIcon}>🖼️</Text>
                        <Text style={sharedStyles.emptyBoxText}>Chưa có ảnh album</Text>
                      </View>
                    )}
                  </View>

                  <View style={sharedStyles.detailSection}>
                    <View style={sharedStyles.detailSectionHeader}>
                      <Text style={sharedStyles.detailSectionTitle}>Kỷ niệm</Text>
                      <TouchableOpacity style={sharedStyles.addSmallButton} onPress={() => requestOpenMemorial()}>
                        <Text style={sharedStyles.addSmallButtonText}>+ Thêm</Text>
                      </TouchableOpacity>
                    </View>

                    {imageMemorials.length > 0 ? (
                      <FlatList
                        data={imageMemorials}
                        numColumns={2}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                          <View style={{ flex: 0.5, padding: 5 }}>
                            <Image
                              source={{ uri: safeImageUri(item.content) }}
                              style={{
                                width: '100%',
                                height: 150,
                                borderRadius: 12,
                              }}
                              resizeMode="cover"
                            />
                          </View>
                        )}
                      />
                    ) : (
                      <View style={sharedStyles.emptyBox}>
                        <Text style={sharedStyles.emptyBoxIcon}>🖼️</Text>
                        <Text style={sharedStyles.emptyBoxText}>Chưa có kỷ niệm nào</Text>
                      </View>
                    )}

                    {otherMemorials.length > 0 && otherMemorials.map(memorial => (
                      <View key={memorial.id} style={sharedStyles.itemCard}>
                        <View style={sharedStyles.itemCardMain}>
                          <View style={sharedStyles.itemCardIcon}>
                            <Text style={sharedStyles.itemCardIconText}>
                              {memorial.type === 'image' ? '🖼️' : memorial.type === 'video' ? '🎥' : memorial.type === 'audio' ? '🎵' : '📝'}
                            </Text>
                          </View>
                          <View style={sharedStyles.itemCardInfo}>
                            <Text style={sharedStyles.itemCardTitle}>{memorial.title}</Text>
                            <Text style={sharedStyles.itemCardContent} numberOfLines={1}>{memorial.content}</Text>
                            <Text style={sharedStyles.itemCardDate}>{new Date(memorial.date).toLocaleDateString('vi-VN')}</Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TouchableOpacity style={sharedStyles.smallActionButton} onPress={() => openEditMemorial(memorial)}>
                            <Text style={sharedStyles.smallActionButtonText}>Sửa</Text>
                          </TouchableOpacity>
                          <TouchableOpacity style={[sharedStyles.smallActionButton, { backgroundColor: '#fee2e2' }]} onPress={() => confirmDeleteMemorial(memorial.id)}>
                            <Text style={[sharedStyles.smallActionButtonText, { color: '#b91c1c' }]}>Xóa</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </View>

                  <View style={sharedStyles.detailSection}>
                    <View style={sharedStyles.detailSectionHeader}>
                      <Text style={sharedStyles.detailSectionTitle}>Lời viếng cá nhân</Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity style={sharedStyles.addSmallButton} onPress={() => requestOpenTribute()}>
                          <Text style={sharedStyles.addSmallButtonText}>+ Thêm</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[sharedStyles.addSmallButton, { backgroundColor: '#10b981' }]} onPress={quickRecordOrPickAudioAndCreateTribute}>
                          <Text style={sharedStyles.addSmallButtonText}>🎤 Ghi âm & upload</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    {tributes.filter(t => t.memberId === selectedMember.id).length === 0 ? (
                      <View style={sharedStyles.emptyBox}>
                        <Text style={sharedStyles.emptyBoxIcon}>🎤</Text>
                        <Text style={sharedStyles.emptyBoxText}>Chưa có lời viếng nào</Text>
                      </View>
                    ) : (
                      tributes.filter(t => t.memberId === selectedMember.id).map(tribute => (
                        <View key={tribute.id} style={sharedStyles.itemCard}>
                          <View style={sharedStyles.itemCardMain}>
                            <View style={[sharedStyles.itemCardIcon, { backgroundColor: '#f3e8ff' }]}>
                              <Text style={sharedStyles.itemCardIconText}>
                                {tribute.type === 'audio' ? '🎤' : '📝'}
                              </Text>
                            </View>
                            <View style={sharedStyles.itemCardInfo}>
                              <View style={sharedStyles.tributeHeader}>
                                <Text style={sharedStyles.itemCardTitle}>{tribute.author}</Text>
                                <Text style={sharedStyles.itemCardDate}>{new Date(tribute.date).toLocaleDateString('vi-VN')}</Text>
                              </View>
                              <Text style={sharedStyles.itemCardContent}>{tribute.content}</Text>
                            </View>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <TouchableOpacity style={sharedStyles.smallActionButton} onPress={() => openEditTribute(tribute)}>
                              <Text style={sharedStyles.smallActionButtonText}>Sửa</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[sharedStyles.smallActionButton, { backgroundColor: '#fee2e2' }]} onPress={() => confirmDeleteTribute(tribute.id)}>
                              <Text style={[sharedStyles.smallActionButtonText, { color: '#b91c1c' }]}>Xóa</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))
                    )}
                  </View>

                  <View style={sharedStyles.quickActions}>
                    <TouchableOpacity style={[sharedStyles.quickActionButton, { backgroundColor: '#16a34a' }]} onPress={() => openEditModal(selectedMember)}>
                      <Text style={sharedStyles.quickActionButtonText}>Sửa</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={[sharedStyles.quickActionButton, { backgroundColor: '#ef4444' }]} onPress={() => confirmDeleteMember(selectedMember.id)}>
                      <Text style={sharedStyles.quickActionButtonText}>Xóa</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={[sharedStyles.quickActionButton, { backgroundColor: '#2563eb' }]} onPress={() => {
                      // open event modal pre-filled for giỗ
                      setShowEventModal(true);
                      setEventForm({ ...eventForm, title: `Giỗ ${selectedMember.name}`, memberId: selectedMember.id, date: eventForm.date || (new Date().toISOString().slice(0,10)), time: eventForm.time || '' });
                    }}>
                      <Text style={sharedStyles.quickActionButtonText}>Đặt lịch giỗ</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Show combined events for this member (persisted + server) */}
                  <View style={sharedStyles.detailSection}>
                    <Text style={sharedStyles.detailSectionTitle}>Lịch sự kiện liên quan</Text>
                    {loadingLocalEvents ? (
                      <ActivityIndicator />
                    ) : (
                      combinedEvents.filter(ev => ev.memberId === selectedMember.id).length === 0 ? (
                        <View style={sharedStyles.emptyBox}>
                          <Text style={sharedStyles.emptyBoxIcon}>📅</Text>
                          <Text style={sharedStyles.emptyBoxText}>Chưa có sự kiện</Text>
                        </View>
                      ) : (
                        combinedEvents.filter(ev => ev.memberId === selectedMember.id).map(ev => (
                          <View key={ev.id} style={sharedStyles.itemCard}>
                            <View style={sharedStyles.itemCardMain}>
                              <View style={[sharedStyles.itemCardIcon, { backgroundColor: '#eef2ff' }]}>
                                <Text style={sharedStyles.itemCardIconText}>📅</Text>
                              </View>
                              <View style={sharedStyles.itemCardInfo}>
                                <Text style={sharedStyles.itemCardTitle}>{ev.title}</Text>
                                <Text style={sharedStyles.itemCardContent}>{ev.description}</Text>
                                <Text style={sharedStyles.itemCardDate}>{ev.date} {ev.time ? `· ${ev.time}` : ''}</Text>
                              </View>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                              <TouchableOpacity style={sharedStyles.smallActionButton} onPress={() => { setShowEventModal(true); setEventForm(ev); }}>
                                <Text style={sharedStyles.smallActionButtonText}>Sửa</Text>
                              </TouchableOpacity>
                              <TouchableOpacity style={[sharedStyles.smallActionButton, { backgroundColor: '#fee2e2' }]} onPress={() => confirmDeleteEventLocalAndParent(ev.id)}>
                                <Text style={[sharedStyles.smallActionButtonText, { color: '#b91c1c' }]}>Xóa</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        ))
                      )
                    )}
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Tribute Modal (ADD / EDIT) */}
      <Modal
        visible={showTributeModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowTributeModal(false)}
      >
        <View style={sharedStyles.modalOverlay}>
          <View style={sharedStyles.modalContainer}>
            <View style={sharedStyles.modalHeader}>
              <Text style={sharedStyles.modalTitle}>Thêm / Chỉnh sửa lời viếng</Text>
              <TouchableOpacity onPress={() => setShowTributeModal(false)}>
                <Text style={sharedStyles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={sharedStyles.modalContent}>
              <Text style={{ marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Loại</Text>
              <View style={{ flexDirection: 'row', marginBottom: 12 }}>
                <TouchableOpacity
                  style={[sharedStyles.genderOption, tributeForm.type === 'text' && sharedStyles.genderOptionActive, { marginRight: 8 }]}
                  onPress={() => setTributeForm({ ...tributeForm, type: 'text' })}
                >
                  <Text style={[sharedStyles.genderOptionText, tributeForm.type === 'text' && sharedStyles.genderOptionTextActive]}>Văn bản</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[sharedStyles.genderOption, tributeForm.type === 'audio' && sharedStyles.genderOptionActive]}
                  onPress={() => setTributeForm({ ...tributeForm, type: 'audio' })}
                >
                  <Text style={[sharedStyles.genderOptionText, tributeForm.type === 'audio' && sharedStyles.genderOptionTextActive]}>Ghi âm</Text>
                </TouchableOpacity>
              </View>

              <Text style={{ marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Người ghi / Tác giả</Text>
              <TextInput placeholder="Tên của bạn" value={tributeForm.author} onChangeText={(v) => setTributeForm({ ...tributeForm, author: v })} style={sharedStyles.input} />

              {tributeForm.type === 'text' ? (
                <>
                  <Text style={{ marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Nội dung</Text>
                  <TextInput placeholder="Viết lời viếng..." value={tributeForm.content} onChangeText={(v) => setTributeForm({ ...tributeForm, content: v })} style={[sharedStyles.input, sharedStyles.textArea]} multiline numberOfLines={6} />
                </>
              ) : (
                <>
                  <Text style={{ marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Ghi âm / Upload</Text>

                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                    <TouchableOpacity style={[sharedStyles.submitButton, { flex: 1, backgroundColor: isRecordingLocal ? '#f97316' : '#2563eb' }]} onPress={isRecordingLocal ? handleStopRecordingAndUploadInModal : handleStartRecordingInModal}>
                      <Text style={sharedStyles.submitButtonText}>{isRecordingLocal ? 'Dừng & Upload' : 'Bắt đầu ghi'}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={[sharedStyles.submitButton, { flex: 1, backgroundColor: '#10b981' }]} onPress={handlePickAudioInModal}>
                      <Text style={sharedStyles.submitButtonText}>Chọn file audio</Text>
                    </TouchableOpacity>
                  </View>

                  {isUploadingAudio && (
                    <View style={{ alignItems: 'center', marginBottom: 12 }}>
                      <ActivityIndicator size="small" color="#10b981" />
                      <Text style={{ color: '#6b7280', marginTop: 6 }}>Đang upload...</Text>
                    </View>
                  )}

                  {tributeForm.content ? (
                    <View style={{ padding: 8, backgroundColor: '#f3f4f6', borderRadius: 8, marginBottom: 12 }}>
                      <Text style={{ color: '#0f172a' }}>File đã sẵn sàng: {tributeForm.content}</Text>
                      <Text style={{ color: '#6b7280', fontSize: 12 }}>Bạn có thể chỉnh tên tác giả rồi lưu.</Text>
                    </View>
                  ) : (
                    <Text style={{ color: '#6b7280', marginBottom: 12 }}>Chưa có file audio.</Text>
                  )}
                </>
              )}

              <View style={{ flexDirection: 'row', marginTop: 18, justifyContent: 'space-between' }}>
                <TouchableOpacity style={sharedStyles.submitButton} onPress={onSaveTribute}>
                  <Text style={sharedStyles.submitButtonText}>Lưu</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[sharedStyles.submitButton, { backgroundColor: '#F3F4F6' }]} onPress={() => { setShowTributeModal(false); }}>
                  <Text style={[sharedStyles.submitButtonText, { color: '#111827' }]}>Hủy</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Event Modal (ADD / EDIT) */}
      <Modal
        visible={showEventModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEventModal(false)}
      >
        <View style={sharedStyles.modalOverlay}>
          <View style={sharedStyles.modalContainer}>
            <View style={sharedStyles.modalHeader}>
              <Text style={sharedStyles.modalTitle}>{eventForm?.id ? 'Chỉnh sửa sự kiện' : 'Thêm sự kiện'}</Text>
              <TouchableOpacity onPress={() => setShowEventModal(false)}>
                <Text style={sharedStyles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={sharedStyles.modalContent}>
              <Text style={{ marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Tiêu đề</Text>
              <TextInput placeholder="Tiêu đề sự kiện" value={eventForm?.title} onChangeText={(v) => setEventForm({ ...eventForm, title: v })} style={sharedStyles.input} />

              <Text style={{ marginTop: 12, marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Mô tả</Text>
              <TextInput placeholder="Mô tả (tùy chọn)" value={eventForm?.description} onChangeText={(v) => setEventForm({ ...eventForm, description: v })} style={[sharedStyles.input, sharedStyles.textArea]} multiline numberOfLines={3} />

              <Text style={{ marginTop: 12, marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Ngày</Text>
              <TouchableOpacity onPress={openDatePickerForEvent} style={[sharedStyles.input, { justifyContent: 'center' }]}>
                <Text style={{ color: eventForm?.date ? '#111827' : '#6b7280' }}>{eventForm?.date || 'Chọn ngày (YYYY-MM-DD)'}</Text>
              </TouchableOpacity>

              <Text style={{ marginTop: 12, marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Giờ (24h)</Text>
              <TouchableOpacity 
                onPress={() => setShowTimePickerForEvent(true)} 
                style={[
                  sharedStyles.input, 
                  { 
                    justifyContent: 'center',
                    backgroundColor: '#f9fafb',
                    borderColor: '#e5e7eb'
                  }
                ]}
              >
                <Text style={{ 
                  color: eventForm?.time ? '#374151' : '#9ca3af',
                  fontSize: 15
                }}>
                  {eventForm?.time || 'Chọn giờ (HH:MM)'}
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', marginTop: 18, justifyContent: 'space-between' }}>
                <TouchableOpacity style={sharedStyles.submitButton} onPress={onSaveEventFromModal}>
                  <Text style={sharedStyles.submitButtonText}>Lưu</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[sharedStyles.submitButton, { backgroundColor: '#F3F4F6' }]} onPress={() => { setShowEventModal(false); }}>
                  <Text style={[sharedStyles.submitButtonText, { color: '#111827' }]}>Hủy</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Event Date picker modal used by Event Modal */}
      <Modal visible={showDatePickerForEvent} animationType="slide" onRequestClose={() => setShowDatePickerForEvent(false)} presentationStyle="pageSheet">
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={sharedStyles.modalHeader}>
            <TouchableOpacity onPress={() => setShowDatePickerForEvent(false)} style={{ width: 40, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ fontSize: 22 }}>‹</Text>
            </TouchableOpacity>
            <Text style={sharedStyles.modalTitle}>Chọn ngày</Text>
            <View style={{ width: 44 }} />
          </View>

          <View style={{ padding: 12 }}>
            <Calendar
              onDayPress={(d) => onPickDateForEvent(d)}
              markedDates={eventForm?.date ? { [eventForm.date]: { selected: true, selectedColor: '#0EA5A4' } } : {}}
              theme={{ calendarBackground: '#fff' }}
              current={eventForm?.date || undefined}
            />

            <View style={{ flexDirection: 'row', marginTop: 12 }}>
              <TouchableOpacity style={[sharedStyles.submitButton, { flex: 1 }]} onPress={() => {
                if (!eventForm?.date) {
                  const today = new Date();
                  setEventForm({ ...eventForm, date: `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}` });
                }
                setShowDatePickerForEvent(false);
              }}>
                <Text style={sharedStyles.submitButtonText}>Chọn</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[sharedStyles.submitButton, { backgroundColor: '#F3F4F6', marginLeft: 8 }]} onPress={() => setShowDatePickerForEvent(false)}>
                <Text style={[sharedStyles.submitButtonText, { color: '#111827' }]}>Hủy</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Time picker modal */}
      <Modal visible={showTimePickerForEvent} animationType="fade" transparent={true} onRequestClose={() => setShowTimePickerForEvent(false)}>
        <View style={{ 
          flex: 1, 
          backgroundColor: 'rgba(0,0,0,0.5)', 
          justifyContent: 'center', 
          alignItems: 'center' 
        }}>
          <View style={{ 
            backgroundColor: '#fff', 
            borderRadius: 16, 
            padding: 20, 
            width: '85%', 
            maxHeight: '70%'
          }}>
            <Text style={{ 
              fontSize: 18, 
              fontWeight: '600', 
              textAlign: 'center', 
              marginBottom: 20, 
              color: '#111827' 
            }}>
              Chọn thời gian
            </Text>

            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 20 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 8,
                  backgroundColor: '#f3f4f6',
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: '#d1d5db'
                }}
                onPress={() => {
                  const currentHour = eventForm?.time?.split(':')[0] || '00';
                  const hourIndex = parseInt(currentHour);
                  const scrollY = hourIndex * 40;
                  // scroll to current hour position
                }}
              >
                <Text style={{ color: '#374151', fontWeight: '600' }}>
                  Giờ: {eventForm?.time?.split(':')[0] || '00'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 8,
                  backgroundColor: '#f3f4f6',
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: '#d1d5db'
                }}
                onPress={() => {
                  const currentMinute = eventForm?.time?.split(':')[1] || '00';
                  // scroll to current minute position
                }}
              >
                <Text style={{ color: '#374151', fontWeight: '600' }}>
                  Phút: {eventForm?.time?.split(':')[1] || '00'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 12, height: 180 }}>
              {/* Hour picker */}
              <View style={{ flex: 1 }}>
                <ScrollView 
                  style={{ 
                    borderWidth: 1, 
                    borderColor: '#e5e7eb', 
                    borderRadius: 8, 
                    backgroundColor: '#f9fafb'
                  }}
                  showsVerticalScrollIndicator={false}
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <TouchableOpacity
                      key={i}
                      style={{
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                        backgroundColor: eventForm?.time?.split(':')[0] === String(i).padStart(2, '0') ? '#f3f4f6' : 'transparent'
                      }}
                      onPress={() => {
                        const currentMinute = eventForm?.time?.split(':')[1] || '00';
                        setEventForm({ ...eventForm, time: `${String(i).padStart(2, '0')}:${currentMinute}` });
                      }}
                    >
                      <Text style={{
                        textAlign: 'center',
                        fontSize: 16,
                        color: eventForm?.time?.split(':')[0] === String(i).padStart(2, '0') ? '#374151' : '#374151',
                        fontWeight: '500'
                      }}>
                        {String(i).padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Minute picker */}
              <View style={{ flex: 1 }}>
                <ScrollView 
                  style={{ 
                    borderWidth: 1, 
                    borderColor: '#e5e7eb', 
                    borderRadius: 8, 
                    backgroundColor: '#f9fafb'
                  }}
                  showsVerticalScrollIndicator={false}
                >
                  {Array.from({ length: 12 }, (_, i) => i * 5).map(minute => (
                    <TouchableOpacity
                      key={minute}
                      style={{
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                        backgroundColor: eventForm?.time?.split(':')[1] === String(minute).padStart(2, '0') ? '#f3f4f6' : 'transparent'
                      }}
                      onPress={() => {
                        const currentHour = eventForm?.time?.split(':')[0] || '00';
                        setEventForm({ ...eventForm, time: `${currentHour}:${String(minute).padStart(2, '0')}` });
                      }}
                    >
                      <Text style={{
                        textAlign: 'center',
                        fontSize: 16,
                        color: eventForm?.time?.split(':')[1] === String(minute).padStart(2, '0') ? '#374151' : '#374151',
                        fontWeight: '500'
                      }}>
                        {String(minute).padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>

            <View style={{ flexDirection: 'row', marginTop: 20, gap: 12 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  backgroundColor: '#3b82f6',
                  borderRadius: 8,
                  alignItems: 'center'
                }}
                onPress={() => setShowTimePickerForEvent(false)}
              >
                <Text style={{ color: '#fff', fontWeight: '600' }}>Xong</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  backgroundColor: '#f3f4f6',
                  borderRadius: 8,
                  alignItems: 'center'
                }}
                onPress={() => {
                  setEventForm({ ...eventForm, time: '' });
                  setShowTimePickerForEvent(false);
                }}
              >
                <Text style={{ color: '#111827', fontWeight: '600' }}>Xóa</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default MemberModals;