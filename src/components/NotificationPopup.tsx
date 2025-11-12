import React from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native';

const RED = '#E0163D';

const NotificationPopup: React.FC<{
  visible: boolean;
  title?: string;
  message?: string;
  onClose: () => void;
  onView?: () => void;
}> = ({ visible, title, message, onClose, onView }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.btnGray} onPress={onClose}>
              <Text style={styles.btnGrayText}>Đóng</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.btnPrimary}
              onPress={() => {
                onView?.();
              }}
            >
              <Text style={styles.btnPrimaryText}>Xem</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.36)', justifyContent: 'center', alignItems: 'center' },
  card: { width: '86%', backgroundColor: '#fff', borderRadius: 12, padding: 16 },
  title: { fontSize: 16, fontWeight: '700', color: '#111' },
  message: { marginTop: 8, color: '#444' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 14 },
  btnGray: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#f3f4f6', marginRight: 8 },
  btnGrayText: { color: '#374151', fontWeight: '700' },
  btnPrimary: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: RED },
  btnPrimaryText: { color: '#fff', fontWeight: '700' },
});

export default NotificationPopup;