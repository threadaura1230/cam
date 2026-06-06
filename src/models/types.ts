export type MediaType = 'photo' | 'video';

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export interface MediaItem {
  id: string;
  localPath: string;
  type: MediaType;
  capturedAt: string; // ISO string
  fileSize: number;
  syncStatus: SyncStatus;
  cloudId?: string; // Google Photos/Drive ID
  thumbnailPath?: string;
}

export type UploadDestination = 'photos' | 'drive';

export type JobStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface UploadJob {
  id: string;
  mediaItemId: string;
  destination: UploadDestination;
  status: JobStatus;
  retryCount: number;
  createdAt: string; // ISO string
  lastAttemptAt?: string; // ISO string
  uploadedBytes: number; // for resume support
  errorMessage?: string;
}

export interface User {
  id: string;
  email: string;
  displayName?: string;
  photoUrl?: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiry: number; // Timestamp (ms) when access token expires
}
