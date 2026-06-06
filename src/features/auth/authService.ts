import type { User as GoogleUser } from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';

const isExpoGo = Constants.appOwnership === 'expo';

let GoogleSignin: any = null;
if (!isExpoGo) {
  try {
    GoogleSignin = require('@react-native-google-signin/google-signin').GoogleSignin;
  } catch (e) {
    console.warn('Failed to load native GoogleSignin module', e);
  }
}

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/photoslibrary.appendonly',
  'https://www.googleapis.com/auth/drive.file',
];

export class AuthService {
  private static isInitialized = false;

  static initialize(webClientId?: string) {
    if (this.isInitialized) return;
    
    if (isExpoGo || !GoogleSignin) {
      console.log('[AuthService] Running in Expo Go (Mock Mode)');
      this.isInitialized = true;
      return;
    }
    
    GoogleSignin.configure({
      scopes: GOOGLE_SCOPES,
      webClientId: webClientId, // Required for Android to obtain idToken/serverAuthCode if needed
      offlineAccess: true,      // Requests refresh token/offline access
      forceCodeForRefreshToken: true,
    });
    
    this.isInitialized = true;
  }

  static async signIn(): Promise<{ googleUser: GoogleUser; accessToken: string }> {
    if (isExpoGo || !GoogleSignin) {
      // Return a simulated user for Expo Go environment
      return {
        googleUser: {
          user: {
            id: 'mock-user-id',
            email: 'mock-user@gmail.com',
            name: 'Mock User',
            photo: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80',
          },
          scopes: GOOGLE_SCOPES,
          idToken: 'mock-id-token',
          serverAuthCode: 'mock-auth-code',
        } as any,
        accessToken: 'mock-access-token',
      };
    }

    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    
    if (response.type !== 'success') {
      throw new Error('Sign in cancelled');
    }
    
    // Retrieve the access token
    const tokens = await GoogleSignin.getTokens();
    
    return {
      googleUser: response.data,
      accessToken: tokens.accessToken,
    };
  }

  static async silentSignIn(): Promise<{ googleUser: GoogleUser; accessToken: string } | null> {
    if (isExpoGo || !GoogleSignin) {
      return null;
    }

    try {
      const hasPrevious = GoogleSignin.hasPreviousSignIn();
      if (!hasPrevious) return null;
      
      const response = await GoogleSignin.signInSilently();
      if (response.type !== 'success') return null;
      
      const tokens = await GoogleSignin.getTokens();
      
      return {
        googleUser: response.data,
        accessToken: tokens.accessToken,
      };
    } catch (error) {
      console.warn('Silent sign-in failed:', error);
      return null;
    }
  }

  static async signOut(): Promise<void> {
    if (isExpoGo || !GoogleSignin) {
      return;
    }

    try {
      await GoogleSignin.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
      throw error;
    }
  }

  static async getFreshAccessToken(): Promise<string> {
    if (isExpoGo || !GoogleSignin) {
      return 'mock-access-token';
    }

    try {
      // signInSilently will retrieve a fresh access token if the current one has expired
      const response = await GoogleSignin.signInSilently();
      if (response.type === 'success') {
        const tokens = await GoogleSignin.getTokens();
        return tokens.accessToken;
      }
      throw new Error('Silent sign-in did not succeed');
    } catch (error) {
      // If silent sign in fails, we fall back to reading current tokens (might be expired or null)
      const tokens = await GoogleSignin.getTokens();
      return tokens.accessToken;
    }
  }
}
