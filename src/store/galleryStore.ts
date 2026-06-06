import { create } from 'zustand';
import * as FileSystem from 'expo-file-system';
import { MediaItem, UploadJob } from '../models/types';
import { UploadQueueDb } from '../features/sync/uploadQueueDb';
import { useSyncStore } from '../features/sync/syncService';

interface GalleryState {
  mediaItems: MediaItem[];
  isLoading: boolean;
  loadMedia: () => Promise<void>;
  deleteMedia: (item: MediaItem, deleteLocalOnly: boolean) => Promise<void>;
  retryUpload: (mediaItemId: string) => Promise<void>;
}

export const useGalleryStore = create<GalleryState>((set, get) => ({
  mediaItems: [],
  isLoading: false,

  loadMedia: async () => {
    set({ isLoading: true });
    try {
      const items = await UploadQueueDb.getMediaItems();
      set({ mediaItems: items });
    } catch (error) {
      console.error('Failed to load gallery items:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  deleteMedia: async (item: MediaItem, deleteLocalOnly: boolean) => {
    try {
      // 1. Delete local file from device persistent storage
      const fileInfo = await FileSystem.getInfoAsync(item.localPath);
      if (fileInfo.exists) {
        await FileSystem.deleteAsync(item.localPath, { idempotent: true });
      }

      // 2. Cascade delete from local SQLite database (removes media_items and upload_jobs)
      await UploadQueueDb.deleteMediaItem(item.id);

      // Note: If deleteLocalOnly is false and item is synced, we could theoretically delete from Google Photos/Drive,
      // but GCP photos library API does not support deletion of media items created by the app.
      // So we focus on cleaning up local storage and database records.

      // 3. Reload gallery items
      await get().loadMedia();
    } catch (error) {
      console.error('Failed to delete media item:', error);
      throw error;
    }
  },

  retryUpload: async (mediaItemId: string) => {
    try {
      const dbItem = await UploadQueueDb.getMediaItem(mediaItemId);
      if (!dbItem) return;

      // Find the corresponding jobs
      const db = await UploadQueueDb.getPendingJobs();
      const job = db.find(j => j.mediaItemId === mediaItemId);

      if (job) {
        // Reset job status to pending and retries to 0
        await UploadQueueDb.updateJobStatus(job.id, 'pending', 0, undefined);
        // Reset retryCount in DB (using custom update or just overwriting the job)
        const updatedJob: UploadJob = {
          ...job,
          status: 'pending',
          retryCount: 0,
          uploadedBytes: 0,
          errorMessage: undefined,
        };
        await UploadQueueDb.enqueueUploadJob(updatedJob);
      }

      // Reset syncStatus on the media item
      await UploadQueueDb.updateMediaItemSyncStatus(mediaItemId, 'pending');

      // Reload gallery list to update UI
      await get().loadMedia();

      // Trigger sync engine to immediately attempt upload
      useSyncStore.getState().startSync();
    } catch (error) {
      console.error('Failed to retry upload for media item:', error);
    }
  },
}));
export default useGalleryStore;
