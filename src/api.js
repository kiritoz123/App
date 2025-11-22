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
};