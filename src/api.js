// Simple axios wrapper for the React Native app
// Usage: import API from '../api';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = (typeof process !== 'undefined' && process.env.API_URL) ? process.env.API_URL : 'https://wibu.tokyo/kinhle';
// Note: on Android emulator use 10.0.2.2 to reach localhost; on device or iOS adjust accordingly.

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});
client.interceptors.request.use(cfg => {
  console.log('[API] Request', cfg.method?.toUpperCase(), cfg.url);
  return cfg;
});
client.interceptors.response.use(
  res => res,
  err => {
    console.error('[API] Error', err.config?.url, err.response?.status, err.response?.data || err.message);
    return Promise.reject(err);
  }
);


async function getAuthHeader() {
  try {
    const token = await AsyncStorage.getItem('user_token'); // mobile user token
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch (e) {
    return {};
  }
}

export default {
  client,

  // Banners
  async getBanners() {
    const res = await client.get('/api/public/banners');
    return res.data;
  },

  // Festivals / holidays
  async getFestivals() {
    const res = await client.get('/api/public/festivals');
    return res.data;
  },
  async getFestivalById(id) {
    const res = await client.get(`/api/public/festivals/${id}`);
    return res.data;
  },

  // Prayer templates
  async getPrayerTemplates() {
    const res = await client.get('/api/public/prayers/templates');
    return res.data;
  },

  // Purchase template (requires auth)
  async purchaseTemplate(templateId) {
    const headers = await getAuthHeader();
    const res = await client.post('/api/public/prayers/purchase', { templateId }, { headers });
    return res.data;
  },

  // Masters / tìm thầy
  async getMasters() {
    const res = await client.get('/api/public/masters');
    return res.data;
  },

  // Auth helpers for mobile (login)
  async register(name, email, password) {
    const res = await client.post('/api/auth/register', { name, email, password });
    return res.data;
  },
  async login(email, password) {
    const res = await client.post('/api/auth/login', { email, password });
    return res.data;
  },
  
  // Get user profile (requires token)
  async getUserProfile(token) {
    const headers = token ? { Authorization: `Bearer ${token}` } : await getAuthHeader();
    const res = await client.get('/api/auth/me', { headers });
    // API returns {success: true, data: {user object}}
    return res.data?.data || res.data;
  },
  
  async getBlogs() {
    const res = await client.get('/api/public/blogs');
    return res.data;
  },

  // Items / dụng cụ chuẩn bị
  async getItems(festivalType) {
    const params = festivalType ? { festivalType } : {};
    const res = await client.get('/api/public/items', { params });
    return res.data;
  },

  // Practices - Hướng dẫn thực hành
  async getPractices(festivalType) {
    const params = festivalType ? { festivalType } : {};
    const res = await client.get('/api/public/practices', { params });
    return res.data;
  },

  // Shops - Public
  async getShops() {
    const res = await client.get('/api/public/shops');
    return res.data;
  },
  async getShopById(id) {
    const res = await client.get(`/api/public/shops/${id}`);
    return res.data;
  },

  // Products - Public
  async getProducts(shopId, category) {
    const params = {};
    if (shopId) params.shopId = shopId;
    if (category) params.category = category;
    const res = await client.get('/api/public/products', { params });
    return res.data;
  },
  async getProductById(id) {
    const res = await client.get(`/api/public/products/${id}`);
    return res.data;
  },

  // Shop Management - User (requires auth)
  async createShop(data) {
    const headers = await getAuthHeader();
    const res = await client.post('/api/user/shop', data, { headers });
    return res.data;
  },
  async updateShop(data) {
    const headers = await getAuthHeader();
    const res = await client.put('/api/user/shop', data, { headers });
    return res.data;
  },
  async getMyShop() {
    const headers = await getAuthHeader();
    const res = await client.get('/api/user/shop', { headers });
    return res.data;
  },

  // Product Management - User (requires auth)
  async createProduct(data) {
    const headers = await getAuthHeader();
    const res = await client.post('/api/user/shop/products', data, { headers });
    return res.data;
  },
  async updateProduct(id, data) {
    const headers = await getAuthHeader();
    const res = await client.put(`/api/user/shop/products/${id}`, data, { headers });
    return res.data;
  },
  async deleteProduct(id) {
    const headers = await getAuthHeader();
    const res = await client.delete(`/api/user/shop/products/${id}`, { headers });
    return res.data;
  },

  // Family Trees - Gia phả
  async createFamilyTree(data) {
    const headers = await getAuthHeader();
    const res = await client.post('/api/family-trees', data, { headers });
    return res.data;
  },
  async getFamilyTrees() {
    const headers = await getAuthHeader();
    const res = await client.get('/api/family-trees', { headers });
    return res.data;
  },
  async getFamilyTreeById(id) {
    const headers = await getAuthHeader();
    const res = await client.get(`/api/family-trees/${id}`, { headers });
    return res.data;
  },
  async updateFamilyTree(id, data) {
    const headers = await getAuthHeader();
    const res = await client.put(`/api/family-trees/${id}`, data, { headers });
    return res.data;
  },
  async deleteFamilyTree(id) {
    const headers = await getAuthHeader();
    const res = await client.delete(`/api/family-trees/${id}`, { headers });
    return res.data;
  },

  // Family Members - Thành viên gia phả
  async addFamilyMember(familyTreeId, data) {
    const headers = await getAuthHeader();
    const res = await client.post(`/api/family-trees/${familyTreeId}/members`, data, { headers });
    return res.data;
  },
  async getFamilyMemberById(memberId) {
    const headers = await getAuthHeader();
    const res = await client.get(`/api/family-trees/members/${memberId}`, { headers });
    return res.data;
  },
  async updateFamilyMember(memberId, data) {
    const headers = await getAuthHeader();
    const res = await client.put(`/api/family-trees/members/${memberId}`, data, { headers });
    return res.data;
  },
  async deleteFamilyMember(memberId) {
    const headers = await getAuthHeader();
    const res = await client.delete(`/api/family-trees/members/${memberId}`, { headers });
    return res.data;
  },

  // Media - Album, ghi âm, ghi chú cho thành viên
  async uploadMediaForMember(familyMemberId, formData) {
    const headers = await getAuthHeader();
    const res = await client.post(`/api/family-trees/members/${familyMemberId}/media/upload`, formData, {
      headers: { ...headers, 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
  async createTextNoteForMember(familyMemberId, data) {
    const headers = await getAuthHeader();
    const res = await client.post(`/api/family-trees/members/${familyMemberId}/media/text`, data, { headers });
    return res.data;
  },
  async getMemberMedia(familyMemberId, type) {
    const headers = await getAuthHeader();
    const params = type ? { type } : {};
    const res = await client.get(`/api/family-trees/members/${familyMemberId}/media`, { headers, params });
    return res.data;
  },
  async updateMedia(mediaId, data) {
    const headers = await getAuthHeader();
    const res = await client.put(`/api/media/${mediaId}`, data, { headers });
    return res.data;
  },
  async deleteMedia(mediaId) {
    const headers = await getAuthHeader();
    const res = await client.delete(`/api/media/${mediaId}`, { headers });
    return res.data;
  },

  // ==================== ALBUMS API ====================
  // Create new album
  async createAlbum(data) {
    const headers = await getAuthHeader();
    const res = await client.post('/api/albums', data, { headers });
    return res.data;
  },
  // Get all albums of current user
  async getAlbums() {
    const headers = await getAuthHeader();
    const res = await client.get('/api/albums', { headers });
    return res.data;
  },
  // Get album by ID
  async getAlbumById(albumId) {
    const headers = await getAuthHeader();
    const res = await client.get(`/api/albums/${albumId}`, { headers });
    return res.data;
  },
  // Update album
  async updateAlbum(albumId, data) {
    const headers = await getAuthHeader();
    const res = await client.put(`/api/albums/${albumId}`, data, { headers });
    return res.data;
  },
  // Delete album
  async deleteAlbum(albumId) {
    const headers = await getAuthHeader();
    const res = await client.delete(`/api/albums/${albumId}`, { headers });
    return res.data;
  },
  // Upload media to album (image/audio/video)
  async uploadMediaToAlbum(albumId, formData) {
    const headers = await getAuthHeader();
    const res = await client.post(`/api/albums/${albumId}/media/upload`, formData, {
      headers: { ...headers, 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
  // Create text note in album
  async createTextNoteInAlbum(albumId, data) {
    const headers = await getAuthHeader();
    const res = await client.post(`/api/albums/${albumId}/media/text`, data, { headers });
    return res.data;
  },
  // Get media list in album
  async getAlbumMedia(albumId, type) {
    const headers = await getAuthHeader();
    const params = type ? { type } : {};
    const res = await client.get(`/api/albums/${albumId}/media`, { headers, params });
    return res.data;
  },
};