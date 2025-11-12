// MemberModals.tsx
import React, { useEffect, useState } from 'react';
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
} from 'react-native';
import { FamilyMember, Memorial, Tribute, Event } from '../screens/GiaPha/type';
import { styles as sharedStyles } from '../screens/GiaPha/GiaPhaStyles';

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

  // media handlers from parent (no audio)
  pickImageForMember: (memberId: string | null, mode?: 'avatar'|'album') => Promise<string | null>;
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
  } = props;

  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // optimistic local lists so UI updates immediately even if backend / parent update is async
  const [localAlbums, setLocalAlbums] = useState<string[]>([]);
  const [optimisticMemorials, setOptimisticMemorials] = useState<Memorial[]>([]);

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

  // When parent memorials update, remove any optimistic entries that have been persisted
  useEffect(() => {
    if (!optimisticMemorials.length) return;
    // remove optimistic memorials whose content exists in real memorials
    setOptimisticMemorials(prev => prev.filter(opt => !memorials.some(m => m.content === opt.content)));
  }, [memorials]);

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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTributeModal]);

  const openEditMemorial = (memorial: Memorial) => {
    setMemorialForm({ type: memorial.type || 'text', title: memorial.title || '', content: memorial.content || '', memberId: memorial.memberId || selectedMember?.id });
    setEditingMemorialId(memorial.id);
    setShowMemorialModal(true);
  };

  const openEditTribute = (tribute: Tribute) => {
    setTributeForm({ type: tribute.type || 'text', content: tribute.content || '', author: tribute.author || '' });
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
                  <Image source={{ uri: memberForm.avatar }} style={{ width: 96, height: 96, borderRadius: 48 }} />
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
                  <Image source={{ uri: memberForm.avatar }} style={{ width: 96, height: 96, borderRadius: 48 }} />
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
                      <Image source={{ uri: selectedMember.avatar }} style={sharedStyles.detailAvatar} />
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
                      <Text style={sharedStyles.detailSectionTitle}>Kỷ niệm & Album</Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity style={[sharedStyles.addSmallButton, { backgroundColor: '#ef4444' }]} onPress={handleAddImageToAlbum}>
                          <Text style={sharedStyles.addSmallButtonText}>📸 Chọn ảnh mới</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={sharedStyles.addSmallButton} onPress={() => requestOpenMemorial()}>
                          <Text style={sharedStyles.addSmallButtonText}>+ Thêm</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {isUploadingImage && (
                      <View style={{ alignItems: 'center', marginVertical: 10 }}>
                        <ActivityIndicator size="large" color="#3b82f6" />
                        <Text style={{ marginTop: 5, color: '#6b7280' }}>Đang tải ảnh...</Text>
                      </View>
                    )}

                    {imageMemorials.length > 0 ? (
                      <FlatList
                        data={imageMemorials}
                        numColumns={2}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                          <View style={{ flex: 0.5, padding: 5 }}>
                            <Image
                              source={{ uri: item.content }}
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
                      <TouchableOpacity style={sharedStyles.addSmallButton} onPress={() => requestOpenTribute()}>
                        <Text style={sharedStyles.addSmallButtonText}>+ Thêm</Text>
                      </TouchableOpacity>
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
                      setShowEventModal(true);
                      setEventForm({ ...eventForm, title: `Giỗ ${selectedMember.name}` });
                    }}>
                      <Text style={sharedStyles.quickActionButtonText}>Đặt lịch giỗ</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default MemberModals;