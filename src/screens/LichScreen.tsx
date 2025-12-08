import React, { act, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Modal,
  TextInput,
  Platform,
  Alert,
  StyleSheet,
  InteractionManager,
  Keyboard,
  DeviceEventEmitter,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import notifee, { AndroidImportance, TimestampTrigger, TriggerType } from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { globalStyles } from '../styles/globalStyles';
import Header from '../components/Header';
import API from '../api';

interface EventItem {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  time?: string; // HH:mm (optional)
  type?: 'holiday' | 'memorial' | 'ceremony' | 'other';
  notifyId?: string | null;
  description?: string; // Chi tiết sự kiện
  source?: 'user' | 'festival' | 'giapha'; // Nguồn sự kiện
}

const EVENTS_KEY = '@app_events_v1';
const GIAPHA_EVENTS_KEY = 'giapha_events_v1';
const FESTIVALS_COUNT_KEY = '@festivals_count_v1';
const TIMEZONE = 7; // Vietnam

// Helper to strip HTML tags and decode HTML entities, preserve line breaks
const stripHtml = (html: string): string => {
  if (!html) return '';
  
  let text = html;
  
  // Convert block elements to line breaks
  text = text.replace(/<\/p>/gi, '\n\n');
  text = text.replace(/<p[^>]*>/gi, '');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/div>/gi, '\n');
  text = text.replace(/<div[^>]*>/gi, '');
  text = text.replace(/<\/h[1-6]>/gi, '\n\n');
  text = text.replace(/<h[1-6][^>]*>/gi, '');
  text = text.replace(/<\/li>/gi, '\n');
  text = text.replace(/<li[^>]*>/gi, '• ');
  text = text.replace(/<\/ul>/gi, '\n');
  text = text.replace(/<ul[^>]*>/gi, '');
  text = text.replace(/<\/ol>/gi, '\n');
  text = text.replace(/<ol[^>]*>/gi, '');
  
  // Remove all other HTML tags
  text = text.replace(/<[^>]*>/g, '');
  
  // Decode common HTML entities
  text = text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&lsquo;/g, "'")
    .replace(/&rsquo;/g, "'");
  
  // Clean up extra whitespace but preserve single line breaks
  text = text.replace(/[ \t]+/g, ' '); // Multiple spaces/tabs to single space
  text = text.replace(/\n\s*\n\s*\n/g, '\n\n'); // Max 2 consecutive line breaks
  text = text.trim();
  
  return text;
};

/* ---------- Lunar helpers (kept as functions) ---------- */
const INT = (d: number) => Math.floor(d);

function jdFromDate(dd: number, mm: number, yy: number): number {
  let a = INT((14 - mm) / 12);
  let y = yy + 4800 - a;
  let m = mm + 12 * a - 3;
  let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
  if (jd < 2299161) {
    jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
  }
  return jd;
}

function NewMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = Math.PI / 180;
  let Jd1 =
    2415020.75933 +
    29.53058868 * k +
    0.0001178 * T2 -
    0.000000155 * T3 +
    0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  let M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  let Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  let F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 =
    (0.1734 - 0.000393 * T) * Math.sin(M * dr) +
    0.0021 * Math.sin(2 * dr * M) -
    0.4068 * Math.sin(Mpr * dr) +
    0.0161 * Math.sin(dr * 2 * Mpr) -
    0.0004 * Math.sin(dr * 3 * Mpr) +
    0.0104 * Math.sin(dr * 2 * F) -
    0.0051 * Math.sin(dr * (M + Mpr)) -
    0.0074 * Math.sin(dr * (M - Mpr)) +
    0.0004 * Math.sin(dr * (2 * F + M)) -
    0.0004 * Math.sin(dr * (2 * F - M)) -
    0.0006 * Math.sin(dr * (2 * F + Mpr)) +
    0.0010 * Math.sin(dr * (2 * F - Mpr)) +
    0.0005 * Math.sin(dr * (2 * Mpr + M));
  let deltaT = 0;
  if (T < -11) {
    deltaT = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
  } else {
    deltaT = -0.000278 + 0.000265 * T + 0.000262 * T2;
  }
  return Jd1 + C1 - deltaT;
}

function SunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = Math.PI / 180;
  let M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  let L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL =
    (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M) +
    (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) +
    0.000290 * Math.sin(dr * 3 * M);
  let L = L0 + DL;
  L = L * dr;
  L = L - Math.PI * 2 * Math.floor(L / (Math.PI * 2));
  return Math.floor((L / Math.PI) * 6);
}

function getLunarMonth11(yy: number, timeZone: number) {
  let off = jdFromDate(31, 12, yy) - 2415021.076998695;
  let k = INT(off / 29.530588853);
  let nm = NewMoon(k);
  let sunLong = SunLongitude(INT(nm + 0.5 + timeZone / 24));
  if (sunLong >= 9) {
    nm = NewMoon(k - 1);
  }
  return INT(nm + 0.5 + timeZone / 24);
}

function getLeapMonthOffset(a11: number, timeZone: number) {
  let k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  let last = 0;
  let i = 1;
  let arc = SunLongitude(INT(NewMoon(k + i) + 0.5 + timeZone / 24));
  do {
    last = arc;
    i++;
    arc = SunLongitude(INT(NewMoon(k + i) + 0.5 + timeZone / 24));
  } while (arc !== last && i < 14);
  return i - 1;
}

function convertSolar2Lunar(dd: number, mm: number, yy: number, timeZone: number) {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = INT(NewMoon(k + 1) + 0.5 + timeZone / 24);
  if (monthStart > dayNumber) {
    monthStart = INT(NewMoon(k) + 0.5 + timeZone / 24);
  }
  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear = yy;
  if (a11 >= monthStart) {
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    b11 = getLunarMonth11(yy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  let diff = INT((monthStart - a11) / 29);
  let lunarMonth = diff + 11;
  let lunarLeap = 0;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) lunarLeap = 1;
    }
  }
  if (lunarMonth > 12) lunarMonth -= 12;
  if (lunarMonth >= 11 && diff < 4) lunarYear = yy - 1;
  return { lunarDay, lunarMonth, lunarYear, lunarLeap };
}

/* ---------- Persistence helpers (declared as functions so they're available when used) ---------- */
async function persistEvents(events: EventItem[]) {
  try {
    await AsyncStorage.setItem(EVENTS_KEY, JSON.stringify(events));
  } catch (e) {
    console.warn('persist events error', e);
  }
}

async function loadPersistedEvents(): Promise<EventItem[]> {
  try {
    const [userEventsRaw, giaphaEventsRaw, festivalsData] = await Promise.all([
      AsyncStorage.getItem(EVENTS_KEY),
      AsyncStorage.getItem(GIAPHA_EVENTS_KEY),
      API.getFestivals().catch(() => []),
    ]);

    const allEvents: EventItem[] = [];

    // 1. Load user-created events
    if (userEventsRaw) {
      const userEvents = JSON.parse(userEventsRaw);
      allEvents.push(...userEvents.map((e: any) => ({ ...e, source: 'user' })));
    }

    // 2. Load events from Gia Pha
    if (giaphaEventsRaw) {
      const giaphaEvents = JSON.parse(giaphaEventsRaw);
      if (Array.isArray(giaphaEvents)) {
        giaphaEvents.forEach((e: any) => {
          allEvents.push({
            id: `giapha-${e.id}`,
            date: e.date,
            name: e.title || 'Sự kiện Gia Phả',
            time: e.time,
            type: e.type === 'anniversary' ? 'memorial' : e.type === 'memorial' ? 'memorial' : 'other',
            description: e.description,
            source: 'giapha',
          });
        });
      }
    }

    // 3. Load festivals from API
    if (Array.isArray(festivalsData) && festivalsData.length > 0) {
      // Cache festivals count for CaNhanScreen stats
      try {
        await AsyncStorage.setItem(FESTIVALS_COUNT_KEY, JSON.stringify(festivalsData.length));
      } catch (e) {
        console.warn('cache festivals count error', e);
      }
      
      festivalsData.forEach((festival: any) => {
        const dateStr = formatDateToISO(festival.date || festival.formattedDate);
        if (dateStr) {
          allEvents.push({
            id: `festival-${festival.id}`,
            date: dateStr,
            name: festival.title || festival.name || 'Ngày lễ',
            time: '00:00',
            type: 'holiday',
            description: `${festival.lunarDate || festival.lunar || ''}\n${festival.description || ''}`.trim(),
            source: 'festival',
          });
        }
      });
    } else {
      // No festivals, cache 0
      try {
        await AsyncStorage.setItem(FESTIVALS_COUNT_KEY, '0');
      } catch (e) {
        console.warn('cache festivals count error', e);
      }
    }

    return allEvents;
  } catch (e) {
    console.warn('load events error', e);
    return [];
  }
}

// Helper to convert various date formats to YYYY-MM-DD
function formatDateToISO(dateInput: any): string | null {
  if (!dateInput) return null;
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  } catch {
    return null;
  }
}

/* ---------- Notification helpers with guards ---------- */
async function createNotifeeChannel() {
  try {
    // guard: if notifee not installed/linked, skip quietly
    if (!notifee || typeof notifee.createChannel !== 'function') return;
    if (Platform.OS === 'android') {
      await notifee.createChannel({
        id: 'calendar-events',
        name: 'Calendar events',
        importance: AndroidImportance.DEFAULT,
      });
    }
  } catch (e) {
    console.warn('create channel error', e);
  }
}

async function scheduleLocalNotification(ev: EventItem) {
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
        title: 'Nhắc nhở sự kiện',
        body: `${ev.name} ${ev.time ? '— ' + ev.time : ''}`,
        data: { eventId: ev.id },
        android: {
          channelId: 'calendar-events',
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

/* ---------- Utility helpers ---------- */
function iso(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function iterateDateRange(startISO: string, endISO: string) {
  const res: string[] = [];
  const s = new Date(startISO + 'T00:00:00');
  const e = new Date(endISO + 'T00:00:00');
  const step = s <= e ? 1 : -1;
  const cur = new Date(s);
  while (true) {
    res.push(iso(cur));
    if (iso(cur) === iso(e)) break;
    cur.setDate(cur.getDate() + step);
  }
  return res;
}

/* ---------- Component ---------- */

const LichScreen: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [currentMonth, setCurrentMonth] = useState<{ year: number; month: number }>(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  });
  const [events, setEventsState] = useState<EventItem[]>([]);
  const [showDayModal, setShowDayModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEventName, setNewEventName] = useState('');
  const [newEventTime, setNewEventTime] = useState('09:00');
  const [editingDate, setEditingDate] = useState<string>(selectedDate);

  // NEW: date picker modal for Add, and newEventDate + type
  const [showDatePickerForAdd, setShowDatePickerForAdd] = useState(false);
  const [newEventDate, setNewEventDate] = useState<string>(selectedDate);
  const [newEventType, setNewEventType] = useState<EventItem['type']>('other');

  // UI state: tabs and range countdown and range-picker modal
  const [activeTab, setActiveTab] = useState<'calendar' | 'countdown' | 'events'>('calendar');
  const [rangeStart, setRangeStart] = useState<string>(''); // YYYY-MM-DD
  const [rangeEnd, setRangeEnd] = useState<string>(''); // YYYY-MM-DD
  const [rangeResult, setRangeResult] = useState<{ days: number; inclusive: boolean } | null>(null);
  const [rangeEvents, setRangeEvents] = useState<EventItem[]>([]);
  const [showRangePicker, setShowRangePicker] = useState<boolean>(false);
  const [rangePickerTarget, setRangePickerTarget] = useState<'start' | 'end'>('start');

  // Search / convert states (kept from prior)
  const [searchMode, setSearchMode] = useState<'solar' | 'lunar'>('solar');
  const [searchSolar, setSearchSolar] = useState<string>(''); // YYYY-MM-DD
  const [searchLunarDay, setSearchLunarDay] = useState<string>('');
  const [searchLunarMonth, setSearchLunarMonth] = useState<string>('');
  const [searchLunarYear, setSearchLunarYear] = useState<string>('');
  const [searchResult, setSearchResult] = useState<{ solar?: string; lunar?: string; events: EventItem[] } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Function to reload all events
  const reloadEvents = async () => {
    setIsRefreshing(true);
    try {
      const ev = await loadPersistedEvents();
      setEventsState(ev || []);
    } catch (e) {
      console.warn('Reload events error:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      await createNotifeeChannel();
      try {
        if (Platform.OS === 'ios' && notifee && typeof notifee.requestPermission === 'function') {
          await notifee.requestPermission();
        }
      } catch (err) {
        console.warn('notifee permission error', err);
      }

      await reloadEvents();
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Reload events when screen is focused (to sync with Gia Pha changes)
  useEffect(() => {
    const interval = setInterval(() => {
      reloadEvents();
    }, 30000); // Reload every 30 seconds

    return () => clearInterval(interval);
  }, []);

  // lunar map for current month
  const lunarMap = useMemo(() => {
    const map: Record<string, string> = {};
    const { year, month } = currentMonth;
    const daysInMonth = new Date(year, month, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      try {
        const lunar = convertSolar2Lunar(d, month, year, TIMEZONE);
        const key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        map[key] = `${lunar.lunarDay}/${lunar.lunarMonth}${lunar.lunarLeap ? ' (K)' : ''}`;
      } catch {
        const key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        map[key] = '';
      }
    }
    return map;
  }, [currentMonth]);

  const markedDates = useMemo(() => {
    const marks: any = {};
    marks[selectedDate] = { selected: true, selectedColor: '#0EA5A4' };
    events.forEach((e) => {
      if (!marks[e.date]) marks[e.date] = {};
      if (!marks[e.date].dots) marks[e.date].dots = [];
      marks[e.date].dots.push({
        key: e.id,
        color: e.type === 'holiday' ? '#2563EB' : e.type === 'memorial' ? '#DC2626' : '#7C3AED',
      });
    });
    Object.keys(marks).forEach((k) => {
      if (marks[k].selected && marks[k].dots && marks[k].dots.length > 0) {
        marks[k] = { ...marks[k], marked: true };
      } else if (marks[k].dots && marks[k].dots.length > 0) {
        marks[k] = { marked: true, dots: marks[k].dots };
      }
    });
    return marks;
  }, [events, selectedDate]);

  const eventsForDate = (dateStr: string) => events.filter((e) => e.date === dateStr);

  const openDay = (dateStr: string) => {
    InteractionManager.runAfterInteractions(() => {
      setEditingDate(dateStr);
      setSelectedDate(dateStr);
      setShowDayModal(true);
    });
  };

  const onMonthChange = (month: { year: number; month: number }) => {
    setCurrentMonth({ year: month.year, month: month.month });
  };

  // When opening add modal we make sure newEventDate/newEventType reflect current editingDate/default
  const openAddForDate = (dateStr?: string) => {
    const base = dateStr || editingDate || selectedDate;
    setEditingDate(base);
    setNewEventDate(base);
    setNewEventType('other');
    setNewEventName('');
    setNewEventTime('09:00');
    setShowAddModal(true);
  };

  const addEvent = async () => {
    if (!newEventName.trim()) {
      Alert.alert('Thiếu tên sự kiện', 'Vui lòng nhập tên sự kiện.');
      return;
    }

    const ev: EventItem = {
      id: `ev-${Date.now()}`,
      date: newEventDate || editingDate || selectedDate,
      name: newEventName.trim(),
      time: newEventTime ? newEventTime.trim() : undefined,
      type: newEventType || 'other',
      notifyId: null,
      source: 'user',
    };

    // try to schedule if notifee available
    try {
      const notifyId = await scheduleLocalNotification(ev);
      if (notifyId) ev.notifyId = notifyId;
    } catch (e) {
      console.warn('schedule error', e);
    }

    const next = [ev, ...events];
    setEventsState(next);
    
    // Only persist user events
    const userEvents = next.filter(e => e.source === 'user' || !e.source);
    await persistEvents(userEvents);
    DeviceEventEmitter.emit('giaPhaUpdated');

    setNewEventName('');
    setNewEventTime('09:00');
    setShowAddModal(false);
    setShowDayModal(true);
    setEditingDate(ev.date);
    setSelectedDate(ev.date);
    Alert.alert('Đã tạo', 'Sự kiện đã được lưu.');
  };

  const removeEvent = async (ev: EventItem) => {
    // Only allow deleting user-created events
    if (ev.source && ev.source !== 'user') {
      Alert.alert(
        'Không thể xóa',
        'Sự kiện này đến từ ' + (ev.source === 'festival' ? 'danh sách ngày lễ' : 'gia phả') + ' và không thể xóa.'
      );
      return;
    }

    Alert.alert('Xác nhận', `Bạn muốn xóa "${ev.name}"?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          await cancelScheduledNotificationById(ev.notifyId ?? undefined);
          const next = events.filter((e) => e.id !== ev.id);
          setEventsState(next);
          
          // Only persist user events
          const userEvents = next.filter(e => e.source === 'user' || !e.source);
          await persistEvents(userEvents);
          DeviceEventEmitter.emit('giaPhaUpdated');
        },
      },
    ]);
  };

  // Small Day component showing Gregorian + lunar
  const DayComponent = ({ date, state }: any) => {
    const dateString = date.dateString;
    const lunar = lunarMap[dateString] ?? '';
    const isSelected = selectedDate === dateString;
    const hasEvents = events.some(e => e.date === dateString);
    
    return (
      <TouchableOpacity onPress={() => openDay(dateString)} activeOpacity={0.8} style={{ width: 40, alignItems: 'center', paddingVertical: 6 }}>
        <View style={[
          styles.dayCircle, 
          isSelected ? styles.dayCircleSelected : undefined,
          hasEvents && !isSelected ? { backgroundColor: '#FEF3C7', borderWidth: 2, borderColor: '#F59E0B' } : undefined
        ]}>
          <Text style={[
            styles.dayNumber, 
            { 
              color: isSelected ? '#fff' : hasEvents ? '#D97706' : state === 'disabled' ? '#c7cbd1' : '#0f172a',
              fontWeight: hasEvents ? '800' : '400'
            }
          ]}>
            {date.day}
          </Text>
        </View>
        <Text numberOfLines={1} style={[styles.lunarText, { color: state === 'disabled' ? '#e0e6ea' : '#6b7280' }]}>{lunar}</Text>
      </TouchableOpacity>
    );
  };

  // Countdown helper
  function getCountdownTo(dateStr: string, timeStr?: string) {
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      const [hh = 0, mm = 0] = (timeStr || '00:00').split(':').map(Number);
      const target = new Date(y, m - 1, d, hh, mm, 0);
      const now = new Date();
      const diff = target.getTime() - now.getTime();
      const days = Math.floor(Math.abs(diff) / (24 * 60 * 60 * 1000));
      if (diff > 0) return `Còn ${days} ngày`;
      if (diff < 0) return `Đã qua ${days} ngày`;
      return 'Hôm nay';
    } catch {
      return '';
    }
  }

  // Find next upcoming event overall
  const nextUpcoming = useMemo(() => {
    const now = Date.now();
    const upcoming = events
      .map((e) => {
        const [y, m, d] = e.date.split('-').map(Number);
        const [hh = 0, mm = 0] = (e.time || '00:00').split(':').map(Number);
        const t = new Date(y, m - 1, d, hh, mm, 0).getTime();
        return { ...e, timeValue: t };
      })
      .filter((e) => e.timeValue >= now)
      .sort((a, b) => a.timeValue - b.timeValue);
    return upcoming[0] ?? null;
  }, [events]);

  // Search: find solar date from lunar input by brute-force search within a reasonable window.
  async function findSolarFromLunar(lDay: number, lMonth: number, lYear: number, acceptLeap = false): Promise<string | null> {
    const start = new Date(lYear - 1, 0, 1);
    const end = new Date(lYear + 1, 11, 31);
    for (let dt = new Date(start); dt <= end; dt.setDate(dt.getDate() + 1)) {
      const sd = dt.getDate();
      const sm = dt.getMonth() + 1;
      const sy = dt.getFullYear();
      try {
        const lunar = convertSolar2Lunar(sd, sm, sy, TIMEZONE);
        if (lunar.lunarDay === lDay && lunar.lunarMonth === lMonth && lunar.lunarYear === lYear) {
          return `${sy}-${String(sm).padStart(2, '0')}-${String(sd).padStart(2, '0')}`;
        }
      } catch {
        // ignore conversion errors for some dates
      }
    }
    return null;
  }

  // Handler for search action
  const handleSearch = async () => {
    Keyboard.dismiss();
    setSearchResult(null);
    if (searchMode === 'solar') {
      const re = /^\d{4}-\d{2}-\d{2}$/;
      if (!re.test(searchSolar.trim())) {
        Alert.alert('Ngày không hợp lệ', 'Vui lòng nhập ngày theo định dạng YYYY-MM-DD');
        return;
      }
      const lunar = (() => {
        try {
          const [y, m, d] = searchSolar.split('-').map(Number);
          const l = convertSolar2Lunar(d, m, y, TIMEZONE);
          return `${l.lunarDay}/${l.lunarMonth}${l.lunarLeap ? ' (K)' : ''} — ${l.lunarYear}`;
        } catch {
          return '';
        }
      })();
      const evs = eventsForDate(searchSolar.trim());
      setSearchResult({ solar: searchSolar.trim(), lunar, events: evs });
    } else {
      const d = Number(searchLunarDay);
      const m = Number(searchLunarMonth);
      const y = Number(searchLunarYear);
      if (!d || !m || !y) {
        Alert.alert('Ngày âm không hợp lệ', 'Vui lòng điền đầy đủ ngày/tháng/năm âm (số)');
        return;
      }
      const found = await findSolarFromLunar(d, m, y);
      if (!found) {
        Alert.alert('Không tìm thấy', 'Không tìm thấy ngày dương tương ứng trong khoảng tìm kiếm.');
        return;
      }
      const lunarStr = `${d}/${m} — ${y}`;
      const evs = eventsForDate(found);
      setSearchResult({ solar: found, lunar: lunarStr, events: evs });
      setSelectedDate(found);
      setEditingDate(found);
      setShowDayModal(true);
    }
  };

  // Range calculation: inclusive by default, and list events within range
  const calculateRange = () => {
    Keyboard.dismiss();
    setRangeResult(null);
    setRangeEvents([]);
    const re = /^\d{4}-\d{2}-\d{2}$/;
    if (!re.test(rangeStart.trim()) || !re.test(rangeEnd.trim())) {
      Alert.alert('Ngày không hợp lệ', 'Vui lòng nhập cả hai ngày theo định dạng YYYY-MM-DD');
      return;
    }
    const s = new Date(rangeStart + 'T00:00:00');
    const e = new Date(rangeEnd + 'T00:00:00');
    if (isNaN(s.getTime()) || isNaN(e.getTime())) {
      Alert.alert('Ngày không hợp lệ', 'Không thể phân tích ngày nhập vào.');
      return;
    }
    const diffMs = e.getTime() - s.getTime();
    const daysAbs = Math.floor(Math.abs(diffMs) / (24 * 60 * 60 * 1000));
    const inclusive = true; // bao gồm cả start và end
    const daysInclusive = daysAbs + 1;
    setRangeResult({ days: daysInclusive, inclusive });
    // compute range low/high in canonical order
    const startISO = s <= e ? rangeStart : rangeEnd;
    const endISO = s <= e ? rangeEnd : rangeStart;
    const evs = events.filter((ev) => ev.date >= startISO && ev.date <= endISO);
    setRangeEvents(evs);
  };

  // Helpers to quickly set start/end from selectedDate
  const setRangeStartFromSelected = () => setRangeStart(selectedDate);
  const setRangeEndFromSelected = () => setRangeEnd(selectedDate);

  // Range calendar marking for modal preview and selection
  const rangeMarkedDatesForPicker = useMemo(() => {
    if (!rangeStart && !rangeEnd) return {};
    if (rangeStart && !rangeEnd) {
      return { [rangeStart]: { startingDay: true, endingDay: true, color: '#0EA5A4' } };
    }
    if (!rangeStart && rangeEnd) {
      return { [rangeEnd]: { startingDay: true, endingDay: true, color: '#0EA5A4' } };
    }
    const s = rangeStart <= rangeEnd ? rangeStart : rangeEnd;
    const e = rangeStart <= rangeEnd ? rangeEnd : rangeStart;
    const days = iterateDateRange(s, e);
    const obj: any = {};
    days.forEach((d, idx) => {
      if (idx === 0) obj[d] = { startingDay: true, color: '#0EA5A4', textColor: '#fff' };
      else if (idx === days.length - 1) obj[d] = { endingDay: true, color: '#0EA5A4', textColor: '#fff' };
      else obj[d] = { color: '#CFF6F3', textColor: '#0f172a' };
    });
    return obj;
  }, [rangeStart, rangeEnd]);

  // When user presses Start/End input we open a calendar modal
  const openRangePicker = (target: 'start' | 'end') => {
    Keyboard.dismiss();
    setRangePickerTarget(target);
    setShowRangePicker(true);
  };

  const onRangeDayPress = (day: { dateString: string }) => {
    if (rangePickerTarget === 'start') {
      setRangeStart(day.dateString);
    } else {
      setRangeEnd(day.dateString);
    }
    setShowRangePicker(false);
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#F7FAFC" />
      <SafeAreaView style={[globalStyles.appContainer || globalStyles.container, { backgroundColor: '#F7FAFC' }]}>
        <Header onAccountPress={() => console.log('Account pressed')} onSearchPress={() => setActiveTab('countdown')} />

        {/* Tab segmented control */}
        <View style={styles.tabRow}>
          <TouchableOpacity style={[styles.tabBtn, activeTab === 'calendar' ? styles.tabBtnActive : undefined]} onPress={() => setActiveTab('calendar')}>
            <Text style={[styles.tabText, activeTab === 'calendar' ? styles.tabTextActive : undefined]}>Lịch</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabBtn, activeTab === 'countdown' ? styles.tabBtnActive : undefined]} onPress={() => setActiveTab('countdown')}>
            <Text style={[styles.tabText, activeTab === 'countdown' ? styles.tabTextActive : undefined]}>Đếm ngày</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabBtn, activeTab === 'events' ? styles.tabBtnActive : undefined]} onPress={() => setActiveTab('events')}>
            <Text style={[styles.tabText, activeTab === 'events' ? styles.tabTextActive : undefined]}>Sự kiện</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={globalStyles.content || { flex: 1 }} contentContainerStyle={{ paddingBottom: 140 }}>
          {/* --- Calendar Tab --- */}
          {activeTab === 'calendar' && (
            <>
              <View style={styles.infoCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.infoTitle}>Ngày đã chọn</Text>
                    <Text style={styles.infoDate}>{selectedDate}</Text>
                    <Text style={styles.infoLunar}>
                      {(() => {
                        try {
                          const [y, m, d] = selectedDate.split('-').map(Number);
                          const l = convertSolar2Lunar(d, m, y, TIMEZONE);
                          return `Âm lịch: ${l.lunarDay}/${l.lunarMonth}${l.lunarLeap ? ' (K)' : ''} — ${l.lunarYear}`;
                        } catch {
                          return '';
                        }
                      })()}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    {nextUpcoming ? (
                      <>
                        <Text style={styles.countdownText}>
                          {getCountdownTo(nextUpcoming.date, nextUpcoming.time)}
                        </Text>
                        <Text style={styles.nextEventText} numberOfLines={1} ellipsizeMode="tail">
                          Sắp tới: {nextUpcoming.name}
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.nextEventText}>Không có sự kiện</Text>
                    )}
                  </View>
                </View>
              </View>

              <View style={styles.calendarCard}>
                <Calendar
                  onDayPress={(day) => openDay(day.dateString)}
                  markedDates={markedDates}
                  markingType={'multi-dot'}
                  onMonthChange={onMonthChange}
                  dayComponent={DayComponent}
                  theme={{
                    backgroundColor: '#fff',
                    calendarBackground: '#fff',
                    selectedDayBackgroundColor: '#0EA5A4',
                    todayTextColor: '#0EA5A4',
                    dayTextColor: '#0F172A',
                    textDisabledColor: '#CBD5E1',
                    dotColor: '#0EA5A4',
                    selectedDotColor: '#ffffff',
                    arrowColor: '#0F172A',
                    monthTextColor: '#0F172A',
                    textDayFontWeight: '500',
                    textMonthFontWeight: '600',
                    textDayHeaderFontWeight: '600',
                  }}
                  style={styles.calendar}
                />
              </View>
            </>
          )}

          {/* --- Countdown Tab --- */}
          {activeTab === 'countdown' && (
            <>
              <View style={[globalStyles.sectionHeader || { marginTop: 12 }, { paddingHorizontal: 16 }]}>
                <View style={[globalStyles.sectionIndicator || { width: 4, height: 20 }, { backgroundColor: '#0EA5A4' }]} />
                <Text style={[globalStyles.sectionTitle || { fontSize: 16, fontWeight: '700' }, { color: '#0F172A', marginLeft: 8 }]}>Đếm ngày — Chọn khoảng</Text>
              </View>

              <View style={{ padding: 16 }}>
                <Text style={{ color: '#6b7280' }}>Bấm vào ô Start/End để chọn ngày từ lịch (không cần nhập tay).</Text>

                <View style={{ flexDirection: 'row', marginTop: 12 }}>
                  <TouchableOpacity onPress={() => openRangePicker('start')} style={[styles.input, { flex: 1, marginRight: 8, justifyContent: 'center' }]}>
                    <Text style={{ color: rangeStart ? '#0f172a' : '#9CA3AF' }}>{rangeStart || 'Start (chọn từ lịch)'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => openRangePicker('end')} style={[styles.input, { flex: 1, justifyContent: 'center' }]}>
                    <Text style={{ color: rangeEnd ? '#0f172a' : '#9CA3AF' }}>{rangeEnd || 'End (chọn từ lịch)'}</Text>
                  </TouchableOpacity>
                </View>


                <View style={{ flexDirection: 'row', marginTop: 12 }}>
                  <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#0EA5A4' }]} onPress={calculateRange}>
                    <Text style={[styles.actionBtnText]}>Tính</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#F3F4F6' }]}
                    onPress={() => {
                      setRangeStart('');
                      setRangeEnd('');
                      setRangeResult(null);
                      setRangeEvents([]);
                      Keyboard.dismiss();
                    }}
                  >
                    <Text style={[styles.actionBtnText, { color: '#111827' }]}>Xóa</Text>
                  </TouchableOpacity>
                </View>

                {rangeResult ? (
                  <View style={styles.searchResultCard}>
                    <Text style={{ fontWeight: '700', color: '#0f172a' }}>Kết quả</Text>
                    <Text style={{ color: '#6b7280', marginTop: 6 }}>
                      Số ngày (bao gồm cả hai đầu): {rangeResult.days} ngày
                    </Text>
                    <Text style={{ color: '#6b7280', marginTop: 6 }}>
                      Khoảng: {rangeStart && rangeEnd ? `${rangeStart} → ${rangeEnd}` : ''}
                    </Text>

                    <View style={{ marginTop: 8 }}>
                      <Text style={{ fontWeight: '700', color: '#0f172a', marginBottom: 6 }}>Sự kiện trong khoảng</Text>
                      {rangeEvents.length === 0 ? (
                        <Text style={{ color: '#6b7280' }}>Không có sự kiện trong khoảng này.</Text>
                      ) : (
                        rangeEvents.map((ev) => (
                          <View key={ev.id} style={styles.eventCard}>
                            <View style={[styles.typePill, { backgroundColor: ev.type === 'holiday' ? '#2563EB' : ev.type === 'memorial' ? '#DC2626' : '#7C3AED' }]}>
                              <Text style={styles.typePillText}>{(ev.type || 'other').charAt(0).toUpperCase()}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.eventName}>{ev.name}</Text>
                              <Text style={styles.eventMeta}>{ev.date} — {ev.time ? `Giờ: ${ev.time}` : 'Cả ngày'}</Text>
                            </View>
                          </View>
                        ))
                      )}
                    </View>
                  </View>
                ) : null}
              </View>
            </>
          )}

          {/* --- Events Tab --- */}
          {activeTab === 'events' && (
            <>
              <View style={[globalStyles.sectionHeader || { marginTop: 12 }, { paddingHorizontal: 16 }]}>
                <View style={[globalStyles.sectionIndicator || { width: 4, height: 20 }, { backgroundColor: '#0EA5A4' }]} />
                <Text style={[globalStyles.sectionTitle || { fontSize: 16, fontWeight: '700' }, { color: '#0F172A', marginLeft: 8 }]}>Danh sách sự kiện</Text>
              </View>

              <View style={{ paddingHorizontal: 16 }}>
                {events.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={{ color: '#6b7280' }}>Chưa có sự kiện nào.</Text>
                    <TouchableOpacity style={styles.addEventBtn} onPress={() => { openAddForDate(selectedDate); }}>
                      <Text style={styles.addEventBtnText}>Tạo sự kiện</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  events
                    .sort((a, b) => {
                      const dateA = new Date(a.date + 'T' + (a.time || '00:00')).getTime();
                      const dateB = new Date(b.date + 'T' + (b.time || '00:00')).getTime();
                      return dateA - dateB;
                    })
                    .map((ev) => {
                      const isEditable = ev.source === 'user' || !ev.source;
                      const sourceLabel = 
                        ev.source === 'festival' ? '🎊 Ngày lễ' : 
                        ev.source === 'giapha' ? '👪 Gia phả' : 
                        '📅 Cá nhân';
                      const countdown = getCountdownTo(ev.date, ev.time);
                      
                      return (
                        <View key={ev.id} style={styles.eventCard}>
                          <View style={[styles.typePill, { backgroundColor: ev.type === 'holiday' ? '#2563EB' : ev.type === 'memorial' ? '#DC2626' : '#7C3AED' }]}>
                            <Text style={styles.typePillText}>{(ev.type || 'other').charAt(0).toUpperCase()}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.eventName}>{ev.name}</Text>
                            <Text style={styles.eventMeta}>
                              📅 {ev.date} {ev.time ? `⏰ ${ev.time}` : ''} • {sourceLabel}
                            </Text>
                            {countdown && (
                              <Text style={{ fontSize: 12, color: '#059669', fontWeight: '600', marginTop: 2 }}>
                                {countdown}
                              </Text>
                            )}
                            {ev.description && (
                              <Text style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }} numberOfLines={2}>
                                {stripHtml(ev.description)}
                              </Text>
                            )}
                          </View>
                          {isEditable && (
                            <TouchableOpacity style={styles.removeBtn} onPress={() => removeEvent(ev)}>
                              <Text style={styles.removeBtnText}>Xóa</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })
                )}
              </View>

              <TouchableOpacity style={styles.createButton} onPress={() => { openAddForDate(selectedDate); }}>
                <Text style={styles.createButtonText}>Tạo sự kiện mới</Text>
              </TouchableOpacity>
            </>
          )}

          <View style={{ height: 24 }} />
        </ScrollView>

        {/* Range Picker Modal (calendar) */}
        <Modal visible={showRangePicker} animationType="slide" onRequestClose={() => setShowRangePicker(false)} presentationStyle="pageSheet">
          <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowRangePicker(false)} style={styles.backBtn}>
                <Text style={styles.backIcon}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>{rangePickerTarget === 'start' ? 'Chọn ngày bắt đầu' : 'Chọn ngày kết thúc'}</Text>
              <View style={{ width: 44 }} />
            </View>

            <View style={{ padding: 12 }}>
              <Text style={{ color: '#6b7280', marginBottom: 8 }}>
                Bấm vào một ngày để chọn. Khoảng hiện tại: {rangeStart || '—'} → {rangeEnd || '—'}
              </Text>

              <Calendar
                onDayPress={(d) => onRangeDayPress(d)}
                markedDates={{
                  ...rangeMarkedDatesForPicker,
                  // also show events dots inside the picker for context
                  ...events.reduce((acc: any, ev) => {
                    if (!acc[ev.date]) acc[ev.date] = { dots: [] };
                    if (!acc[ev.date].dots) acc[ev.date].dots = [];
                    acc[ev.date].dots.push({ key: ev.id, color: ev.type === 'holiday' ? '#2563EB' : ev.type === 'memorial' ? '#DC2626' : '#7C3AED' });
                    return acc;
                  }, {}),
                }}
                markingType={'period'}
                theme={{
                  backgroundColor: '#fff',
                  calendarBackground: '#fff',
                  selectedDayBackgroundColor: '#0EA5A4',
                  todayTextColor: '#0EA5A4',
                  dayTextColor: '#0F172A',
                  textDisabledColor: '#CBD5E1',
                  dotColor: '#0EA5A4',
                  selectedDotColor: '#ffffff',
                  arrowColor: '#0F172A',
                  monthTextColor: '#0F172A',
                }}
                style={{ borderRadius: 8 }}
                current={rangePickerTarget === 'start' ? (rangeStart || selectedDate) : (rangeEnd || selectedDate)}
              />

              <View style={{ flexDirection: 'row', marginTop: 12 }}>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#0EA5A4' }]} onPress={() => {
                  // quick accept: if user opened picker and didn't pick, set default to selectedDate
                  if (rangePickerTarget === 'start') setRangeStart(rangeStart || selectedDate);
                  else setRangeEnd(rangeEnd || selectedDate);
                  setShowRangePicker(false);
                }}>
                  <Text style={[styles.actionBtnText]}>Xong</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F3F4F6' }]} onPress={() => setShowRangePicker(false)}>
                  <Text style={[styles.actionBtnText, { color: '#111827' }]}>Hủy</Text>
                </TouchableOpacity>
              </View>
            </View>
          </SafeAreaView>
        </Modal>

        {/* Day Modal */}
        <Modal visible={showDayModal} animationType="slide" onRequestClose={() => setShowDayModal(false)} presentationStyle="pageSheet">
          <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowDayModal(false)} style={styles.backBtn}>
                <Text style={styles.backIcon}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Sự kiện — {editingDate}</Text>
              <View style={{ width: 44 }} />
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {eventsForDate(editingDate).length === 0 ? (
                <View style={{ padding: 12 }}>
                  <Text style={{ color: '#6b7280' }}>Không có sự kiện cho ngày này.</Text>
                </View>
              ) : (
                eventsForDate(editingDate).map((ev) => {
                  const isEditable = ev.source === 'user' || !ev.source;
                  const sourceLabel = 
                    ev.source === 'festival' ? '🎊 Ngày lễ' : 
                    ev.source === 'giapha' ? '👪 Gia phả' : 
                    '📅 Sự kiện';
                  
                  return (
                    <View key={ev.id} style={styles.eventCardModal}>
                      <View style={[styles.modalDot, { backgroundColor: ev.type === 'holiday' ? '#2563EB' : ev.type === 'memorial' ? '#DC2626' : '#7C3AED' }]} />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                          <Text style={styles.eventName}>{ev.name}</Text>
                        </View>
                        <Text style={styles.eventMeta}>{ev.time ? `⏰ ${ev.time}` : '📆 Cả ngày'} • {sourceLabel}</Text>
                        {ev.description ? (
                          <Text style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
                            {stripHtml(ev.description)}
                          </Text>
                        ) : null}
                      </View>
                      {isEditable && (
                        <TouchableOpacity style={styles.smallBtnSecondary} onPress={() => removeEvent(ev)}>
                          <Text style={styles.smallBtnTextSecondary}>Xóa</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}

              <TouchableOpacity style={[styles.addEventBtnModal]} onPress={() => { setShowDayModal(false); openAddForDate(editingDate); }}>
                <Text style={styles.addEventBtnText}>Thêm sự kiện cho {editingDate}</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </Modal>

        {/* Add Modal */}
        <Modal visible={showAddModal} animationType="slide" onRequestClose={() => setShowAddModal(false)} presentationStyle="pageSheet">
          <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowAddModal(false)} style={styles.backBtn}>
                <Text style={styles.backIcon}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Tạo sự kiện — {newEventDate}</Text>
              <View style={{ width: 44 }} />
            </View>

            <View style={{ padding: 16 }}>
              <Text style={{ marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Tên sự kiện</Text>
              <TextInput placeholder="Ví dụ: Cúng giỗ" value={newEventName} onChangeText={setNewEventName} style={styles.input} placeholderTextColor="#9CA3AF" />

              <Text style={{ marginTop: 12, marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Ngày (DD/MM/YYYY)</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity onPress={() => setShowDatePickerForAdd(true)} style={[styles.input, { flex: 1, justifyContent: 'center' }]}>
                  <Text style={{ color: '#0f172a' }}>{newEventDate}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowDatePickerForAdd(true)} style={[styles.actionBtn, { backgroundColor: '#F3F4F6', paddingHorizontal: 12 }]}>
                  <Text style={[styles.actionBtnText, { color: '#111827' }]}>Chọn</Text>
                </TouchableOpacity>
              </View>

              <Text style={{ marginTop: 12, marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Thời gian (HH:MM) — để trống = cả ngày</Text>
              <TextInput placeholder="09:00" value={newEventTime} onChangeText={setNewEventTime} style={styles.input} placeholderTextColor="#9CA3AF" />

              <Text style={{ marginTop: 12, marginBottom: 6, fontWeight: '600', color: '#0F172A' }}>Loại sự kiện</Text>
              <View style={{ flexDirection: 'row', marginBottom: 6 }}>
                {(['holiday', 'memorial', 'ceremony', 'other'] as EventItem['type'][]).map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setNewEventType(t)}
                    style={[
                      styles.toggleBtn,
                      newEventType === t ? styles.toggleBtnActive : undefined,
                      { marginRight: 8, paddingHorizontal: 12, paddingVertical: 10 },
                    ]}
                  >
                    <Text style={[styles.toggleText, newEventType === t ? styles.toggleTextActive : undefined]}>
                      {t === 'holiday' ? 'Lễ' : t === 'memorial' ? 'Giỗ' : t === 'ceremony' ? 'Nghi thức' : 'Khác'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ flexDirection: 'row', marginTop: 18, justifyContent: 'space-between' }}>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#0EA5A4' }]} onPress={addEvent}>
                  <Text style={[styles.actionBtnText]}>Lưu</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F3F4F6' }]} onPress={() => { setShowAddModal(false); }}>
                  <Text style={[styles.actionBtnText, { color: '#111827' }]}>Hủy</Text>
                </TouchableOpacity>
              </View>
            </View>
          </SafeAreaView>
        </Modal>

        {/* Date picker modal used in Add Modal */}
        <Modal visible={showDatePickerForAdd} animationType="slide" onRequestClose={() => setShowDatePickerForAdd(false)} presentationStyle="pageSheet">
          <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowDatePickerForAdd(false)} style={styles.backBtn}>
                <Text style={styles.backIcon}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Chọn ngày cho sự kiện</Text>
              <View style={{ width: 44 }} />
            </View>

            <View style={{ padding: 12 }}>
              <Calendar
                onDayPress={(d) => {
                  setNewEventDate(d.dateString);
                  setShowDatePickerForAdd(false);
                }}
                markedDates={{
                  [newEventDate]: { selected: true, selectedColor: '#0EA5A4' },
                  ...events.reduce((acc: any, ev) => {
                    if (!acc[ev.date]) acc[ev.date] = { dots: [] };
                    if (!acc[ev.date].dots) acc[ev.date].dots = [];
                    acc[ev.date].dots.push({ key: ev.id, color: ev.type === 'holiday' ? '#2563EB' : ev.type === 'memorial' ? '#DC2626' : '#7C3AED' });
                    return acc;
                  }, {}),
                }}
                current={newEventDate}
                theme={{
                  backgroundColor: '#fff',
                  calendarBackground: '#fff',
                  selectedDayBackgroundColor: '#0EA5A4',
                  todayTextColor: '#0EA5A4',
                }}
              />

              <View style={{ flexDirection: 'row', marginTop: 12 }}>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#0EA5A4' }]} onPress={() => {
                  // accept current newEventDate (if empty, set to selectedDate)
                  if (!newEventDate) setNewEventDate(selectedDate);
                  setShowDatePickerForAdd(false);
                }}>
                  <Text style={[styles.actionBtnText]}>Xong</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F3F4F6' }]} onPress={() => setShowDatePickerForAdd(false)}>
                  <Text style={[styles.actionBtnText, { color: '#111827' }]}>Hủy</Text>
                </TouchableOpacity>
              </View>
            </View>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  tabRow: {
    marginHorizontal: 16,
    marginTop: 12,
    flexDirection: 'row',
    borderRadius: 12,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E6EEF7',
    overflow: 'hidden',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  tabBtnActive: {
    backgroundColor: '#7F1313',
  },
  tabText: {
    fontWeight: '700',
    color: '#374151',
  },
  tabTextActive: {
    color: '#fff',
  },

  calendarCard: {
    margin: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#E6EEF7',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 2,
  },
  calendar: { borderRadius: 12 },

  infoCard: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6EEF7',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 1,
  },
  infoTitle: { fontSize: 12, color: '#6b7280' },
  infoDate: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginTop: 6 },
  infoLunar: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  countdownText: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  nextEventText: { fontSize: 12, color: '#6b7280', maxWidth: 180, marginTop: 4 },

  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6EEF7',
  },
  addEventBtn: {
    marginTop: 10,
    backgroundColor: '#0EA5A4',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addEventBtnText: { color: '#fff', fontWeight: '700' },

  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    marginTop: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E6EEF7',
  },
  typePill: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  typePillText: { color: '#fff', fontWeight: '700' },
  eventName: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  eventMeta: { fontSize: 13, color: '#6b7280', marginTop: 4 },

  smallBtnSecondary: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallBtnTextSecondary: { color: '#fff', fontWeight: '700' },

  modalHeader: {
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: '#E6EEF7',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    justifyContent: 'space-between',
  },
  backBtn: { width: 40, justifyContent: 'center', alignItems: 'center' },
  backIcon: { fontSize: 22, color: '#0f172a' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },

  eventCardModal: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    marginBottom: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E6EEF7',
  },
  addEventBtnModal: {
    marginTop: 8,
    backgroundColor: '#0EA5A4',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },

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

  removeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  removeBtnText: {
    color: '#ef4444',
    fontWeight: '700',
  },

  modalDot: { width: 12, height: 12, borderRadius: 6, marginRight: 12, marginTop: 6 },

  createButton: {
    margin: 16,
    backgroundColor: '#7F1313',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  createButtonText: { color: '#fff', fontWeight: '700' },

  // day component
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayCircleSelected: {
    backgroundColor: '#0EA5A4',
  },
  dayNumber: { fontSize: 16, fontWeight: '600' },
  lunarText: { fontSize: 10, marginTop: 2, color: '#6b7280' },

  typePillSmall: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  typePillSmallText: { color: '#fff', fontWeight: '700' },

  smallText: { fontSize: 12, color: '#6b7280' },

  toggleRow: { flexDirection: 'row', justifyContent: 'space-between' },
  toggleBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', marginRight: 8, backgroundColor: '#fff' },
  toggleBtnActive: { backgroundColor: '#0EA5A4', borderColor: '#0EA5A4' },
  toggleText: { color: '#374151', fontWeight: '700' },
  toggleTextActive: { color: '#fff' },

  searchResultCard: {
    marginTop: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E6EEF7',
  },

  smallAction: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  actionBtnText: {
    color: '#7F1313',
  },
  smallActionText: {
    color: '#374151',
    fontWeight: '600',
  },
});

export default LichScreen;