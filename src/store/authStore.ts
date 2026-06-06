import { create } from 'zustand';
import { User } from '../models/types';
import { AuthService } from '../features/auth/authService';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  initializeAuth: (webClientId?: string) => Promise<void>;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  getFreshToken: () => Promise<string | null>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,

  initializeAuth: async (webClientId) => {
    if (get().isInitialized) return;
    
    set({ isLoading: true });
    AuthService.initialize(webClientId);
    
    try {
      const session = await AuthService.silentSignIn();
      if (session) {
        const { googleUser, accessToken } = session;
        const appUser: User = {
          id: googleUser.user.id,
          email: googleUser.user.email,
          displayName: googleUser.user.name ?? undefined,
          photoUrl: googleUser.user.photo ?? undefined,
          accessToken: accessToken,
          refreshToken: '', // Handled internally by GoogleSignin native SDK
          tokenExpiry: Date.now() + 3500 * 1000, // Google tokens usually expire in 1 hour
        };
        set({ user: appUser, isAuthenticated: true });
      }
    } catch (error) {
      console.warn('Initial silent sign-in check failed:', error);
    } finally {
      set({ isLoading: false, isInitialized: true });
    }
  },

  login: async () => {
    set({ isLoading: true });
    try {
      const session = await AuthService.signIn();
      const { googleUser, accessToken } = session;
      const appUser: User = {
        id: googleUser.user.id,
        email: googleUser.user.email,
        displayName: googleUser.user.name ?? undefined,
        photoUrl: googleUser.user.photo ?? undefined,
        accessToken: accessToken,
        refreshToken: '', // Handled natively
        tokenExpiry: Date.now() + 3500 * 1000,
      };
      set({ user: appUser, isAuthenticated: true });
    } catch (error) {
      console.error('Google sign-in error:', error);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await AuthService.signOut();
      set({ user: null, isAuthenticated: false });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  getFreshToken: async () => {
    const { user } = get();
    if (!user) return null;
    
    try {
      const freshToken = await AuthService.getFreshAccessToken();
      set((state) => {
        if (!state.user) return state;
        return {
          user: {
            ...state.user,
            accessToken: freshToken,
            tokenExpiry: Date.now() + 3500 * 1000,
          },
        };
      });
      return freshToken;
    } catch (error) {
      console.error('Failed to refresh access token:', error);
      return user.accessToken; // Fallback to current token
    }
  },
}));
