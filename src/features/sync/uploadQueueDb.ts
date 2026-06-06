import { SqliteClient } from '../../core/db/sqliteClient';
import { MediaItem, UploadJob, JobStatus, SyncStatus } from '../../models/types';

export class UploadQueueDb {
  static async saveMediaItem(item: MediaItem): Promise<void> {
    const db = await SqliteClient.getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO media_items (id, localPath, type, capturedAt, fileSize, syncStatus, cloudId, thumbnailPath)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      item.id,
      item.localPath,
      item.type,
      item.capturedAt,
      item.fileSize,
      item.syncStatus,
      item.cloudId || null,
      item.thumbnailPath || null
    );
  }

  static async enqueueUploadJob(job: UploadJob): Promise<void> {
    const db = await SqliteClient.getDb();
    await db.runAsync(
      `INSERT OR REPLACE INTO upload_jobs (id, mediaItemId, destination, status, retryCount, createdAt, lastAttemptAt, uploadedBytes, errorMessage)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      job.id,
      job.mediaItemId,
      job.destination,
      job.status,
      job.retryCount,
      job.createdAt,
      job.lastAttemptAt || null,
      job.uploadedBytes,
      job.errorMessage || null
    );
  }

  static async getPendingJobs(): Promise<UploadJob[]> {
    const db = await SqliteClient.getDb();
    const rows = await db.getAllAsync<any>(
      `SELECT * FROM upload_jobs WHERE status IN ('pending', 'failed') ORDER BY createdAt ASC`
    );

    return rows.map((row) => ({
      id: row.id,
      mediaItemId: row.mediaItemId,
      destination: row.destination as any,
      status: row.status as JobStatus,
      retryCount: row.retryCount,
      createdAt: row.createdAt,
      lastAttemptAt: row.lastAttemptAt || undefined,
      uploadedBytes: row.uploadedBytes,
      errorMessage: row.errorMessage || undefined,
    }));
  }

  static async updateJobStatus(jobId: string, status: JobStatus, uploadedBytes: number, errorMessage?: string): Promise<void> {
    const db = await SqliteClient.getDb();
    await db.runAsync(
      `UPDATE upload_jobs SET status = ?, uploadedBytes = ?, errorMessage = ? WHERE id = ?`,
      status, uploadedBytes, errorMessage || null, jobId
    );
  }

  static async incrementJobRetry(jobId: string, errorMessage: string): Promise<void> {
    const db = await SqliteClient.getDb();
    await db.runAsync(
      `UPDATE upload_jobs SET retryCount = retryCount + 1, lastAttemptAt = ?, errorMessage = ?, status = 'failed' WHERE id = ?`,
      new Date().toISOString(), errorMessage, jobId
    );
  }

  static async getMediaItem(itemId: string): Promise<MediaItem | null> {
    const db = await SqliteClient.getDb();
    const row = await db.getFirstAsync<any>(`SELECT * FROM media_items WHERE id = ?`, itemId);
    if (!row) return null;

    return {
      id: row.id,
      localPath: row.localPath,
      type: row.type as any,
      capturedAt: row.capturedAt,
      fileSize: row.fileSize,
      syncStatus: row.syncStatus as SyncStatus,
      cloudId: row.cloudId || undefined,
      thumbnailPath: row.thumbnailPath || undefined,
    };
  }

  static async updateMediaItemSyncStatus(itemId: string, syncStatus: SyncStatus, cloudId?: string): Promise<void> {
    const db = await SqliteClient.getDb();
    await db.runAsync(
      `UPDATE media_items SET syncStatus = ?, cloudId = COALESCE(?, cloudId) WHERE id = ?`,
      syncStatus, cloudId || null, itemId
    );
  }

  static async getMediaItems(): Promise<MediaItem[]> {
    const db = await SqliteClient.getDb();
    const rows = await db.getAllAsync<any>(`SELECT * FROM media_items ORDER BY capturedAt DESC`);

    return rows.map((row) => ({
      id: row.id,
      localPath: row.localPath,
      type: row.type as any,
      capturedAt: row.capturedAt,
      fileSize: row.fileSize,
      syncStatus: row.syncStatus as SyncStatus,
      cloudId: row.cloudId || undefined,
      thumbnailPath: row.thumbnailPath || undefined,
    }));
  }

  static async deleteMediaItem(itemId: string): Promise<void> {
    const db = await SqliteClient.getDb();
    // Enable cascading deletes on SQLite
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.runAsync(`DELETE FROM media_items WHERE id = ?`, itemId);
  }
}
