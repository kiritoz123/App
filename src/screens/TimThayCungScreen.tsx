import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, SafeAreaView, StatusBar, ActivityIndicator, Image, Linking, Alert } from 'react-native';
import API from '../api';

const TimThayCungScreen = ({ onBack }) => {
  const [masters, setMasters] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await API.getMasters();
        if (mounted && Array.isArray(data) && data.length) setMasters(data);
        else if (mounted) {
          setMasters([
            { id: 1, name: 'Thầy Minh', exp: '20 năm', specialty: 'Lễ Tết, Cúng giỗ' },
            { id: 2, name: 'Thầy Tuấn', exp: '15 năm', specialty: 'Khai trương, Nhập trạch' },
            { id: 3, name: 'Thầy Hải', exp: '25 năm', specialty: 'Cúng giỗ, Lễ cầu an' },
          ]);
        }
      } catch (err) {
        console.warn('Failed to load masters, fallback local', err);
        setMasters([
          { id: 1, name: 'Thầy Minh', exp: '20 năm', specialty: 'Lễ Tết, Cúng giỗ' },
          { id: 2, name: 'Thầy Tuấn', exp: '15 năm', specialty: 'Khai trương, Nhập trạch' },
          { id: 3, name: 'Thầy Hải', exp: '25 năm', specialty: 'Cúng giỗ, Lễ cầu an' },
        ]);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  const handleCallMaster = (phone: string) => {
    if (!phone) {
      Alert.alert('Lỗi', 'Không có số điện thoại');
      return;
    }
    
    // Open phone dialer with number pre-filled
    const phoneUrl = `tel:${phone}`;
    Linking.canOpenURL(phoneUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(phoneUrl);
        } else {
          // Fallback: show phone number in alert if dialer not supported (e.g., simulator)
          Alert.alert(
            'Số điện thoại',
            `${phone}\n\nBạn có thể sao chép số này để gọi điện.`,
            [{ text: 'OK' }]
          );
        }
      })
      .catch((err) => {
        console.error('Error opening phone dialer:', err);
        Alert.alert(
          'Số điện thoại',
          `${phone}\n\nKhông thể mở ứng dụng gọi điện. Vui lòng gọi thủ công.`,
          [{ text: 'OK' }]
        );
      });
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.customHeader}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}><Text style={styles.backIcon}>←</Text></TouchableOpacity>
          <Text style={styles.headerTitle}>Tìm thầy cúng</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.container}>
          <View style={styles.header}><Text style={styles.subtitle}>Chuyên môn cao, uy tín</Text></View>

          <View style={styles.section}>
            {loading ? (
              <ActivityIndicator size="large" color="#3b82f6" />
            ) : (
              masters.map((master) => (
                <TouchableOpacity key={master.id} style={styles.masterCard}>
                  {/* Avatar with photo */}
                  <View style={styles.masterAvatar}>
                    {master.photo ? (
                      <Image 
                        source={{ uri: master.photo }} 
                        style={styles.avatarImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={styles.avatarText}>👨‍🦳</Text>
                    )}
                  </View>

                  {/* Master Info */}
                  <View style={styles.masterInfo}>
                    <Text style={styles.masterName}>{master.name}</Text>
                    {master.phone && (
                      <Text style={styles.masterPhone}>📞 {master.phone}</Text>
                    )}
                    <Text style={styles.masterExp}>Kinh nghiệm: {master.experience || master.exp}</Text>
                    <Text style={styles.masterSpecialty}>✨ {master.specialty}</Text>
                  </View>

                  {/* Contact Button */}
                  <TouchableOpacity 
                    style={styles.contactButton}
                    onPress={() => handleCallMaster(master.phone)}
                  >
                    <Text style={styles.contactText}>Liên hệ</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
  customHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  backIcon: { fontSize: 24, color: '#111827' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827' },
  placeholder: { width: 40 },
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { padding: 20, backgroundColor: '#ffffff', alignItems: 'center' },
  subtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center' },
  section: { padding: 20, backgroundColor: '#ffffff', marginTop: 8 },
  masterCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#f9fafb', borderRadius: 12, marginBottom: 12 },
  masterAvatar: { width: 60, height: 60, backgroundColor: '#e0e7ff', borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginRight: 12, overflow: 'hidden' },
  avatarImage: { width: 60, height: 60, borderRadius: 30 },
  avatarText: { fontSize: 32 },
  masterInfo: { flex: 1 },
  masterName: { fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 4 },
  masterPhone: { fontSize: 13, color: '#3b82f6', marginBottom: 2, fontWeight: '500' },
  masterExp: { fontSize: 13, color: '#6b7280', marginBottom: 2 },
  masterSpecialty: { fontSize: 13, color: '#6b7280' },
  contactButton: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#7F1313', borderRadius: 8 },
  contactText: { color: '#ffffff', fontSize: 13, fontWeight: '600' },
});

export default TimThayCungScreen;