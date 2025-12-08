import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import API from '../../api';

interface RegisterProps {
  onRegisterSuccess: () => void;
  onGoToLogin: () => void;
  onBack: () => void;
  onSkip: () => void;
}

export const RegisterScreen: React.FC<RegisterProps> = ({
  onRegisterSuccess,
  onGoToLogin,
  onBack,
  onSkip,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');

  // refs to move focus between inputs
  const emailRef = useRef<TextInput | null>(null);
  const passwordRef = useRef<TextInput | null>(null);
  const confirmRef = useRef<TextInput | null>(null);

  const isFormValid = () =>
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    password.length >= 6 &&
    password === confirmPassword;

  // Validate password when typing
  const handlePasswordChange = (text: string) => {
    setPassword(text);
    if (text.length > 0 && text.length < 6) {
      setPasswordError('Mật khẩu phải có ít nhất 6 ký tự');
    } else {
      setPasswordError('');
    }
    // Check confirm password match if already typed
    if (confirmPassword && text !== confirmPassword) {
      setConfirmError('Mật khẩu không khớp');
    } else if (confirmPassword && text === confirmPassword) {
      setConfirmError('');
    }
  };

  // Validate confirm password when typing
  const handleConfirmPasswordChange = (text: string) => {
    setConfirmPassword(text);
    if (text && text !== password) {
      setConfirmError('Mật khẩu không khớp');
    } else {
      setConfirmError('');
    }
  };

  const handleRegister = async () => {
    Keyboard.dismiss();
    if (!fullName.trim() || !email.trim() || !password) {
      Alert.alert('Lỗi', 'Vui lòng nhập đủ thông tin.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Lỗi', 'Mật khẩu xác nhận không khớp.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Lỗi', 'Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }

    setLoading(true);
    try {
      const data = await API.register(fullName.trim(), email.trim(), password);
      if (data && data.token) {
        await AsyncStorage.setItem('user_token', data.token);
        
        // Fetch fresh user data from /api/auth/me
        try {
          const userRes = await API.getUserProfile(data.token);
          if (userRes) {
            await AsyncStorage.setItem('user', JSON.stringify(userRes));
          }
        } catch (err) {
          console.warn('Failed to fetch user profile after registration:', err);
          // Fallback to registration response if /api/auth/me fails
          await AsyncStorage.setItem('user', JSON.stringify(data.user || {}));
        }
        
        onRegisterSuccess && onRegisterSuccess();
      } else {
        Alert.alert('Đăng ký thất bại', data?.message || 'Không nhận được xác thực từ server.');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || err.message || 'Lỗi khi đăng ký';
      Alert.alert('Đăng ký thất bại', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = () => {
    Alert.alert('Không khả dụng', 'Đăng ký bằng Google chưa được kích hoạt.');
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          {/* Dismiss keyboard khi chạm ra ngoài */}
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.headerRow}>
                <TouchableOpacity onPress={onBack} style={styles.backButton}>
                  <Text style={styles.backIcon}>←</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={onSkip} style={styles.skipHeaderButton}>
                  <Text style={styles.skipHeaderText}>Bỏ qua</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <View style={styles.titleSection}>
                  <Text style={styles.welcomeBack}>Tạo tài khoản</Text>
                  <Text style={styles.subtitle}>Tham gia cùng chúng tôi</Text>
                </View>

                <TouchableOpacity style={styles.googleButton} onPress={handleGoogleRegister}>
                  <Text style={styles.googleIcon}>G</Text>
                  <Text style={styles.googleButtonText}>Đăng ký với Google</Text>
                </TouchableOpacity>

                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>hoặc</Text>
                  <View style={styles.dividerLine} />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Họ và tên</Text>
                  <View style={styles.inputWrapper}>
                    <Text style={styles.inputEmoji}></Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Nguyễn Văn A"
                      placeholderTextColor="#9ca3af"
                      value={fullName}
                      onChangeText={setFullName}
                      autoCapitalize="words"
                      returnKeyType="next"
                      onSubmitEditing={() => emailRef.current?.focus()}
                    />
                  </View>
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Email</Text>
                  <View style={styles.inputWrapper}>
                    <Text style={styles.inputEmoji}></Text>
                    <TextInput
                      ref={emailRef}
                      style={styles.input}
                      placeholder="example@email.com"
                      placeholderTextColor="#9ca3af"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      returnKeyType="next"
                      onSubmitEditing={() => passwordRef.current?.focus()}
                    />
                  </View>
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Mật khẩu</Text>
                  <View style={[
                    styles.inputWrapper,
                    passwordError ? styles.inputWrapperError : null
                  ]}>
                    <Text style={styles.inputEmoji}></Text>
                    <TextInput
                      ref={passwordRef}
                      style={styles.input}
                      placeholder="Tối thiểu 6 ký tự"
                      placeholderTextColor="#9ca3af"
                      value={password}
                      onChangeText={handlePasswordChange}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      returnKeyType="next"
                      onSubmitEditing={() => confirmRef.current?.focus()}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                      <Text style={styles.eyeIcon}>{showPassword ? '👁️' : '👁️‍🗨️'}</Text>
                    </TouchableOpacity>
                  </View>
                  {passwordError ? (
                    <Text style={styles.errorText}>{passwordError}</Text>
                  ) : null}
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Xác nhận mật khẩu</Text>
                  <View style={[
                    styles.inputWrapper,
                    confirmError ? styles.inputWrapperError : null
                  ]}>
                    <Text style={styles.inputEmoji}></Text>
                    <TextInput
                      ref={confirmRef}
                      style={styles.input}
                      placeholder="Nhập lại mật khẩu"
                      placeholderTextColor="#9ca3af"
                      value={confirmPassword}
                      onChangeText={handleConfirmPasswordChange}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      returnKeyType="done"
                      onSubmitEditing={handleRegister}
                    />
                  </View>
                  {confirmError ? (
                    <Text style={styles.errorText}>{confirmError}</Text>
                  ) : null}
                </View>

                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    (!isFormValid() || loading) && styles.primaryButtonDisabled,
                  ]}
                  onPress={handleRegister}
                  disabled={!isFormValid() || loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Đăng ký</Text>
                  )}
                </TouchableOpacity>

                <View style={styles.registerLink}>
                  <Text style={styles.registerLinkText}>Đã có tài khoản? </Text>
                  <TouchableOpacity onPress={onGoToLogin}>
                    <Text style={styles.registerLinkButton}>Đăng nhập</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* thêm khoảng để khi scroll vẫn dễ chạm */}
              <View style={{ height: 32 }} />
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#f1f5f9', // nhẹ nhàng hơn
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 30,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 22,
    color: '#0f172a',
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

  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    // shadow iOS
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    // elevation Android
    elevation: 6,
  },

  titleSection: {
    marginBottom: 18,
  },
  welcomeBack: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
  },

  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e6e9ee',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  googleIcon: {
    fontSize: 18,
    marginRight: 12,
    fontWeight: '700',
    color: '#de4b39',
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },

  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#eef2f6',
  },
  dividerText: {
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#9aa4b2',
  },

  inputContainer: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e6edf3',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inputWrapperError: {
    borderColor: '#ef4444',
    borderWidth: 1.5,
    backgroundColor: '#fef2f2',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  inputEmoji: {
    fontSize: 18,
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
    paddingVertical: 0,
  },
  eyeIcon: {
    fontSize: 20,
    marginLeft: 8,
  },

  primaryButton: {
    backgroundColor: '#7F1313',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },

  registerLink: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  registerLinkText: {
    fontSize: 14,
    color: '#6b7280',
  },
  registerLinkButton: {
    fontSize: 14,
    color: '#7F1313',
    fontWeight: '700',
  },
});