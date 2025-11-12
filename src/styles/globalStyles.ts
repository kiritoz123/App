import { StyleSheet, Dimensions, ViewStyle, TextStyle } from 'react-native';

const { width } = Dimensions.get('window');

const PRIMARY = '#E0163D'; // vàng-cam chủ đạo
const SECONDARY = '#E0163D'; // đỏ chủ đạo
const ACCENT = PRIMARY;
const DANGER = SECONDARY;

export interface GlobalStyles {
  appContainer: ViewStyle;
  screenContainer: ViewStyle;
  container: ViewStyle;
  // Header Styles
  header: ViewStyle;
  headerTop: ViewStyle;
  headerLeft: ViewStyle;
  headerRight: ViewStyle;
  iconContainer: ViewStyle;
  iconText: TextStyle;
  headerTitle: TextStyle;
  headerSubtitle: TextStyle;
  headerButton: ViewStyle;
  banner: ViewStyle;
  bannerTitle: TextStyle;
  bannerSubtitle: TextStyle;
  bannerButton: ViewStyle;
  bannerButtonText: TextStyle;
  // Content Styles
  content: ViewStyle;
  sectionHeader: ViewStyle;
  sectionIndicator: ViewStyle;
  sectionTitle: TextStyle;
  // Holiday Grid
  holidayGrid: ViewStyle;
  holidayCard: ViewStyle;
  holidayImage: ViewStyle;
  holidayEmoji: TextStyle;
  holidayInfo: ViewStyle;
  holidayName: TextStyle;
  holidayDate: TextStyle;
  holidayButton: ViewStyle;
  holidayButtonText: TextStyle;
  // Video Card
  videoCard: ViewStyle;
  videoThumbnail: ViewStyle;
  playButton: ViewStyle;
  playIcon: TextStyle;
  videoInfo: ViewStyle;
  videoTitle: TextStyle;
  videoDesc: TextStyle;
  videoActions: ViewStyle;
  videoMainButton: ViewStyle;
  videoMainButtonText: TextStyle;
  videoSecondaryButton: ViewStyle;
  // Quick Actions
  quickActions: ViewStyle;
  quickActionButton: ViewStyle;
  quickActionIcon: TextStyle;
  quickActionTitle: TextStyle;
  quickActionSubtitle: TextStyle;
  // Family Tree
  familyTreeCard: ViewStyle;
  familyTreeHeader: ViewStyle;
  familyTreeEmoji: TextStyle;
  familyTreeTitle: TextStyle;
  generation: ViewStyle;
  generationRow: ViewStyle;
  memberContainer: ViewStyle;
  memberAvatar: ViewStyle;
  memberAvatarText: TextStyle;
  memberName: TextStyle;
  memberGen: TextStyle;
  memberAvatarSmall: ViewStyle;
  memberLetterText: TextStyle;
  memberNameSmall: TextStyle;
  connector: ViewStyle;
  // Premium Card
  premiumCard: ViewStyle;
  premiumIcon: TextStyle;
  premiumContent: ViewStyle;
  premiumTitle: TextStyle;
  premiumSubtitle: TextStyle;
  premiumButton: ViewStyle;
  premiumButtonText: TextStyle;
  // Member Card
  memberCard: ViewStyle;
  memberCardAvatar: ViewStyle;
  memberCardAvatarText: TextStyle;
  memberCardInfo: ViewStyle;
  memberCardName: TextStyle;
  memberCardRole: TextStyle;
  memberCardYears: TextStyle;
  chevron: TextStyle;
  // Profile Card
  profileCard: ViewStyle;
  profileAvatar: ViewStyle;
  profileAvatarText: TextStyle;
  profileName: TextStyle;
  profileEmail: TextStyle;
  profileBadge: ViewStyle;
  profileBadgeText: TextStyle;
  profileStats: ViewStyle;
  profileStat: ViewStyle;
  profileStatBorder: ViewStyle;
  profileStatNumber: TextStyle;
  profileStatLabel: TextStyle;
  // Menu Card
  menuCard: ViewStyle;
  menuItem: ViewStyle;
  menuIcon: ViewStyle;
  menuIconText: TextStyle;
  menuLabel: TextStyle;
  // Logout Button
  logoutButton: ViewStyle;
  logoutIcon: TextStyle;
  logoutText: TextStyle;
  // Calendar Styles
  calendarCard: ViewStyle;
  calendarHeader: ViewStyle;
  calendarButton: ViewStyle;
  calendarButtonText: TextStyle;
  calendarTitle: TextStyle;
  calendarDays: ViewStyle;
  calendarDayLabel: TextStyle;
  calendarDates: ViewStyle;
  calendarDate: ViewStyle;
  calendarDateEvent: ViewStyle;
  calendarDateSelected: ViewStyle;
  calendarDateToday: ViewStyle;
  calendarDateText: TextStyle;
  calendarDateEventText: TextStyle;
  calendarDateSelectedText: TextStyle;
  calendarDateTodayText: TextStyle;
  calendarDateDot: ViewStyle;
  lunarDate: ViewStyle;
  lunarDateText: TextStyle;
  // Event Card
  eventCard: ViewStyle;
  eventDate: ViewStyle;
  eventMonth: TextStyle;
  eventDay: TextStyle;
  eventInfo: ViewStyle;
  eventHeader: ViewStyle;
  eventIcon: TextStyle;
  eventDetails: ViewStyle;
  eventName: TextStyle;
  eventTimeContainer: ViewStyle;
  eventTimeIcon: TextStyle;
  eventTime: TextStyle;
  eventActions: ViewStyle;
  eventActionButton: ViewStyle;
  eventActionText: TextStyle;
  eventActionButtonSecondary: ViewStyle;
  eventActionTextSecondary: TextStyle;
  // Blog Card
  blogCard: ViewStyle;
  blogImage: ViewStyle;
  blogEmoji: TextStyle;
  blogCategory: ViewStyle;
  blogCategoryText: TextStyle;
  blogInfo: ViewStyle;
  blogTitle: TextStyle;
  blogExcerpt: TextStyle;
  blogFooter: ViewStyle;
  blogDate: ViewStyle;
  blogDateIcon: TextStyle;
  blogDateText: TextStyle;
  blogReadMore: ViewStyle;
  blogReadMoreText: TextStyle;
  // Categories
  categories: ViewStyle;
  categoryButton: ViewStyle;
  categoryButtonActive: ViewStyle;
  categoryText: TextStyle;
  categoryTextActive: TextStyle;
  // Add Button
  addButton: ViewStyle;
  addButtonIcon: TextStyle;
  addButtonText: TextStyle;
  // Tab Bar
  tabBar: ViewStyle;
  tab: ViewStyle;
  tabIcon: TextStyle;
  tabLabel: TextStyle;
  centerTab: ViewStyle;
  centerTabButton: ViewStyle;
  centerTabIcon: TextStyle;
}

export const globalStyles: GlobalStyles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  screenContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },

  // Header Styles (tông màu trung tính, highlight bằng PRIMARY)
  header: {
    paddingTop: 10,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  iconContainer: {
    backgroundColor: 'rgba(0,0,0,0.04)',
    padding: 8,
    borderRadius: 12,
  },
  iconText: {
    fontSize: 20,
    color: '#111827',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#6b7280',
  },
  headerButton: {
    backgroundColor: 'rgba(0,0,0,0.04)',
    padding: 8,
    borderRadius: 12,
  },
  banner: {
    backgroundColor: ACCENT,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 0,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  bannerSubtitle: {
    fontSize: 11,
    color: '#fff',
    opacity: 0.95,
    marginTop: 4,
  },
  bannerButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  bannerButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: DANGER,
  },

  // Content Styles
  content: {
    flex: 1,
    padding: 16,
    backgroundColor: '#F8F7F6',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    marginTop: 8,
  },
  sectionIndicator: {
    width: 4,
    height: 24,
    backgroundColor: DANGER,
    borderRadius: 2,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },

  // Holiday Grid
  holidayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  holidayCard: {
    width: (width - 44) / 2,
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  holidayImage: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    height: 96,
  },
  holidayEmoji: {
    fontSize: 28,
    color: '#fff',
  },
  holidayInfo: {
    padding: 12,
  },
  holidayName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  holidayDate: {
    fontSize: 11,
    color: '#6b7280',
  },
  holidayButton: {
    backgroundColor: 'rgba(0,0,0,0.03)',
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
  },
  holidayButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
  },

  // Video Card
  videoCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 24,
  },
  videoThumbnail: {
    height: 180,
    backgroundColor: '#fff8e6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 64,
    height: 64,
    backgroundColor: PRIMARY,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playIcon: {
    fontSize: 20,
    color: '#fff',
  },
  videoInfo: {
    padding: 16,
  },
  videoTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  videoDesc: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 12,
    lineHeight: 18,
  },
  videoActions: {
    flexDirection: 'row',
    gap: 8,
  },
  videoMainButton: {
    flex: 1,
    backgroundColor: DANGER,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  videoMainButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  videoSecondaryButton: {
    backgroundColor: 'rgba(0,0,0,0.04)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    justifyContent: 'center',
  },

  // Quick Actions
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  quickActionButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
  },
  quickActionIcon: {
    fontSize: 20,
    marginBottom: 8,
  },
  quickActionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  quickActionSubtitle: {
    fontSize: 11,
    color: '#6b7280',
  },

  // Family Tree (keeps earlier layout, but avatar style unified)
  familyTreeCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  familyTreeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  familyTreeEmoji: {
    fontSize: 20,
  },
  familyTreeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  generation: {
    alignItems: 'center',
    marginBottom: 12,
  },
  generationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 12,
  },
  memberContainer: {
    alignItems: 'center',
  },
  memberAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PRIMARY,
  },
  memberAvatarText: {
    fontSize: 20,
    color: '#fff',
    fontWeight: '700',
  },
  memberName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
  },
  memberGen: {
    fontSize: 10,
    color: '#6b7280',
  },
  memberAvatarSmall: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PRIMARY,
  },
  memberLetterText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  memberNameSmall: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
    marginTop: 4,
  },
  connector: {
    width: 2,
    height: 32,
    backgroundColor: ACCENT,
    marginVertical: 8,
  },

  // Premium Card
  premiumCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff8ef',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PRIMARY,
    marginTop: 12,
  },
  premiumIcon: {
    fontSize: 20,
    color: PRIMARY,
  },
  premiumContent: {
    flex: 1,
  },
  premiumTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  premiumSubtitle: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  premiumButton: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  premiumButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },

  // Member Card
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  memberCardAvatar: {
    width: 48,
    height: 48,
    backgroundColor: PRIMARY,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberCardAvatarText: {
    fontSize: 18,
    color: '#fff',
  },
  memberCardInfo: {
    flex: 1,
  },
  memberCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  memberCardRole: {
    fontSize: 13,
    color: DANGER,
    marginTop: 2,
  },
  memberCardYears: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
  },
  chevron: {
    fontSize: 20,
    color: '#9ca3af',
  },

  // Profile Card
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
  },
  profileAvatar: {
    width: 104,
    height: 104,
    backgroundColor: PRIMARY,
    borderRadius: 52,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: -64,
    marginBottom: 12,
  },
  profileAvatarText: {
    fontSize: 40,
    color: '#fff',
    fontWeight: '800',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    marginTop: 8,
  },
  profileEmail: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 4,
  },
  profileBadge: {
    backgroundColor: '#fff8e6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'center',
    marginTop: 12,
  },
  profileBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: PRIMARY,
  },
  profileStats: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  profileStat: {
    flex: 1,
    alignItems: 'center',
  },
  profileStatBorder: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#f3f4f6',
  },
  profileStatNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: PRIMARY,
  },
  profileStatLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
  },

  // Menu Card
  menuCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f9fafb',
  },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuIconText: {
    fontSize: 18,
    color: '#fff',
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },

  // Logout Button
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff8f8',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 12,
  },
  logoutIcon: {
    fontSize: 18,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: DANGER,
  },

  // Calendar Styles (keep largely same but use PRIMARY/SECONDARY accents)
  calendarCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  calendarButton: {
    padding: 8,
    borderRadius: 8,
  },
  calendarButtonText: {
    fontSize: 20,
    color: '#6b7280',
  },
  calendarTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  calendarDays: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  calendarDayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
  },
  calendarDates: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  calendarDate: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    marginVertical: 2,
  },
  calendarDateEvent: {
    backgroundColor: '#fff8f8',
  },
  calendarDateSelected: {
    backgroundColor: PRIMARY,
    transform: [{ scale: 1.02 }],
  },
  calendarDateToday: {
    backgroundColor: PRIMARY,
  },
  calendarDateText: {
    fontSize: 13,
    color: '#374151',
  },
  calendarDateEventText: {
    color: DANGER,
    fontWeight: '700',
  },
  calendarDateSelectedText: {
    color: '#fff',
    fontWeight: '700',
  },
  calendarDateTodayText: {
    color: '#fff',
    fontWeight: '700',
  },
  calendarDateDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: DANGER,
    position: 'absolute',
    bottom: 4,
  },
  lunarDate: {
    backgroundColor: '#fff8ef',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#fff0d9',
  },
  lunarDateText: {
    fontSize: 11,
    color: PRIMARY,
    fontWeight: '700',
    textAlign: 'center',
  },

  // Event Card
  eventCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  eventDate: {
    width: 56,
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventMonth: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
  },
  eventDay: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  eventInfo: {
    flex: 1,
  },
  eventHeader: {
    flexDirection: 'row',
    gap: 8,
  },
  eventIcon: {
    fontSize: 16,
  },
  eventDetails: {
    flex: 1,
  },
  eventName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  eventTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  eventTimeIcon: {
    fontSize: 12,
  },
  eventTime: {
    fontSize: 13,
    color: '#6b7280',
  },
  eventActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  eventActionButton: {
    backgroundColor: '#fff8ef',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  eventActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: PRIMARY,
  },
  eventActionButtonSecondary: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  eventActionTextSecondary: {
    fontSize: 11,
    fontWeight: '700',
    color: '#374151',
  },

  // Blog Card
  blogCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  blogImage: {
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    backgroundColor: '#fff7ef',
  },
  blogEmoji: {
    fontSize: 38,
  },
  blogCategory: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  blogCategoryText: {
    fontSize: 11,
    fontWeight: '700',
    color: PRIMARY,
  },
  blogInfo: {
    padding: 12,
  },
  blogTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  blogExcerpt: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 12,
    lineHeight: 20,
  },
  blogFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  blogDate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  blogDateIcon: {
    fontSize: 12,
  },
  blogDateText: {
    fontSize: 11,
    color: '#6b7280',
  },
  blogReadMore: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blogReadMoreText: {
    fontSize: 13,
    fontWeight: '700',
    color: PRIMARY,
  },

  // Categories
  categories: {
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  categoryButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    marginRight: 8,
  },
  categoryButtonActive: {
    backgroundColor: PRIMARY,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  categoryTextActive: {
    color: '#fff',
  },

  // Add Button
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 12,
    backgroundColor: PRIMARY,
  },
  addButtonIcon: {
    fontSize: 16,
    color: '#fff',
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },

  // Tab Bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 12,
  },
  tabIcon: {
    fontSize: 20,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  centerTab: {
    flex: 1,
    alignItems: 'center',
    marginTop: -28,
  },
  centerTabButton: {
    width: 56,
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PRIMARY,
  },
  centerTabIcon: {
    fontSize: 20,
    color: '#fff',
  },
});