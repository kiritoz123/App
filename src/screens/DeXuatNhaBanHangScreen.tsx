import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  Image,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import API from '../api';

const DeviceEventEmitter = require('react-native').DeviceEventEmitter || { 
  addListener: () => ({ remove: () => {} }),
  emit: () => {}
};

// Brand colors
const BG = '#F5E6D0';
const PRIMARY = '#7F1313';
const GOLD = '#FBB03B';
const MUTED = '#6b7280';

const USER_KEY = 'user';
const DEFAULT_LOGO = 'https://via.placeholder.com/400x400?text=Shop+Logo';
const DEFAULT_PRODUCT_IMAGE = 'https://via.placeholder.com/600x600?text=Product';

const CATEGORIES = ['Tất cả', 'Hương', 'Hoa quả', 'Bánh kẹo', 'Dụng cụ', 'Vàng mã', 'Khác'];

const formatVND = (v) =>
  (typeof v === 'number' ? v : Number(v || 0)).toLocaleString('vi-VN', { style: 'currency', currency: 'VND' });

export default function DeXuatNhaBanHangScreen({ onBack }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  
  // Data states
  const [shops, setShops] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [myShop, setMyShop] = useState(null);
  
  // Filter states
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [selectedShopId, setSelectedShopId] = useState(null);
  
  // Modal states
  const [createShopVisible, setCreateShopVisible] = useState(false);
  const [createProductVisible, setCreateProductVisible] = useState(false);
  const [productDetailVisible, setProductDetailVisible] = useState(false);
  const [shopDetailVisible, setShopDetailVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedShop, setSelectedShop] = useState(null);

  // Form states
  const [shopForm, setShopForm] = useState({
    name: '',
    description: '',
    owner: '',
    phone: '',
    address: '',
    logo: '',
  });
  
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    image: '',
    category: 'Hương',
    stock: '100',
  });

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
    
    const sub = DeviceEventEmitter.addListener('userUpdated', loadData);
    return () => sub?.remove?.();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      // Load user
      const rawUser = await AsyncStorage.getItem(USER_KEY);
      const u = rawUser ? JSON.parse(rawUser) : null;
      setUser(u);

      // Load shops
      try {
        const shopsData = await API.getShops();
        console.log('[DeXuatNhaBanHangScreen] Shops data:', shopsData);
        setShops(Array.isArray(shopsData) ? shopsData : []);
      } catch (shopErr) {
        console.warn('[DeXuatNhaBanHangScreen] Failed to load shops', shopErr);
        setShops([]);
      }

      // Load all products
      try {
        const productsData = await API.getProducts();
        console.log('[DeXuatNhaBanHangScreen] Products loaded:', productsData?.length);
        setAllProducts(Array.isArray(productsData) ? productsData : []);
      } catch (prodErr) {
        console.warn('[DeXuatNhaBanHangScreen] Failed to load products', prodErr);
        setAllProducts([]);
      }

      // Load my shop if logged in
      if (u) {
        try {
          const myShopData = await API.getMyShop();
          console.log('[DeXuatNhaBanHangScreen] My shop data:', myShopData);
          setMyShop(myShopData);
          
          // Pre-fill shop form with user data
          if (!myShopData && u.name) {
            setShopForm(prev => ({ ...prev, owner: u.name }));
          }
        } catch (err) {
          console.log('[DeXuatNhaBanHangScreen] User has no shop yet');
        }
      }
    } catch (err) {
      console.warn('[DeXuatNhaBanHangScreen] Load error', err);
      // Don't show alert, just log error
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = () => {
    let filtered = allProducts;
    
    if (selectedShopId) {
      filtered = filtered.filter(p => p.shopId === selectedShopId);
    }
    
    if (selectedCategory !== 'Tất cả') {
      filtered = filtered.filter(p => p.category === selectedCategory);
    }
    
    return filtered.filter(p => p.isAvailable);
  };

  const handleCreateShop = async () => {
    if (!user) {
      Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để tạo shop.');
      return;
    }

    if (!shopForm.name.trim() || !shopForm.phone.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên shop và số điện thoại.');
      return;
    }

    setSubmitting(true);
    try {
      const newShop = await API.createShop({
        name: shopForm.name.trim(),
        description: shopForm.description.trim(),
        owner: shopForm.owner.trim() || user.name,
        phone: shopForm.phone.trim(),
        address: shopForm.address.trim(),
        logo: shopForm.logo.trim() || DEFAULT_LOGO,
      });

      setMyShop(newShop);
      setCreateShopVisible(false);
      setShopForm({ name: '', description: '', owner: '', phone: '', address: '', logo: '' });
      
      Alert.alert(
        'Shop đã được tạo!', 
        'Shop của bạn đang chờ admin duyệt. Bạn có thể bắt đầu thêm sản phẩm.',
        [{ text: 'OK', onPress: () => loadData() }]
      );
    } catch (err) {
      console.warn('[DeXuatNhaBanHangScreen] Create shop error', err);
      Alert.alert('Lỗi', err.response?.data?.message || 'Không thể tạo shop. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateProduct = async () => {
    if (!myShop) {
      Alert.alert('Chưa có shop', 'Bạn cần tạo shop trước khi đăng sản phẩm.');
      return;
    }

    if (!productForm.name.trim() || !productForm.price) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên và giá sản phẩm.');
      return;
    }

    setSubmitting(true);
    try {
      // Convert coin to VND (multiply by 1000 for DB storage)
      const priceInVND = Math.ceil(Number(productForm.price) * 1000);
      
      await API.createProduct({
        name: productForm.name.trim(),
        description: productForm.description.trim(),
        price: priceInVND,
        image: productForm.image.trim() || DEFAULT_PRODUCT_IMAGE,
        category: productForm.category,
        stock: Number(productForm.stock) || 100,
        isAvailable: true,
      });

      setCreateProductVisible(false);
      setProductForm({
        name: '',
        description: '',
        price: '',
        image: '',
        category: 'Hương',
        stock: '100',
      });

      Alert.alert('Thành công!', 'Sản phẩm đã được đăng.', [
        { text: 'OK', onPress: () => loadData() }
      ]);
    } catch (err) {
      console.warn('[DeXuatNhaBanHangScreen] Create product error', err);
      Alert.alert('Lỗi', err.response?.data?.message || 'Không thể đăng sản phẩm. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const viewShopDetail = async (shop) => {
    try {
      // Load products for this shop
      const productsData = await API.getProducts(shop.id);
      setAllProducts(Array.isArray(productsData) ? productsData : []);
      
      // Set selected shop and reset category filter
      setSelectedShopId(shop.id);
      setSelectedCategory('Tất cả');
      
      // Also load shop detail for modal if needed
      const shopDetail = await API.getShopById(shop.id);
      setSelectedShop(shopDetail);
    } catch (err) {
      console.warn('[DeXuatNhaBanHangScreen] Load shop detail error', err);
      Alert.alert('Lỗi', 'Không thể tải thông tin shop.');
    }
  };

  const viewProductDetail = (product) => {
    setSelectedProduct(product);
    setProductDetailVisible(true);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor={BG} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={{ color: MUTED, marginTop: 12 }}>Đang tải danh sách shop...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Nhà bán hàng</Text>
        <View style={styles.headerRight}>
          {myShop ? (
            <TouchableOpacity 
              style={styles.addBtn} 
              onPress={() => setCreateProductVisible(true)}
            >
              <Text style={styles.addBtnText}>+ Sản phẩm</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={styles.addBtn} 
              onPress={() => setCreateShopVisible(true)}
            >
              <Text style={styles.addBtnText}>+ Tạo shop</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* My Shop Status */}
        {user && (
          <View style={styles.myShopCard}>
            {myShop ? (
              <>
                <Text style={styles.myShopTitle}>Shop của bạn</Text>
                <View style={styles.shopRow}>
                  <Image source={{ uri: myShop.logo || DEFAULT_LOGO }} style={styles.myShopLogo} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.myShopName}>{myShop.name}</Text>
                    <Text style={styles.myShopStatus}>
                      {myShop.status === 'approved' ? '✓ Đã duyệt' : '⏳ Chờ duyệt'}
                    </Text>
                  </View>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.myShopTitle}>Bạn chưa có shop</Text>
                <Text style={styles.myShopDesc}>Tạo shop để bắt đầu bán hàng</Text>
                <TouchableOpacity 
                  style={[styles.primaryBtn, { marginTop: 12 }]} 
                  onPress={() => setCreateShopVisible(true)}
                >
                  <Text style={styles.primaryBtnText}>Tạo shop ngay</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {/* Shops List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Các cửa hàng ({shops.length})</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {shops.map(shop => {
              const rating = shop.rating ? Number(shop.rating) : 5.0;
              return (
                <TouchableOpacity
                  key={shop.id}
                  style={styles.shopCard}
                  onPress={() => viewShopDetail(shop)}
                >
                  <Image source={{ uri: shop.logo || DEFAULT_LOGO }} style={styles.shopLogo} />
                  <View style={styles.shopInfo}>
                    <Text style={styles.shopName} numberOfLines={1}>{shop.name || 'Shop'}</Text>
                    <Text style={styles.shopOwner} numberOfLines={1}>{shop.owner || ''}</Text>
                    <View style={styles.ratingRow}>
                      <Text style={styles.ratingText}>⭐ {rating.toFixed(1)}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Products Grid - Only show when a shop is selected */}
        {selectedShopId && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>
                  Sản phẩm của {shops.find(s => s.id === selectedShopId)?.name || 'shop'}
                </Text>
                <TouchableOpacity onPress={() => setShopDetailVisible(true)} style={{ marginTop: 4 }}>
                  <Text style={{ color: PRIMARY, fontSize: 12, fontWeight: '600' }}>📍 Xem thông tin shop</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => {
                setSelectedShopId(null);
                setSelectedCategory('Tất cả');
              }}>
                <Text style={styles.clearFilter}>✕ Đóng</Text>
              </TouchableOpacity>
            </View>

            {/* Category Filter for selected shop */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
              {CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryChip,
                    selectedCategory === cat && styles.categoryChipActive
                  ]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text style={[
                    styles.categoryChipText,
                    selectedCategory === cat && styles.categoryChipTextActive
                  ]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.productsGrid}>
              {filteredProducts().map(product => (
                <TouchableOpacity
                  key={product.id}
                  style={styles.productCard}
                  onPress={() => viewProductDetail(product)}
                >
                  <Image
                    source={{ uri: product.image || DEFAULT_PRODUCT_IMAGE }}
                    style={styles.productImage}
                    resizeMode="cover"
                  />
                  <View style={styles.productInfo}>
                    <Text style={styles.productCategory}>{product.category}</Text>
                    <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
                    <Text style={styles.productPrice}>💰 {Math.ceil(product.price / 1000)} coin</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            {filteredProducts().length === 0 && (
              <View style={{ padding: 32, alignItems: 'center' }}>
                <Text style={{ color: MUTED }}>Không có sản phẩm nào</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Create Shop Modal */}
      <Modal visible={createShopVisible} animationType="slide" onRequestClose={() => setCreateShopVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setCreateShopVisible(false)}>
              <Text style={styles.cancelText}>Hủy</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Tạo shop mới</Text>
            <View style={{ width: 44 }} />
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <Text style={styles.formLabel}>Tên shop *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: Shop Đồ Cúng Phật Quang"
              value={shopForm.name}
              onChangeText={(v) => setShopForm({ ...shopForm, name: v })}
            />

            <Text style={styles.formLabel}>Mô tả</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Mô tả về shop của bạn..."
              value={shopForm.description}
              onChangeText={(v) => setShopForm({ ...shopForm, description: v })}
              multiline
            />

            <Text style={styles.formLabel}>Chủ shop</Text>
            <TextInput
              style={styles.input}
              placeholder="Tên chủ shop"
              value={shopForm.owner}
              onChangeText={(v) => setShopForm({ ...shopForm, owner: v })}
            />

            <Text style={styles.formLabel}>Số điện thoại *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: 0901234567"
              value={shopForm.phone}
              onChangeText={(v) => setShopForm({ ...shopForm, phone: v })}
              keyboardType="phone-pad"
            />

            <Text style={styles.formLabel}>Địa chỉ</Text>
            <TextInput
              style={styles.input}
              placeholder="Địa chỉ shop"
              value={shopForm.address}
              onChangeText={(v) => setShopForm({ ...shopForm, address: v })}
            />

            <Text style={styles.formLabel}>Logo (URL)</Text>
            <TextInput
              style={styles.input}
              placeholder="https://..."
              value={shopForm.logo}
              onChangeText={(v) => setShopForm({ ...shopForm, logo: v })}
            />

            <TouchableOpacity 
              style={[styles.primaryBtn, { marginTop: 24 }]} 
              onPress={handleCreateShop}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>Tạo shop</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Create Product Modal */}
      <Modal visible={createProductVisible} animationType="slide" onRequestClose={() => setCreateProductVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setCreateProductVisible(false)}>
              <Text style={styles.cancelText}>Hủy</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Đăng sản phẩm mới</Text>
            <View style={{ width: 44 }} />
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <Text style={styles.formLabel}>Tên sản phẩm *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: Hương trầm cao cấp"
              value={productForm.name}
              onChangeText={(v) => setProductForm({ ...productForm, name: v })}
            />

            <Text style={styles.formLabel}>Mô tả</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Mô tả chi tiết sản phẩm..."
              value={productForm.description}
              onChangeText={(v) => setProductForm({ ...productForm, description: v })}
              multiline
            />

            <Text style={styles.formLabel}>Giá (coin) *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: 150 coin"
              value={productForm.price}
              onChangeText={(v) => setProductForm({ ...productForm, price: v })}
              keyboardType="numeric"
            />
            {productForm.price && (
              <Text style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>
                Sẽ lưu: {Math.ceil(Number(productForm.price) * 1000)} VND
              </Text>
            )}

            <Text style={styles.formLabel}>Danh mục</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8, marginBottom: 8 }}>
              {CATEGORIES.filter(c => c !== 'Tất cả').map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.categoryChip,
                    productForm.category === cat && styles.categoryChipActive
                  ]}
                  onPress={() => setProductForm({ ...productForm, category: cat })}
                >
                  <Text style={[
                    styles.categoryChipText,
                    productForm.category === cat && styles.categoryChipTextActive
                  ]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.formLabel}>Số lượng tồn kho</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: 100"
              value={productForm.stock}
              onChangeText={(v) => setProductForm({ ...productForm, stock: v })}
              keyboardType="numeric"
            />

            <Text style={styles.formLabel}>Ảnh sản phẩm (URL)</Text>
            <TextInput
              style={styles.input}
              placeholder="https://..."
              value={productForm.image}
              onChangeText={(v) => setProductForm({ ...productForm, image: v })}
            />

            <TouchableOpacity 
              style={[styles.primaryBtn, { marginTop: 24 }]} 
              onPress={handleCreateProduct}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>Đăng sản phẩm</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Shop Detail Modal */}
      <Modal visible={shopDetailVisible} animationType="slide" onRequestClose={() => setShopDetailVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => {
              setShopDetailVisible(false);
              setSelectedShopId(null);
            }}>
              <Text style={styles.cancelText}>Đóng</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Chi tiết shop</Text>
            <View style={{ width: 44 }} />
          </View>

          {selectedShop && (
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <Image source={{ uri: selectedShop.logo || DEFAULT_LOGO }} style={styles.detailLogo} />
              <Text style={styles.detailName}>{selectedShop.name || 'Shop'}</Text>
              <Text style={styles.detailOwner}>Chủ shop: {selectedShop.owner || 'N/A'}</Text>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>📞</Text>
                <Text style={styles.detailValue}>{selectedShop.phone || 'N/A'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>📍</Text>
                <Text style={styles.detailValue}>{selectedShop.address || 'N/A'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>⭐</Text>
                <Text style={styles.detailValue}>
                  Đánh giá: {selectedShop.rating ? Number(selectedShop.rating).toFixed(1) : '5.0'}/5.0
                </Text>
              </View>
              <Text style={styles.detailDesc}>{selectedShop.description || ''}</Text>

              <TouchableOpacity 
                style={[styles.primaryBtn, { marginTop: 24 }]}
                onPress={() => {
                  setShopDetailVisible(false);
                  // selectedShopId is already set, products will be filtered
                }}
              >
                <Text style={styles.primaryBtnText}>Xem sản phẩm của shop</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>

      {/* Product Detail Modal */}
      <Modal visible={productDetailVisible} animationType="slide" onRequestClose={() => setProductDetailVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setProductDetailVisible(false)}>
              <Text style={styles.cancelText}>Đóng</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Chi tiết sản phẩm</Text>
            <View style={{ width: 44 }} />
          </View>

          {selectedProduct && (
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <Image
                source={{ uri: selectedProduct.image || DEFAULT_PRODUCT_IMAGE }}
                style={styles.detailProductImage}
                resizeMode="cover"
              />
              <Text style={styles.productDetailCategory}>{selectedProduct.category}</Text>
              <Text style={styles.detailName}>{selectedProduct.name}</Text>
              <Text style={styles.detailPrice}>💰 {Math.ceil(selectedProduct.price / 1000)} coin</Text>
              <Text style={styles.detailDesc}>{selectedProduct.description}</Text>
              
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Kho:</Text>
                <Text style={styles.detailValue}>{selectedProduct.stock} sản phẩm</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Shop:</Text>
                <Text style={styles.detailValue}>
                  {shops.find(s => s.id === selectedProduct.shopId)?.name || 'N/A'}
                </Text>
              </View>

              <TouchableOpacity 
                style={[styles.primaryBtn, { marginTop: 24 }]}
                onPress={() => {
                  const shop = shops.find(s => s.id === selectedProduct.shopId);
                  if (shop) {
                    Alert.alert(
                      'Liên hệ shop', 
                      `${shop.name}\nSĐT: ${shop.phone}\nĐịa chỉ: ${shop.address}`,
                      [
                        { text: 'Đóng', style: 'cancel' },
                        { text: 'Gọi điện', onPress: () => {} }
                      ]
                    );
                  }
                }}
              >
                <Text style={styles.primaryBtnText}>Liên hệ mua hàng</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: BG },
  header: {
    height: 56,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e6e6e6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    justifyContent: 'space-between',
  },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  backIcon: { fontSize: 28, color: PRIMARY, fontWeight: '300' },
  title: { fontSize: 18, fontWeight: '700', color: '#0f172a', flex: 1, marginLeft: 8 },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  addBtn: { backgroundColor: PRIMARY, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  myShopCard: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f3e9e9',
  },
  myShopTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 12 },
  myShopDesc: { color: MUTED, marginBottom: 8 },
  shopRow: { flexDirection: 'row', alignItems: 'center' },
  myShopLogo: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#eee' },
  myShopName: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  myShopStatus: { fontSize: 13, color: MUTED, marginTop: 4 },

  section: { marginTop: 8, paddingHorizontal: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 12 },
  clearFilter: { color: PRIMARY, fontSize: 13, fontWeight: '600' },

  categoryScroll: { marginBottom: 12 },
  categoryChip: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  categoryChipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  categoryChipText: { color: '#374151', fontWeight: '600', fontSize: 13 },
  categoryChipTextActive: { color: '#fff' },

  shopCard: {
    width: 160,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginRight: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f3e9e9',
    overflow: 'hidden',
  },
  shopLogo: { width: '100%', height: 120, backgroundColor: '#eee' },
  shopInfo: { padding: 12 },
  shopName: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  shopOwner: { fontSize: 12, color: MUTED, marginTop: 4 },
  ratingRow: { marginTop: 6 },
  ratingText: { fontSize: 13, color: GOLD, fontWeight: '600' },

  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  productCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f3e9e9',
    overflow: 'hidden',
  },
  productImage: { width: '100%', height: 140, backgroundColor: '#eee' },
  productInfo: { padding: 10 },
  productCategory: { fontSize: 11, color: PRIMARY, fontWeight: '600', textTransform: 'uppercase' },
  productName: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginTop: 6, minHeight: 36 },
  productPrice: { fontSize: 14, color: GOLD, fontWeight: '800', marginTop: 6 },
  productShop: { fontSize: 11, color: MUTED, marginTop: 4 },

  modalHeader: {
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cancelText: { color: PRIMARY, fontWeight: '700' },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },

  formLabel: { marginTop: 16, color: '#374151', fontWeight: '700', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#fff',
    fontSize: 15,
  },

  primaryBtn: {
    backgroundColor: PRIMARY,
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  detailLogo: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#eee', alignSelf: 'center', marginBottom: 16 },
  detailName: { fontSize: 20, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  detailOwner: { fontSize: 14, color: MUTED, textAlign: 'center', marginTop: 6 },
  detailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  detailLabel: { fontSize: 14, fontWeight: '600', marginRight: 8 },
  detailValue: { fontSize: 14, color: '#374151', flex: 1 },
  detailDesc: { fontSize: 14, color: '#6b7280', marginTop: 16, lineHeight: 22 },

  detailProductImage: { width: '100%', height: 280, borderRadius: 12, backgroundColor: '#eee', marginBottom: 16 },
  productDetailCategory: { fontSize: 12, color: PRIMARY, fontWeight: '700', textTransform: 'uppercase' },
  detailPrice: { fontSize: 24, color: GOLD, fontWeight: '900', marginTop: 8 },
});
