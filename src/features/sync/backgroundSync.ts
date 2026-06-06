import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import { useSyncStore } from './syncService';

const BACKGROUND_SYNC_TASK = 'com.snapvault.background-sync';

// Define the background task at module-level (required by Expo TaskManager)
TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  console.log(`[BackgroundSync] Task started: ${BACKGROUND_SYNC_TASK}`);

  try {
    await useSyncStore.getState().startSync();
    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch (error) {
    console.error('[BackgroundSync] Error running sync:', error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export class BackgroundSync {
  static async configure() {
    try {
      await BackgroundFetch.registerTaskAsync(BACKGROUND_SYNC_TASK, {
        minimumInterval: 15 * 60, // 15 minutes (in seconds)
        stopOnTerminate: false,
        startOnBoot: true,
      });
      console.log('[BackgroundSync] Task registered successfully');
    } catch (error) {
      console.warn('[BackgroundSync] Could not register background task:', error);
    }
  }

  static async getStatus(): Promise<BackgroundFetch.BackgroundFetchStatus | null> {
    try {
      return await BackgroundFetch.getStatusAsync();
    } catch {
      return null;
    }
  }

  static async isRegistered(): Promise<boolean> {
    try {
      return await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK);
    } catch {
      return false;
    }
  }

  static async unregister(): Promise<void> {
    try {
      await BackgroundFetch.unregisterTaskAsync(BACKGROUND_SYNC_TASK);
    } catch (error) {
      console.warn('[BackgroundSync] Could not unregister background task:', error);
    }
  }
}
export default BackgroundSync;
