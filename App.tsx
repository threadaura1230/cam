import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import AppNavigator from './src/navigation/AppNavigator';
import { COLORS } from './src/core/theme/theme';
import { useSyncStore } from './src/features/sync/syncService';
import BackgroundSync from './src/features/sync/backgroundSync';

export default function App() {
  useEffect(() => {
    // 1. Initialize background sync task configurations
    BackgroundSync.configure().catch((err) => {
      console.warn('App: Failed to configure background sync:', err);
    });

    // 2. Add network connectivity listener to trigger upload syncs on reconnection
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) {
        console.log('App: Reconnected to internet, starting sync...');
        useSyncStore.getState().startSync();
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <AppNavigator />
    </SafeAreaProvider>
  );
}
