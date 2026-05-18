import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme, type Theme } from '../theme';

export default function LoginScreen() {
  const { login } = useAuth();
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Por favor introduce email y contraseña.');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err: any) {
      const message = err?.response?.data?.message ?? 'Credenciales incorrectas. Inténtalo de nuevo.';
      Alert.alert('Error de acceso', message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={s.logoSection}>
          <View style={s.logoCircle}>
            <Image source={require('../../assets/icon.png')} style={{ width: 100, height: 100, borderRadius: 50 }} resizeMode="cover" />
          </View>
          <Text style={s.appName}>SCOUTEO</Text>
          <Text style={s.appSubtitle}>Gestión de Club de Fútbol</Text>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Iniciar Sesión</Text>

          <View style={s.inputGroup}>
            <Text style={s.label}>Correo electrónico</Text>
            <View style={s.inputWrapper}>
              <Ionicons name="mail-outline" size={18} color={t.text2} style={s.inputIcon} />
              <TextInput
                style={s.input}
                value={email}
                onChangeText={setEmail}
                placeholder="tu@email.com"
                placeholderTextColor={t.text2}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          <View style={s.inputGroup}>
            <Text style={s.label}>Contraseña</Text>
            <View style={s.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={18} color={t.text2} style={s.inputIcon} />
              <TextInput
                style={s.input}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={t.text2}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={s.eyeButton}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={t.text2}
                />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[s.loginButton, loading && s.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={t.bg} size="small" />
            ) : (
              <Text style={s.loginButtonText}>ENTRAR</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={s.footer}>Scouteo v1.0 · Gestión deportiva profesional</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: t.bg,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: 24,
      paddingVertical: 40,
    },
    logoSection: {
      alignItems: 'center',
      marginBottom: 40,
    },
    logoCircle: {
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 16,
    },
    appName: {
      fontSize: 32,
      fontWeight: '800',
      color: t.gold,
      letterSpacing: 6,
      marginBottom: 4,
    },
    appSubtitle: {
      fontSize: 13,
      color: t.text2,
      letterSpacing: 1,
    },
    card: {
      backgroundColor: t.card,
      borderRadius: 16,
      padding: 24,
      borderWidth: 1,
      borderColor: t.border,
    },
    cardTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: t.text,
      marginBottom: 24,
      textAlign: 'center',
    },
    inputGroup: {
      marginBottom: 16,
    },
    label: {
      fontSize: 12,
      fontWeight: '600',
      color: t.text2,
      marginBottom: 6,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.inputBg,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 12,
    },
    inputIcon: {
      marginRight: 8,
    },
    input: {
      flex: 1,
      color: t.text,
      fontSize: 15,
      paddingVertical: 14,
    },
    eyeButton: {
      padding: 4,
    },
    loginButton: {
      backgroundColor: t.gold,
      borderRadius: 10,
      paddingVertical: 16,
      alignItems: 'center',
      marginTop: 8,
    },
    loginButtonDisabled: {
      opacity: 0.7,
    },
    loginButtonText: {
      color: t.bg,
      fontSize: 15,
      fontWeight: '800',
      letterSpacing: 2,
    },
    footer: {
      textAlign: 'center',
      color: t.text2,
      fontSize: 11,
      marginTop: 32,
    },
  });
}
