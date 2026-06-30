import React, {useState} from 'react';
import {
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type AuthMode = 'login' | 'register';

type AuthScreenProps = {
  mode: AuthMode;
  phone: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  loading: boolean;
  status: string;
  onModeChange: (mode: AuthMode) => void;
  onPhoneChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onFullNameChange: (value: string) => void;
  onSubmit: () => void;
};

export function AuthScreen({
  mode,
  phone,
  password,
  confirmPassword,
  fullName,
  loading,
  status,
  onModeChange,
  onPhoneChange,
  onPasswordChange,
  onConfirmPasswordChange,
  onFullNameChange,
  onSubmit,
}: AuthScreenProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const isRegister = mode === 'register';

  function switchMode() {
    const nextMode = mode === 'login' ? 'register' : 'login';
    onModeChange(nextMode);
    onConfirmPasswordChange('');
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        <Text style={styles.title}>{mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}</Text>
        <Text style={styles.desc}>
          Đăng nhập tài khoản Canh me trước khi liên kết Zalo và nhận cuốc.
        </Text>

        {isRegister ? (
          <TextInput
            value={fullName}
            onChangeText={onFullNameChange}
            placeholder="Họ tên"
            placeholderTextColor="#777d8d"
            style={styles.input}
          />
        ) : null}

        <TextInput
          value={phone}
          onChangeText={onPhoneChange}
          placeholder="Số điện thoại"
          placeholderTextColor="#777d8d"
          keyboardType="phone-pad"
          style={styles.input}
        />

        <PasswordInput
          value={password}
          visible={showPassword}
          placeholder="Mật khẩu"
          onChangeText={onPasswordChange}
          onToggleVisible={() => setShowPassword(current => !current)}
        />

        {isRegister ? (
          <PasswordInput
            value={confirmPassword}
            visible={showConfirmPassword}
            placeholder="Nhập lại mật khẩu"
            onChangeText={onConfirmPasswordChange}
            onToggleVisible={() =>
              setShowConfirmPassword(current => !current)
            }
          />
        ) : null}

        <Pressable
          disabled={loading}
          style={[styles.primaryButtonWide, loading && styles.disabled]}
          onPress={onSubmit}>
          <Text style={styles.primaryText}>
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : 'Tạo tài khoản'}
          </Text>
        </Pressable>

        <Pressable onPress={switchMode}>
          <Text style={styles.switchText}>
            {mode === 'login'
              ? 'Chưa có tài khoản? Đăng ký'
              : 'Đã có tài khoản? Đăng nhập'}
          </Text>
        </Pressable>

        {status ? <Text style={styles.status}>{status}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

function PasswordInput({
  value,
  visible,
  placeholder,
  onChangeText,
  onToggleVisible,
}: {
  value: string;
  visible: boolean;
  placeholder: string;
  onChangeText: (value: string) => void;
  onToggleVisible: () => void;
}) {
  return (
    <View style={styles.passwordInputWrap}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#777d8d"
        secureTextEntry={!visible}
        autoCapitalize="none"
        style={styles.passwordInput}
      />
      <Pressable
        hitSlop={10}
        style={styles.eyeButton}
        onPress={onToggleVisible}>
        <Text style={styles.eyeText}>{visible ? 'Ẩn' : '👁'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#101010'},
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  title: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
  },
  desc: {
    color: '#989ba5',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 22,
  },
  input: {
    minHeight: 50,
    borderRadius: 13,
    backgroundColor: '#17181d',
    borderWidth: 1,
    borderColor: '#303440',
    color: '#fff',
    fontSize: 15,
    paddingHorizontal: 15,
    marginBottom: 11,
  },
  passwordInputWrap: {
    minHeight: 50,
    borderRadius: 13,
    backgroundColor: '#17181d',
    borderWidth: 1,
    borderColor: '#303440',
    marginBottom: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    paddingHorizontal: 15,
    paddingVertical: 0,
  },
  eyeButton: {
    minWidth: 54,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeText: {color: '#d6dae4', fontSize: 15, fontWeight: '800'},
  primaryButtonWide: {
    marginTop: 16,
    backgroundColor: '#3798e8',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabled: {opacity: 0.55},
  primaryText: {color: '#fff', fontWeight: '800', fontSize: 16},
  switchText: {
    color: '#4397df',
    textAlign: 'center',
    marginTop: 17,
    fontSize: 14,
    fontWeight: '700',
  },
  status: {
    color: '#d7a642',
    textAlign: 'center',
    marginTop: 14,
    lineHeight: 21,
    fontSize: 14,
  },
});
