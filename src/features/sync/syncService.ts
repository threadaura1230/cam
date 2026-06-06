import NetInfo from '@react-native-community/netinfo';
import { UploadQueueDb } from './uploadQueueDb';
import { GooglePhotosService } from './googlePhotosService';
import { GoogleDriveService } from './googleDriveService';
import { useAuthStore } from '../../store/authStore';
import { create } from 'zustand';

interface SyncState {
  isSyncing: boolean;
  activeJobId: string | null;
  uploadedBytes: number;
  totalBytes: number;
  progressPercent: number;
  startSync: () => Promise<void>;
}

export const useSyncStore = create<SyncState>((set, get) => ({
  isSyncing: false,
  activeJobId: null,
  uploadedBytes: 0,
  totalBytes: 0,
  progressPercent: 0,

  startSync: async () => {
    if (get().isSyncing) return;
    set({ isSyncing: true });

    try {
      // Keep flushing the queue until no more pending jobs or offline
      while (true) {
        // 1. Check network connectivity
        const netState = await NetInfo.fetch();
        if (!netState.isConnected) {
          console.log('Sync Engine: Device is offline. Pausing sync.');
          break;
        }

        // 2. Fetch all pending or failed jobs
        const pendingJobs = await UploadQueueDb.getPendingJobs();
        // Filter out jobs that exceeded max retries (5)
        const activeJobs = pendingJobs.filter(job => job.retryCount < 5);
        
        if (activeJobs.length === 0) {
          break;
        }

        const job = activeJobs[0];
        set({ activeJobId: job.id, uploadedBytes: 0, totalBytes: 0, progressPercent: 0 });

        // 3. Obtain fresh Google Access Token
        const accessToken = await useAuthStore.getState().getFreshToken();
        if (!accessToken) {
          console.warn('Sync Engine: User is not authenticated. Pausing sync.');
          break;
        }

        // 4. Fetch the media item details
        const mediaItem = await UploadQueueDb.getMediaItem(job.mediaItemId);
        if (!mediaItem) {
          console.error(`Sync Engine: Media item ${job.mediaItemId} not found in DB. Skipping job.`);
          await UploadQueueDb.updateJobStatus(job.id, 'failed', 0, 'Local file record missing');
          continue;
        }

        // 5. Update local state to show syncing in progress
        await UploadQueueDb.updateJobStatus(job.id, 'in_progress', job.uploadedBytes);
        await UploadQueueDb.updateMediaItemSyncStatus(mediaItem.id, 'syncing');

        try {
          let cloudId = '';
          if (job.destination === 'photos') {
            cloudId = await GooglePhotosService.upload(mediaItem, accessToken, (sent, total) => {
              set({ 
                uploadedBytes: sent, 
                totalBytes: total, 
                progressPercent: total > 0 ? Math.round((sent / total) * 100) : 0 
              });
            });
          } else {
            cloudId = await GoogleDriveService.upload(mediaItem, accessToken, (sent, total) => {
              set({ 
                uploadedBytes: sent, 
                totalBytes: total, 
                progressPercent: total > 0 ? Math.round((sent / total) * 100) : 0 
              });
            });
          }

          // Sync succeeded! Update DB
          await UploadQueueDb.updateJobStatus(job.id, 'completed', mediaItem.fileSize);
          await UploadQueueDb.updateMediaItemSyncStatus(mediaItem.id, 'synced', cloudId);
          console.log(`Sync Engine: Job ${job.id} completed successfully!`);

        } catch (uploadError: any) {
          console.error(`Sync Engine: Upload error on job ${job.id}:`, uploadError);

          // Check if Google Photos API quota is exceeded (429 or 403 quota)
          const isQuotaExceeded = 
            uploadError?.response?.status === 429 || 
            (uploadError?.response?.status === 403 && uploadError?.message?.toLowerCase().includes('quota'));

          if (isQuotaExceeded && job.destination === 'photos') {
            console.warn(`Sync Engine: Google Photos quota exceeded. Redirecting job ${job.id} to Google Drive.`);
            
            // Enqueue fallback job to Drive
            await UploadQueueDb.enqueueUploadJob({
              ...job,
              destination: 'drive',
              status: 'pending',
              retryCount: 0,
              createdAt: new Date().toISOString(),
              lastAttemptAt: undefined,
              errorMessage: 'Google Photos API quota exceeded, fallback to Drive',
            });
            await UploadQueueDb.updateMediaItemSyncStatus(mediaItem.id, 'pending');
          } else {
            // Regular retry increment
            const updatedRetryCount = job.retryCount + 1;
            const errorMsg = uploadError?.message || uploadError?.response?.data?.error?.message || 'Unknown error';
            
            if (updatedRetryCount >= 5) {
              // Mark permanently failed
              await UploadQueueDb.updateJobStatus(job.id, 'failed', job.uploadedBytes, `Max retries reached: ${errorMsg}`);
              await UploadQueueDb.updateMediaItemSyncStatus(mediaItem.id, 'failed');
            } else {
              await UploadQueueDb.incrementJobRetry(job.id, errorMsg);
              await UploadQueueDb.updateMediaItemSyncStatus(mediaItem.id, 'failed');
            }
          }
        }
      }
    } catch (globalError) {
      console.error('Sync Engine: Global loop error:', globalError);
    } finally {
      set({ isSyncing: false, activeJobId: null, uploadedBytes: 0, totalBytes: 0, progressPercent: 0 });
    }
  },
}));
