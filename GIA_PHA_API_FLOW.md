# 🌳 FLOW TÍCH HỢP API GIA PHẢ

## 📋 Tổng quan

Đã tích hợp đầy đủ API backend cho tính năng Gia Phả. Khi user đăng nhập, hệ thống sẽ:
1. Load family tree từ backend
2. Tạo mới nếu chưa có
3. Đồng bộ CRUD thành viên với backend
4. Upload ảnh/audio lên Cloudinary

---

## 🔄 FLOW HOẠT ĐỘNG

### 1️⃣ KHI USER ĐĂNG NHẬP VÀO APP

```javascript
// GiaPhaScreen.tsx - useEffect khởi động
useEffect(() => {
  loadUserBalance(); // Load số dư coins
  
  // Check xem có token không
  const token = await getAuthToken();
  
  if (token) {
    // ✅ Đã đăng nhập
    
    // Bước 1: Lấy danh sách family trees từ backend
    const trees = await API.getFamilyTrees();
    
    if (trees.length > 0) {
      // Đã có family tree
      setFamilyTreeId(trees[0].id);
      
      // Load members từ backend và map sang local format
      const mappedMembers = trees[0].members.map(m => ({
        id: String(m.id),
        name: m.name,
        role: m.relationship,
        birthYear: m.birthDate ? extractYear(m.birthDate) : '',
        gender: m.gender,
        // ... map tất cả fields
      }));
      
      setFamilyMembers(mappedMembers);
      // Cache local
      AsyncStorage.setItem('giapha_family_v1', JSON.stringify(mappedMembers));
      
    } else {
      // ❌ Chưa có family tree
      // → Hiện nút + để user tạo thành viên đầu tiên
      // → Khi thêm thành viên đầu tiên sẽ tự động tạo family tree
    }
  } else {
    // ❌ Chưa đăng nhập → load từ cache local
    const cached = await AsyncStorage.getItem('giapha_family_v1');
    if (cached) setFamilyMembers(JSON.parse(cached));
  }
}, []);
```

---

### 2️⃣ THÊM THÀNH VIÊN MỚI

```javascript
// handleAddMember()

// Bước 1: Validate form
if (!memberForm.name || !memberForm.gender) {
  Alert.alert('Lỗi', 'Vui lòng nhập đầy đủ thông tin');
  return;
}

// Bước 2: Check đăng nhập
const token = await getAuthToken();
if (!token) {
  Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để thêm thành viên');
  return;
}

// Bước 3: Đảm bảo có Family Tree
let familyTreeId = state.familyTreeId;
if (!familyTreeId) {
  // Tạo family tree mới
  const newTree = await API.createFamilyTree({
    name: 'Gia đình của tôi',
    description: 'Cây gia phả gia đình',
    isPrivate: true,
  });
  familyTreeId = newTree.familyTree.id;
  setFamilyTreeId(familyTreeId);
}

// Bước 4: Chuẩn bị data cho backend
const backendData = {
  name: memberForm.name,
  gender: memberForm.gender,           // 'male' | 'female'
  birthDate: memberForm.birthYear ? `${memberForm.birthYear}-01-01` : undefined,
  deathDate: memberForm.deathYear ? `${memberForm.deathYear}-01-01` : undefined,
  biography: memberForm.biography,
  relationship: memberForm.role,       // 'Ông nội', 'Bà nội'...
  generation: memberForm.generation,   // 1, 2, 3...
  parentId: memberForm.fatherId || memberForm.motherId || undefined,
  avatar: memberForm.avatar || undefined,
};

// Bước 5: POST lên backend
const result = await API.addFamilyMember(familyTreeId, backendData);
// Response: { member: { id: 123, name: '...', ... } }

// Bước 6: Map backend member sang local format
const created = {
  id: String(result.member.id),
  name: memberForm.name,
  role: memberForm.role,
  birthYear: memberForm.birthYear,
  gender: memberForm.gender,
  // ... tất cả fields
  albums: [],
  audioNotes: [],
};

// Bước 7: Cập nhật state và cache
setFamilyMembers([...familyMembers, created]);
await AsyncStorage.setItem('giapha_family_v1', JSON.stringify(newMembers));

Alert.alert('✅ Thành công', 'Đã thêm thành viên vào gia phả');
```

---

### 3️⃣ UPLOAD ẢNH CHO THÀNH VIÊN

```javascript
// pickImageForMember(memberId, mode)
// mode: 'avatar' | 'album'

// Bước 1: Chọn ảnh
const result = await launchImageLibrary({
  mediaType: 'photo',
  quality: 0.8,
});

// Bước 2: Check đăng nhập
const token = await getAuthToken();
if (!token) {
  Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để upload ảnh');
  return;
}

// Bước 3: Đảm bảo Family Tree tồn tại
if (!familyTreeId) {
  const trees = await API.getFamilyTrees();
  if (trees.length > 0) {
    setFamilyTreeId(trees[0].id);
  } else {
    // Tạo mới
    const newTree = await API.createFamilyTree({...});
    setFamilyTreeId(newTree.familyTree.id);
  }
}

// Bước 4: Đảm bảo Member tồn tại trên backend
try {
  await API.getFamilyMemberById(memberId);
} catch (error) {
  if (error.status === 404) {
    // Member chưa có trên backend → Tạo mới
    const member = familyMembers.find(m => m.id === memberId);
    await API.addFamilyMember(familyTreeId, {
      name: member.name,
      gender: member.gender,
      // ... map data
    });
  }
}

// Bước 5: Tạo FormData
const formData = new FormData();
formData.append('file', {
  uri: asset.uri,
  type: asset.type || 'image/jpeg',
  name: asset.fileName || `image_${Date.now()}.jpg`,
});
formData.append('title', mode === 'avatar' ? 'Ảnh đại diện' : 'Ảnh album');

// Bước 6: Upload lên backend
const uploadResult = await API.uploadMediaForMember(memberId, formData);
// Response: { media: { id, url, type, ... } }

const mediaUrl = uploadResult.media.url;
// URL: https://res.cloudinary.com/xxx/kinhle/family/123/abc.jpg

// Bước 7: Cập nhật state
const updatedMembers = familyMembers.map(m => {
  if (m.id !== memberId) return m;
  
  const albums = [...(m.albums || [])];
  if (!albums.includes(mediaUrl)) {
    albums.push(mediaUrl);
  }
  
  return {
    ...m,
    avatar: mode === 'avatar' ? mediaUrl : m.avatar,
    albums,
  };
});

setFamilyMembers(updatedMembers);
await AsyncStorage.setItem('giapha_family_v1', JSON.stringify(updatedMembers));
```

---

### 4️⃣ CẬP NHẬT THÀNH VIÊN

```javascript
// handleUpdateMember()

// Bước 1: Validate
if (!selectedMember) return;
if (!memberForm.name) {
  Alert.alert('Lỗi', 'Vui lòng nhập tên');
  return;
}

// Bước 2: Check token
const token = await getAuthToken();
if (!token) {
  Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để cập nhật');
  return;
}

// Bước 3: Chuẩn bị data
const backendData = {
  name: memberForm.name,
  gender: memberForm.gender,
  birthDate: memberForm.birthYear ? `${memberForm.birthYear}-01-01` : undefined,
  // ... tất cả fields cần update
};

// Bước 4: PUT lên backend
await API.updateFamilyMember(selectedMember.id, backendData);

// Bước 5: Cập nhật local state
const updatedMembers = familyMembers.map(m => {
  if (m.id === selectedMember.id) {
    return { ...m, ...memberForm };
  }
  return m;
});

setFamilyMembers(updatedMembers);
await AsyncStorage.setItem('giapha_family_v1', JSON.stringify(updatedMembers));

Alert.alert('✅ Thành công', 'Đã cập nhật thông tin');
```

---

### 5️⃣ XÓA THÀNH VIÊN

```javascript
// handleDeleteMember(memberId)

Alert.alert('Xóa thành viên', 'Bạn có chắc?', [
  { text: 'Hủy' },
  {
    text: 'Xóa',
    onPress: async () => {
      const token = await getAuthToken();
      
      if (token) {
        // DELETE từ backend
        try {
          await API.deleteFamilyMember(memberId);
          console.log('✅ Deleted from backend');
        } catch (error) {
          console.warn('Backend delete error:', error);
          // Vẫn tiếp tục xóa local nếu backend lỗi
        }
      }
      
      // Xóa local state
      const filtered = familyMembers.filter(m => m.id !== memberId);
      setFamilyMembers(filtered);
      await AsyncStorage.setItem('giapha_family_v1', JSON.stringify(filtered));
      
      Alert.alert('✅ Thành công', 'Đã xóa thành viên');
    }
  }
]);
```

---

### 6️⃣ XEM CHI TIẾT THÀNH VIÊN

```javascript
// onPressNode(member) - Khi tap vào node trên cây

// Bước 1: Center camera vào node
centerOnNode(member.id, 1.6);

// Bước 2: Load media từ backend
try {
  const mediaList = await API.getMemberMedia(member.id);
  // Response: [{ id, type, url, title, ... }]
  
  // Filter theo type
  const images = mediaList.filter(m => m.type === 'image');
  const audios = mediaList.filter(m => m.type === 'audio');
  
  // Map sang local format
  const albums = images.map(m => m.url);
  const audioNotes = audios.map(m => m.url);
  
  // Bước 3: Hiện modal với data từ backend
  setSelectedMember({
    ...member,
    albums: albums.length > 0 ? albums : member.albums || [],
    audioNotes: audioNotes.length > 0 ? audioNotes : member.audioNotes || [],
  });
  
  setShowMemberDetail(true);
  
} catch (error) {
  if (error.status === 404) {
    // Member chưa có trên backend
    console.log('ℹ️ Member not on backend yet');
    setSelectedMember(member);
    setShowMemberDetail(true);
  } else {
    // Lỗi khác → Fallback dùng data local
    setSelectedMember(member);
    setShowMemberDetail(true);
  }
}
```

---

## 📊 DATA MAPPING

### Backend → Frontend

```javascript
// Backend Member Object
{
  id: 123,                           // number
  familyTreeId: 1,
  parentId: null,
  name: "Nguyễn Văn A",
  gender: "male",
  birthDate: "1920-01-01T00:00:00.000Z",
  deathDate: "2000-12-31T00:00:00.000Z",
  avatar: "https://cloudinary.../photo.jpg",
  biography: "Ông nội...",
  relationship: "Ông nội",
  generation: 1,
  createdAt: "...",
  updatedAt: "...",
  media: [
    { id: 5, type: "image", url: "...", title: "..." },
    { id: 6, type: "audio", url: "...", title: "..." }
  ]
}

// ⬇️ Map sang Frontend Format ⬇️

// Frontend Member Object
{
  id: "123",                         // string (convert từ number)
  name: "Nguyễn Văn A",
  role: "Ông nội",                   // từ relationship
  birthYear: "1920",                 // extract year từ birthDate
  deathYear: "2000",                 // extract year từ deathDate
  generation: 1,
  biography: "Ông nội...",
  stories: "",                       // không có trên backend
  avatar: "https://cloudinary.../photo.jpg",
  spouseId: "",                      // không có trên backend (chưa implement)
  gender: "male",
  fatherId: "",                      // từ parentId (cần phân biệt father/mother)
  motherId: "",
  albums: ["url1", "url2"],          // từ media type=image
  audioNotes: ["url3"],              // từ media type=audio
  isPremium: false,                  // không có trên backend
}
```

### Frontend → Backend

```javascript
// Frontend Form Data
{
  name: "Nguyễn Văn A",
  role: "Ông nội",
  birthYear: "1920",
  deathYear: "2000",
  generation: 1,
  biography: "...",
  gender: "male",
  fatherId: "1",
  motherId: "",
  avatar: "...",
}

// ⬇️ Map sang Backend Format ⬇️

// Backend Request Body
{
  name: "Nguyễn Văn A",
  gender: "male",
  birthDate: "1920-01-01",           // từ birthYear + "-01-01"
  deathDate: "2000-01-01",           // từ deathYear + "-01-01"
  biography: "...",
  relationship: "Ông nội",           // từ role
  generation: 1,
  parentId: 1,                       // từ fatherId hoặc motherId (convert string→number)
  avatar: "...",
}
```

---

## 🔐 AUTHENTICATION FLOW

```javascript
// 1. Khi app khởi động
const token = await AsyncStorage.getItem('user_token');

if (token) {
  // ✅ Có token → Load data từ backend
  API.getFamilyTrees()
    .then(trees => {
      // Load members
    })
    .catch(error => {
      if (error.status === 401) {
        // Token hết hạn → Clear & yêu cầu đăng nhập lại
        await AsyncStorage.removeItem('user_token');
        Alert.alert('Phiên đăng nhập hết hạn', 'Vui lòng đăng nhập lại');
      }
    });
} else {
  // ❌ Không có token → Chỉ load cache local
  // User có thể xem offline, nhưng không upload được
}

// 2. Mỗi lần gọi API
async function getAuthToken() {
  try {
    return await AsyncStorage.getItem('user_token');
  } catch (e) {
    return null;
  }
}

// Trong mỗi handler
const token = await getAuthToken();
if (!token) {
  Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để sử dụng tính năng này');
  return;
}

// Tiếp tục call API với token
```

---

## 🎯 ĐIỂM QUAN TRỌNG

### ✅ Đã implement:

1. **Load Family Tree từ backend khi khởi động**
   - Tự động map members sang local format
   - Cache local để dùng offline

2. **Create Member** → POST `/api/family-trees/:id/members`
   - Tự động tạo Family Tree nếu chưa có
   - Trả về backend ID để dùng cho các API khác

3. **Update Member** → PUT `/api/family-trees/members/:id`
   - Cập nhật tất cả fields có thể edit

4. **Delete Member** → DELETE `/api/family-trees/members/:id`
   - Xóa cả media liên quan trên backend

5. **Upload Media** → POST `/api/family-trees/members/:id/media/upload`
   - Tự động tạo member trên backend nếu chưa tồn tại
   - Upload lên Cloudinary qua backend
   - Lưu URL vào state

6. **Load Media** → GET `/api/family-trees/members/:id/media`
   - Load khi tap vào member node
   - Hiện ảnh/audio từ backend

### ⚠️ Lưu ý:

1. **Token expiration**: Cần handle 401 error và yêu cầu login lại
2. **Offline mode**: App vẫn hoạt động khi mất mạng (dùng cache)
3. **Sync conflicts**: Chưa handle trường hợp edit offline rồi sync
4. **Spouse relationship**: Backend chưa có `spouseId`, cần add sau
5. **Parent relationship**: Backend chỉ có 1 `parentId`, cần phân biệt father/mother

---

## 🚀 NEXT STEPS

### Cần implement thêm:

1. **Spouse relationship** trên backend
   - Thêm field `spouseId` vào FamilyMember table
   - API update spouse

2. **Sync indicator** cho user
   - Hiện icon "đang đồng bộ" khi save
   - Badge "chưa đồng bộ" cho offline changes

3. **Error handling** tốt hơn
   - Retry logic cho network errors
   - Queue offline actions

4. **Pull to refresh**
   - User kéo xuống để reload từ backend
   - Sync changes khi có mạng trở lại

5. **Media deletion**
   - Cho phép xóa từng ảnh/audio
   - DELETE `/api/media/:id`

6. **Conflict resolution**
   - Handle khi local & backend khác nhau
   - Last-write-wins hoặc merge strategy

---

## 📱 USER EXPERIENCE

### Khi có mạng + đã đăng nhập:
✅ Load data từ backend  
✅ Thêm/sửa/xóa → Tự động sync lên backend  
✅ Upload ảnh → Lưu trên Cloudinary  
✅ Cache local để load nhanh lần sau

### Khi có mạng + chưa đăng nhập:
⚠️ Load data từ cache local  
❌ Không thêm/sửa/xóa được (yêu cầu đăng nhập)  
❌ Không upload ảnh được

### Khi mất mạng:
⚠️ Load data từ cache local  
⚠️ Có thể xem offline  
❌ Không sync được (lưu local, sync sau khi có mạng)

---

## 🔗 API ENDPOINTS REFERENCE

```
GET    /api/family-trees                      # Lấy danh sách gia phả
POST   /api/family-trees                      # Tạo gia phả mới
GET    /api/family-trees/:id                  # Chi tiết gia phả
PUT    /api/family-trees/:id                  # Cập nhật gia phả
DELETE /api/family-trees/:id                  # Xóa gia phả

POST   /api/family-trees/:id/members          # Thêm thành viên
GET    /api/family-trees/members/:memberId    # Chi tiết thành viên
PUT    /api/family-trees/members/:memberId    # Cập nhật thành viên
DELETE /api/family-trees/members/:memberId    # Xóa thành viên

POST   /api/family-trees/members/:id/media/upload  # Upload ảnh/audio/video
POST   /api/family-trees/members/:id/media/text    # Tạo ghi chú text
GET    /api/family-trees/members/:id/media         # Lấy media của member

PUT    /api/media/:id                         # Cập nhật media
DELETE /api/media/:id                         # Xóa media
```

---

## ✅ DONE!

Tất cả CRUD operations đã được tích hợp với backend API. User có thể:
- ✅ Tạo Family Tree tự động
- ✅ Thêm/sửa/xóa thành viên → Sync backend
- ✅ Upload ảnh/audio → Cloudinary
- ✅ Load media từ backend khi xem chi tiết
- ✅ Offline mode với cache local

Backend URL: `https://wibu.tokyo/kinhle`
