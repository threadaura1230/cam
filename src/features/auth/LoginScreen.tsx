import React, { useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, StatusBar, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, TYPOGRAPHY } from '../../core/theme/theme';
import { useAuthStore } from '../../store/authStore';

export default function LoginScreen() {
  const { login, isLoading, initializeAuth } = useAuthStore();

  useEffect(() => {
    // Initialize Google Sign-In config on mount
    initializeAuth();
  }, [initializeAuth]);

  const handleLogin = async () => {
    try {
      await login();
    } catch (error: any) {
      // Only alert if the user did not cancel the sign in explicitly
      if (error?.code !== 'SIGN_IN_CANCELLED' && error?.message !== 'Sign in cancelled') {
        Alert.alert('Sign-In Failed', error?.message || 'Could not authenticate with Google.');
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.content}>
        <View style={styles.glowContainer} pointerEvents="none">
          <View style={styles.purpleGlow} />
          <View style={styles.pinkGlow} />
        </View>

        <View style={styles.header}>
          <Text style={styles.logoText}>⚡ SnapVault</Text>
          <Text style={styles.tagline}>Offline-First Cloud Sync Vault</Text>
        </View>

        <View style={styles.centerContainer}>
          <View style={styles.glassCard}>
            <Text style={styles.cardHeader}>🔒 Secured Media Vault</Text>
            <Text style={styles.cardDesc}>
              Captures photos and videos directly to your device gallery, compresses them automatically, and schedules background uploads to Google Photos and Drive.
            </Text>
            
            <View style={styles.features}>
              <Text style={styles.featureItem}>✨ Offline-First Queue</Text>
              <Text style={styles.featureItem}>⚡ Vision Camera v4 Engine</Text>
              <Text style={styles.featureItem}>🔄 Google Photos & Drive backup</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.loadingText}>Signing you in...</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.loginButton} onPress={handleLogin} activeOpacity={0.85}>
              <View style={styles.buttonInner}>
                <View style={styles.googleLogoContainer}>
                  <Text style={styles.googleG}>G</Text>
                </View>
                <Text style={styles.buttonText}>Continue with Google</Text>
              </View>
            </TouchableOpacity>
          )}
          <Text style={styles.footerNote}>
            SnapVault request scopes appendonly for Photos and file-level access for Drive, keeping your other data safe.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingVertical: 32,
    zIndex: 1,
  },
  glowContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
    zIndex: -1,
  },
  purpleGlow: {
    position: 'absolute',
    top: -100,
    left: -50,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: COLORS.primary,
    opacity: 0.2,
    shadowColor: COLORS.primary,
    shadowRadius: 100,
    shadowOpacity: 1,
    elevation: 8,
  },
  pinkGlow: {
    position: 'absolute',
    bottom: -50,
    right: -50,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: COLORS.primaryGradient[1],
    opacity: 0.15,
    shadowColor: COLORS.primaryGradient[1],
    shadowRadius: 100,
    shadowOpacity: 1,
    elevation: 8,
  },
  header: {
    alignItems: 'center',
    marginTop: 48,
  },
  logoText: {
    ...TYPOGRAPHY.h1,
    fontSize: 42,
    letterSpacing: 1.5,
    textShadowColor: 'rgba(138, 92, 255, 0.4)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 12,
  },
  tagline: {
    ...TYPOGRAPHY.bodyMuted,
    marginTop: 10,
    fontSize: 15,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    marginVertical: 24,
  },
  glassCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  cardHeader: {
    ...TYPOGRAPHY.h2,
    fontSize: 20,
    marginBottom: 12,
  },
  cardDesc: {
    ...TYPOGRAPHY.bodyMuted,
    lineHeight: 22,
    marginBottom: 20,
  },
  features: {
    gap: 10,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: 16,
  },
  featureItem: {
    ...TYPOGRAPHY.body,
    fontSize: 14,
    color: COLORS.accent,
  },
  footer: {
    alignItems: 'center',
    width: '100%',
    paddingBottom: 16,
  },
  loadingContainer: {
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...TYPOGRAPHY.caption,
    marginTop: 8,
  },
  loginButton: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF', // Clean white button for Google brand feel
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleLogoContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#f1f1f1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  googleG: {
    color: '#4285F4',
    fontSize: 15,
    fontWeight: 'bold',
  },
  buttonText: {
    ...TYPOGRAPHY.button,
    color: '#1A1D20', // Dark contrast color for text
  },
  footerNote: {
    ...TYPOGRAPHY.caption,
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 16,
    lineHeight: 16,
  },
});
