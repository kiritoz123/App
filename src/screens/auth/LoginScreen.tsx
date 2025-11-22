import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Dimensions,
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import API from '../../api'; // đảm bảo đường dẫn đúng tới api wrapper của bạn

const { width } = Dimensions.get('window');

interface LoginProps {
  onLoginSuccess: () => void;
  onGoToRegister: () => void;
  onBack: () => void;
  onSkip: () => void;
}

export const LoginScreen: React.FC<LoginProps> = ({
  onLoginSuccess,
  onGoToRegister,
  onBack,
  onSkip,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Lỗi', 'Vui lòng nhập email và mật khẩu.');
      return;
    }
    setLoading(true);
    try {
      const data = await API.login(email.trim(), password);
      if (data && data.token) {
        await AsyncStorage.setItem('user_token', data.token);
        
        // Fetch fresh user data from /api/auth/me
        try {
          const userRes = await API.getUserProfile(data.token);
          console.log('[LoginScreen] User profile from /api/auth/me:', JSON.stringify(userRes, null, 2));
          if (userRes) {
            await AsyncStorage.setItem('user', JSON.stringify(userRes));
          }
        } catch (err) {
          console.warn('Failed to fetch user profile after login:', err);
          // Fallback to login response if /api/auth/me fails
          await AsyncStorage.setItem('user', JSON.stringify(data.user || {}));
        }
        
        // Emit event to notify other screens to refresh user data
        DeviceEventEmitter.emit && DeviceEventEmitter.emit('userUpdated');
        
        onLoginSuccess && onLoginSuccess();
      } else {
        Alert.alert('Đăng nhập thất bại', data?.message || 'Không nhận được xác thực từ server.');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || err.message || 'Lỗi khi đăng nhập';
      Alert.alert('Đăng nhập thất bại', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    // nếu không dùng Google, bạn có thể chuyển sang flow khác hoặc bỏ
    Alert.alert('Không khả dụng', 'Đăng nhập bằng Google chưa được kích hoạt.');
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <SafeAreaView style={styles.authContainer}>
        <View style={styles.authHeader}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onSkip} style={styles.skipHeaderButton}>
            <Text style={styles.skipHeaderText}>Bỏ qua</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.authContent}>
          <View style={styles.titleSection}>
            <Text style={styles.welcomeBack}>Chào mừng trở lại!</Text>
            <Text style={styles.subtitle}>Đăng nhập để tiếp tục</Text>
          </View>

          <TouchableOpacity style={styles.googleButton} onPress={handleGoogleLogin}>
            <Text style={styles.googleIcon}>G</Text>
            <Text style={styles.googleButtonText}>Đăng nhập với Google</Text>
          </TouchableOpacity>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>hoặc</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="example@email.com"
                placeholderTextColor="#9ca3af"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Mật khẩu</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Nhập mật khẩu"
                placeholderTextColor="#9ca3af"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <Text style={styles.eyeIcon}>{showPassword ? '👁️' : '👁️‍🗨️'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={styles.forgotPassword}>
            <Text style={styles.forgotPasswordText}>Quên mật khẩu?</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.primaryButton} onPress={handleLogin} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>Đăng nhập</Text>
            )}
          </TouchableOpacity>

          <View style={styles.registerLink}>
            <Text style={styles.registerLinkText}>Chưa có tài khoản? </Text>
            <TouchableOpacity onPress={onGoToRegister}>
              <Text style={styles.registerLinkButton}>Đăng ký ngay</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  // Auth Screens (Login/Register) - giữ lại style cũ
  authContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  authHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 24,
    color: '#111827',
  },
  skipHeaderButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  skipHeaderText: {
    fontSize: 15,
    color: '#7F1313',
    fontWeight: '600',
  },
  authContent: {
    flex: 1,
    paddingHorizontal: 24,
  },
  titleSection: {
    marginBottom: 32,
  },
  welcomeBack: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 20,
  },
  googleIcon: {
    fontSize: 20,
    marginRight: 12,
    fontWeight: 'bold',
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e5e7eb',
  },
  dividerText: {
    paddingHorizontal: 16,
    fontSize: 14,
    color: '#9ca3af',
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  inputIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
  },
  eyeIcon: {
    fontSize: 20,
    marginLeft: 8,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: 24,
  },
  forgotPasswordText: {
    fontSize: 14,
    color: '#7F1313',
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: '#7F1313',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  registerLink: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerLinkText: {
    fontSize: 15,
    color: '#6b7280',
  },
  registerLinkButton: {
    fontSize: 15,
    color: '#7F1313',
    fontWeight: '600',
  },
});