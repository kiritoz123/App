import React, { useEffect, useState, useRef } from 'react';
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
  Linking,
  Image,
  Platform,
  TextInput,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
const DeviceEventEmitter = require('react-native').DeviceEventEmitter || { addListener: () => ({ remove: () => {} }) };

// Brand colors (user requested #7F1313)
const BG = '#F5E6D0';
const PRIMARY = '#7F1313';
const ACCENT = '#7F1313';
const GOLD = '#FBB03B';
const MUTED = '#6b7280';

const USER_KEY = 'user'; // preferred place to read logged-in user's walletBalance
const BALANCE_KEY = '@wallet_balance'; // fallback if app still uses separate balance
const MARKET_KEY = 'market_products';
const ORDERS_KEY = '@orders';
const RATE_VND_PER_COIN = 1000;

const DEFAULT_STORE_IMAGE =
  'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?q=80&w=1200&auto=format&fit=crop';
const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1601372112438-0b8d9a0bf8ad?q=80&w=1200&auto=format&fit=crop';

const SAMPLE_STORES = [
  {
    id: 1,
    name: 'Cửa hàng Lễ Tâm',
    address: '123 Hoàng Quốc Việt, Hà Nội',
    phone: '0912345678',
    note: 'Uy tín - giao hàng toàn quốc',
    image: '',
    products: [
      { id: 11, name: 'Bộ lễ cơ bản', price: 150000, description: 'Gói cơ bản: hoa, nến, trái cây', image: '' },
      { id: 12, name: 'Giấy vàng mã (10 tờ)', price: 50000, description: 'Giấy in đẹp, mềm', image: '' },
    ],
  },
  {
    id: 2,
    name: 'Nhà bán Tâm An',
    address: '45 Trần Phú, HCM',
    phone: '0987654321',
    note: 'Đặt trước giảm 10%',
    image: '',
    products: [
      { id: 21, name: 'Bánh dâng cúng (1kg)', price: 120000, description: 'Bánh truyền thống', image: '' },
      { id: 22, name: 'Đèn dầu', price: 20000, description: 'Đèn dầu nhỏ cho bàn thờ', image: '' },
    ],
  },
];

const formatVND = (v) =>
  (typeof v === 'number' ? v : Number(v || 0)).toLocaleString('vi-VN', { style: 'currency', currency: 'VND' });

export default function StoreSelectionScreen({ navigation }) {
  const [stores] = useState(SAMPLE_STORES);
  const [marketProducts, setMarketProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [user, setUser] = useState(null);
  const [balance, setBalance] = useState(0);

  const [cart, setCart] = useState([]); // { product, storeName, qty }
  const [cartVisible, setCartVisible] = useState(false);

  // UI state for posting product
  const [sellVisible, setSellVisible] = useState(false);
  const [newProd, setNewProd] = useState({ name: '', price: '', description: '', imageUri: '' });
  const [posting, setPosting] = useState(false);

  // selected product modal
  const [selectedProduct, setSelectedProduct] = useState(null);

  // toast
  const [toast, setToast] = useState({ text: '', visible: false });
  const toastTimer = useRef(null);

  // floating cart animation - removed, no animation

  useEffect(() => {
    (async () => {
      await loadUserAndMarket();
      setLoading(false);
    })();

    const sub = DeviceEventEmitter.addListener('userUpdated', async () => {
      await loadUserAndMarket();
    });
    return () => sub && sub.remove && sub.remove();
  }, []);

  async function loadUserAndMarket() {
    try {
      const rawUser = await AsyncStorage.getItem(USER_KEY);
      const u = rawUser ? JSON.parse(rawUser) : null;
      setUser(u);
      if (u && typeof u.walletBalance !== 'undefined') {
        setBalance(Number(u.walletBalance || 0));
      } else {
        const b = await AsyncStorage.getItem(BALANCE_KEY);
        setBalance(b ? Number(b) : 0);
      }

      const rawMarket = await AsyncStorage.getItem(MARKET_KEY);
      setMarketProducts(rawMarket ? JSON.parse(rawMarket) : []);
    } catch (e) {
      console.warn('loadUserAndMarket', e);
    }
  }

  const showToast = (text) => {
    setToast({ text, visible: true });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast({ text: '', visible: false }), 2200);
  };

  // No animation for cart, just update state
  const addToCart = (product, storeName = product.storeName || 'Nhà bán') => {
    setCart((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (found) return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      return [...prev, { product, storeName, qty: 1 }];
    });
    showToast(`Đã thêm "${product.name}"`);
  };

  const changeQty = (index, delta) =>
    setCart((prev) => {
      const copy = [...prev];
      copy[index].qty = Math.max(1, copy[index].qty + delta);
      return copy;
    });

  const removeFromCart = (index) => setCart((prev) => prev.filter((_, i) => i !== index));
  const clearCart = () => setCart([]);

  const cartTotalVND = () => cart.reduce((s, it) => s + (it.product.price || 0) * it.qty, 0);
  const coinsNeeded = () => Math.ceil(cartTotalVND() / RATE_VND_PER_COIN);

  const checkoutWithCoins = async () => {
    if (!user && !(await AsyncStorage.getItem(BALANCE_KEY))) {
      Alert.alert('Cần đăng nhập', 'Bạn cần đăng nhập để thanh toán bằng coin.');
      return;
    }
    if (cart.length === 0) {
      Alert.alert('Giỏ hàng trống', 'Thêm sản phẩm rồi thử lại.');
      return;
    }
    const need = coinsNeeded();
    const current = user?.walletBalance ?? Number((await AsyncStorage.getItem(BALANCE_KEY)) || 0);
    if (current < need) {
      Alert.alert('Không đủ coin', `Bạn cần ${need} coin, hiện có ${current} coin.`);
      return;
    }

    try {
      // deduct from user object if exists, else from BALANCE_KEY
      if (user) {
        const updated = { ...user, walletBalance: Number(user.walletBalance || 0) - need };
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(updated));
        setUser(updated);
        setBalance(updated.walletBalance);
      } else {
        const newBal = Number((await AsyncStorage.getItem(BALANCE_KEY)) || 0) - need;
        await AsyncStorage.setItem(BALANCE_KEY, String(newBal));
        setBalance(newBal);
      }

      // save order
      const raw = await AsyncStorage.getItem(ORDERS_KEY);
      const orders = raw ? JSON.parse(raw) : [];
      const order = { id: `ord_${Date.now()}`, createdAt: new Date().toISOString(), totalVND: cartTotalVND(), coinsUsed: need, items: cart };
      orders.unshift(order);
      await AsyncStorage.setItem(ORDERS_KEY, JSON.stringify(orders));

      clearCart();
      setCartVisible(false);
      DeviceEventEmitter.emit && DeviceEventEmitter.emit('userUpdated');
      showToast(`Đã thanh toán ${formatVND(order.totalVND)} bằng ${order.coinsUsed} coin`);
    } catch (err) {
      console.warn('checkout error', err);
      Alert.alert('Lỗi', 'Thanh toán thất bại. Vui lòng thử lại.');
    }
  };

  const postProduct = async () => {
    if (!newProd.name.trim() || !newProd.price) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên và giá sản phẩm.');
      return;
    }
    setPosting(true);
    try {
      const product = {
        id: Math.floor(Math.random() * 1e9),
        name: newProd.name.trim(),
        price: Number(newProd.price),
        description: newProd.description.trim(),
        image: newProd.imageUri || DEFAULT_PRODUCT_IMAGE,
        storeName: user?.name || 'My Store',
      };
      const updatedProducts = [...marketProducts, product];
      await AsyncStorage.setItem(MARKET_KEY, JSON.stringify(updatedProducts));
      setMarketProducts(updatedProducts);
      setPosting(false);
      setSellVisible(false);
      setNewProd({ name: '', price: '', description: '', imageUri: '' });
      showToast('Đăng bán thành công!');
    } catch (err) {
      console.warn('post error', err);
      Alert.alert('Lỗi', 'Đăng bán thất bại.');
      setPosting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor={BG} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.title}>Đề xuất nhà bán hàng</Text>
        <View style={styles.headerRight}>
          <Text style={styles.balanceLabel}>Số dư ví</Text>
          <View style={styles.balanceBox}>
            <Text style={styles.balanceText}>
              {(user?.walletBalance ?? balance).toLocaleString()} coin
            </Text>
          </View>
          <TouchableOpacity style={styles.sellBtn} onPress={() => setSellVisible(true)}>
            <Text style={styles.sellBtnText}>Bán hàng</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
        {/* Stores Section */}
        <Text style={styles.subtitle}>Các cửa hàng gợi ý</Text>
        <FlatList
          data={stores}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          renderItem={({ item: store }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => {
                // Navigate to store detail or show products
                setSelectedProduct(store.products[0]); // Example
              }}
            >
              <Image source={{ uri: store.image || DEFAULT_STORE_IMAGE }} style={styles.cardImage} />
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{store.name}</Text>
                <Text style={styles.cardMeta}>{store.address}</Text>
                <Text style={styles.cardMeta}>{store.note}</Text>
                <View style={styles.cardRow}>
                  <Text style={styles.cardPrice}>{formatVND(store.products[0]?.price || 0)}</Text>
                  <TouchableOpacity style={[styles.addBtn, { backgroundColor: PRIMARY }]}>
                    <Text style={styles.addBtnText}>Xem</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          )}
          contentContainerStyle={styles.grid}
        />

        {/* Market Products Section */}
        <Text style={styles.sectionHeading}>Sản phẩm thị trường</Text>
        <FlatList
          data={marketProducts}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          renderItem={({ item: product }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => setSelectedProduct(product)}
            >
              <Image source={{ uri: product.image || DEFAULT_PRODUCT_IMAGE }} style={styles.cardImage} />
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{product.name}</Text>
                <Text style={styles.cardMeta}>{product.storeName}</Text>
                <Text style={styles.productDescText} numberOfLines={2}>{product.description}</Text>
                <View style={styles.cardRow}>
                  <Text style={styles.cardPrice}>{formatVND(product.price)}</Text>
                  <TouchableOpacity style={[styles.addBtn, { backgroundColor: PRIMARY }]} onPress={() => addToCart(product)}>
                    <Text style={styles.addBtnText}>Thêm</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          )}
          contentContainerStyle={styles.grid}
        />
      </ScrollView>

      {/* Floating Cart Button */}
      <TouchableOpacity
        style={styles.floatingCart}
        onPress={() => setCartVisible(true)}
      >
        <View style={styles.cartButton}>
          <Text style={styles.cartText}>🛒</Text>
          {cart.length > 0 && <Text style={styles.cartSub}>{cart.length}</Text>}
        </View>
      </TouchableOpacity>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <Modal visible={!!selectedProduct} animationType="slide" onRequestClose={() => setSelectedProduct(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setSelectedProduct(null)}><Text style={styles.backText}>Đóng</Text></TouchableOpacity>
              <Text style={styles.modalTitle}>Chi tiết sản phẩm</Text>
              <View style={{ width: 44 }} />
            </View>
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              <Image source={{ uri: selectedProduct.image || DEFAULT_PRODUCT_IMAGE }} style={styles.detailImage} />
              <Text style={styles.sectionTitle}>{selectedProduct.name}</Text>
              <Text style={styles.cardMeta}>{selectedProduct.storeName}</Text>
              <Text style={styles.productDescText}>{selectedProduct.description}</Text>
              <Text style={styles.sectionPrice}>{formatVND(selectedProduct.price)}</Text>
              <TouchableOpacity style={[styles.addBtn, { backgroundColor: PRIMARY, alignSelf: 'center', marginTop: 16 }]} onPress={() => {
                addToCart(selectedProduct);
                setSelectedProduct(null);
              }}>
                <Text style={styles.addBtnText}>Thêm vào giỏ</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}

      {/* Sell Modal */}
      <Modal visible={sellVisible} animationType="slide" onRequestClose={() => setSellVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setSellVisible(false)}><Text style={styles.backText}>Hủy</Text></TouchableOpacity>
            <Text style={styles.modalTitle}>Đăng sản phẩm mới</Text>
            <View style={{ width: 44 }} />
          </View>
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <Text style={styles.sectionTitle}>Thông tin sản phẩm</Text>
            <Text style={styles.formLabel}>Tên sản phẩm</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: Bánh chưng"
              value={newProd.name}
              onChangeText={(v) => setNewProd({ ...newProd, name: v })}
            />
            <Text style={styles.formLabel}>Giá (VND)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: 50000"
              value={newProd.price}
              onChangeText={(v) => setNewProd({ ...newProd, price: v })}
              keyboardType="numeric"
            />
            <Text style={styles.formLabel}>Mô tả</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Mô tả chi tiết sản phẩm..."
              value={newProd.description}
              onChangeText={(v) => setNewProd({ ...newProd, description: v })}
              multiline
            />
            <Text style={styles.formLabel}>Ảnh sản phẩm</Text>
            <TouchableOpacity style={styles.pickBtn} onPress={() => {
              // Implement image picker here
              Alert.alert('Chọn ảnh', 'Tính năng chọn ảnh sẽ được thêm sau.');
            }}>
              <Text style={{ color: '#fff', fontWeight: '600' }}>Chọn ảnh</Text>
            </TouchableOpacity>
            <Text style={styles.cardMeta}>{newProd.imageUri ? 'Đã chọn' : 'Chưa chọn ảnh'}</Text>
            <View style={{ marginTop: 24, flexDirection: 'row', justifyContent: 'space-around' }}>
              <TouchableOpacity style={[styles.postBtn, { backgroundColor: '#6b7280' }]} onPress={() => setSellVisible(false)}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.postBtn, { backgroundColor: PRIMARY }]} onPress={postProduct} disabled={posting}>
                {posting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Đăng bán</Text>}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Cart modal */}
      <Modal visible={cartVisible} animationType="slide" onRequestClose={() => setCartVisible(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setCartVisible(false)}><Text style={styles.backText}>Đóng</Text></TouchableOpacity>
            <Text style={styles.modalTitle}>Giỏ hàng</Text>
            <View style={{ width: 44 }} />
          </View>

          <ScrollView contentContainerStyle={{ padding: 16 }}>
            {cart.length === 0 ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text>Giỏ hàng trống</Text>
              </View>
            ) : (
              cart.map((it, idx) => (
                <View key={`${it.product.id}-${idx}`} style={styles.productRow}>
                  <Image source={{ uri: it.product.image || DEFAULT_PRODUCT_IMAGE }} style={styles.rowImage} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.productName}>{it.product.name}</Text>
                    <Text style={styles.cardMeta}>{it.storeName}</Text>
                    <Text style={styles.productPrice}>{formatVND(it.product.price)}</Text>
                  </View>

                  <View style={{ alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <TouchableOpacity onPress={() => changeQty(idx, -1)} style={styles.qtyBtn}><Text>-</Text></TouchableOpacity>
                      <Text style={{ marginHorizontal: 8 }}>{it.qty}</Text>
                      <TouchableOpacity onPress={() => changeQty(idx, 1)} style={styles.qtyBtn}><Text>+</Text></TouchableOpacity>
                    </View>
                    <TouchableOpacity onPress={() => removeFromCart(idx)} style={{ marginTop: 8 }}><Text style={{ color: PRIMARY }}>Xóa</Text></TouchableOpacity>
                  </View>
                </View>
              ))
            )}

            <View style={{ marginTop: 16 }}>
              <Text style={{ fontWeight: '700' }}>Tổng: {formatVND(cartTotalVND())}  •  Cần: {coinsNeeded()} coin</Text>
              <Text style={{ color: MUTED, marginTop: 6 }}>Số dư ví: {(user?.walletBalance ?? balance).toLocaleString()} coin</Text>

              <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => { clearCart(); showToast('Giỏ hàng đã làm trống'); }}>
                  <Text style={{ color: '#111', fontWeight: '700' }}>Xóa tất cả</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.checkoutBtn, { backgroundColor: PRIMARY }]} onPress={checkoutWithCoins}>
                  <Text style={styles.checkoutBtnText}>Thanh toán bằng coin</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Toast */}
      {toast.visible && (
        <View style={styles.toast}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{toast.text}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: BG },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingHorizontal: 16 },
  title: { fontSize: 22, fontWeight: '800', color: PRIMARY },
  subtitle: { color: MUTED, marginBottom: 12, paddingHorizontal: 16 },
  headerRight: { alignItems: 'flex-end' },
  balanceLabel: { color: MUTED, fontSize: 12 },
  balanceBox: { marginTop: 6, backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#f3e9e9' },
  balanceText: { color: PRIMARY, fontWeight: '800' },
  sellBtn: { marginTop: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: PRIMARY },
  sellBtnText: { color: '#fff', fontWeight: '700' },

  sectionHeading: { marginTop: 8, marginBottom: 10, fontWeight: '800', color: '#0f172a', paddingHorizontal: 16 },
  grid: { paddingHorizontal: 4 },
  card: { width: '48%', backgroundColor: '#fff', borderRadius: 12, marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#f5e7e7', marginRight: '4%' },
  cardImage: { width: '100%', height: 120, backgroundColor: '#eee' },
  cardBody: { padding: 10 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  cardMeta: { fontSize: 12, color: MUTED, marginTop: 4 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  cardPrice: { color: GOLD, fontWeight: '800' },
  addBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '700' },

  floatingCart: { position: 'absolute', right: 16, bottom: 28 },
  cartButton: { backgroundColor: PRIMARY, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 28, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowOffset: { width: 0, height: 6 }, shadowRadius: 8, elevation: 6, flexDirection: 'row' },
  cartText: { color: '#fff', fontWeight: '800' },
  cartSub: { color: '#fff', fontSize: 12, marginLeft: 4 },

  modalHeader: { height: 60, borderBottomWidth: 1, borderBottomColor: '#eee', paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backText: { color: PRIMARY, fontWeight: '700' },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  detailImage: { width: '100%', height: 240, borderRadius: 12, backgroundColor: '#eee', marginBottom: 12 },

  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginTop: 6 },
  productDescText: { color: '#374151', marginTop: 8 },
  sectionPrice: { color: GOLD, fontWeight: '900', marginTop: 12, fontSize: 16 },

  formLabel: { marginTop: 12, color: '#374151', fontWeight: '700' },
  input: { marginTop: 8, borderWidth: 1, borderColor: '#ececec', borderRadius: 10, padding: 10, backgroundColor: '#fff' },
  pickBtn: { marginTop: 8, padding: 10, backgroundColor: PRIMARY, borderRadius: 8, alignItems: 'center' },
  postBtn: { backgroundColor: PRIMARY, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 8 },

  productRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, backgroundColor: '#fff', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#f3f3f3' },
  rowImage: { width: 56, height: 56, borderRadius: 8, backgroundColor: '#eee' },
  productName: { fontWeight: '800' },
  productPrice: { color: GOLD, fontWeight: '800', marginTop: 6 },
  qtyBtn: { width: 30, height: 30, borderRadius: 6, backgroundColor: '#f3f4f6', justifyContent: 'center', alignItems: 'center' },

  checkoutBtn: { marginTop: 16, padding: 12, borderRadius: 10, alignItems: 'center', flex: 1 },
  checkoutBtnText: { color: '#fff', fontWeight: '800' },

  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: '#f3f4f6', flex: 1, alignItems: 'center', marginRight: 8 },

  toast: { position: 'absolute', bottom: 90, left: 24, right: 24, backgroundColor: PRIMARY, padding: 12, borderRadius: 10, alignItems: 'center', zIndex: 50 },
});