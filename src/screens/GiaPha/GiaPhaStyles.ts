import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // Header
  headerContainer: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 40,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIconText: {
    fontSize: 24,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
  },
  addButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#dc2626',
    fontWeight: 'bold',
  },

  // Tabs
  tabContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: '#fff',
  },
  tabText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#dc2626',
  },

  // Premium Card (kept original) and floating variant
  premiumCard: {
    backgroundColor: '#f59e0b',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    position: 'relative',
  },
  premiumClose: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  premiumCloseText: {
    fontSize: 18,
    color: '#fff',
    fontWeight: 'bold',
  },
  premiumIcon: {
    fontSize: 32,
  },
  premiumContent: {
    flex: 1,
  },
  premiumTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  premiumSubtitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    marginTop: 2,
  },
  premiumButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  premiumButtonText: {
    color: '#f59e0b',
    fontWeight: 'bold',
  },

  // Floating small premium (nổi góc trên phải)
  floatingPremium: {
    position: 'absolute',
    top: 18,
    right: 18,
    zIndex: 120,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: '#f59e0b',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 8,
  },
  floatingPremiumText: {
    color: '#1f2937',
    fontWeight: '700',
  },
  floatingPremiumUpgrade: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  floatingPremiumUpgradeText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },

  // Zoom Controls (moved to bottom-right small bar)
  zoomControls: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    zIndex: 100,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  zoomIcon: {
    fontSize: 18,
  },
  zoomButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
  },
  zoomButtonDisabled: {
    opacity: 0.35,
  },
  zoomButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#dc2626',
  },

  scrollContent: {
    padding: 20,
  },

  // Node styles (used by TreeCanvas too)
  node: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    width: 100,
    height: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    borderWidth: 3,
    borderColor: '#fff',
  },
  male: { backgroundColor: '#3B82F6' },
  female: { backgroundColor: '#EC4899' },
  emoji: { fontSize: 32, marginBottom: 4 },
  name: { color: '#fff', fontWeight: '700', fontSize: 13, textAlign: 'center', paddingHorizontal: 4 },
  year: { color: '#fff', fontSize: 11, opacity: 0.9, marginTop: 2 },

  // Center big add button when no members
  centerEmptyContainer: {
    position: 'absolute',
    left: 0, right: 0, top: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 50,
  },
  centerAddButton: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#dc2626',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 12,
  },
  centerAddIcon: {
    fontSize: 44,
    color: '#fff',
    fontWeight: '700',
  },
  centerAddText: {
    color: '#fff',
    marginTop: 8,
    fontWeight: '700',
  },

  treeContainer: {
    paddingHorizontal: 20,
    paddingVertical: 40,
  },

  // detail modal styles (used in MemberModals) - unchanged below
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  modalClose: {
    fontSize: 24,
    color: '#6b7280',
    fontWeight: 'bold',
  },
  modalContent: {
    padding: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    marginBottom: 12,
    backgroundColor: '#fff',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
  },
  inputHalf: {
    flex: 1,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: '#dc2626',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
    marginTop: 4,
  },
  generationPicker: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  generationOption: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  generationOptionActive: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  generationOptionText: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '600',
  },
  generationOptionTextActive: {
    color: '#fff',
  },
  genderPicker: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  genderOption: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  genderOptionActive: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  genderOptionText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '600',
  },
  genderOptionTextActive: {
    color: '#fff',
  },
  avatarPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  avatarOption: {
    width: 50,
    height: 50,
    borderWidth: 2,
    borderColor: '#d1d5db',
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  avatarOptionActive: {
    borderColor: '#dc2626',
    backgroundColor: '#fee2e2',
  },
  avatarOptionText: {
    fontSize: 24,
  },
  spousePicker: {
    marginBottom: 12,
  },
  spouseOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#fff',
  },
  spouseOptionActive: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  spouseOptionText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  spouseOptionTextActive: {
    color: '#fff',
  },
  noSpouseText: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 8,
  },

  // detail modal styles (used in MemberModals) - rest unchanged
  detailHeader: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20,
  },
  detailAvatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailAvatarText: {
    fontSize: 48,
  },
  detailHeaderInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  detailNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  detailPremium: {
    fontSize: 20,
  },
  detailRole: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 4,
  },
  detailYears: {
    fontSize: 13,
    color: '#9ca3af',
    marginTop: 2,
  },
  detailGender: {
    fontSize: 14,
    color: '#dc2626',
    marginTop: 2,
  },
  detailSpouse: {
    fontSize: 14,
    color: '#3b82f6',
    marginTop: 2,
    fontStyle: 'italic',
  },
  detailSection: {
    marginBottom: 20,
  },
  detailSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailSectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  detailSectionText: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 22,
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
  },
  addSmallButton: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  addSmallButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  emptyBox: {
    backgroundColor: '#f9fafb',
    padding: 24,
    borderRadius: 8,
    alignItems: 'center',
  },
  emptyBoxIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyBoxText: {
    fontSize: 13,
    color: '#6b7280',
  },
  itemCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemCardMain: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  itemCardIcon: {
    width: 40,
    height: 40,
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemCardIconText: {
    fontSize: 20,
  },
  itemCardInfo: {
    flex: 1,
  },
  itemCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  itemCardContent: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  itemCardDate: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 2,
  },
  tributeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  deleteSmallButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteSmallButtonText: {
    fontSize: 16,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  quickActionButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  quickActionButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },

  // Checkbox
  checkboxLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginTop: 8,
    marginBottom: 8,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    marginBottom: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: '#dc2626',
    borderRadius: 4,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    width: 12,
    height: 12,
    backgroundColor: '#dc2626',
    borderRadius: 2,
  },
  checkboxText: {
    fontSize: 14,
    color: '#1f2937',
  },
});