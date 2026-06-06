import axios from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import { MediaItem } from '../../models/types';

export class GooglePhotosService {
  private static albumIdCache: string | null = null;

  /**
   * Resolves or creates a Google Photos album named "SnapVault"
   */
  static async getOrCreateAlbumId(accessToken: string): Promise<string> {
    if (this.albumIdCache) return this.albumIdCache;

    try {
      // 1. Search for existing "SnapVault" album
      const listResponse = await axios.get('https://photoslibrary.googleapis.com/v1/albums', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { pageSize: 50 },
      });

      const albums = listResponse.data.albums || [];
      const existingAlbum = albums.find((a: any) => a.title === 'SnapVault');

      if (existingAlbum) {
        this.albumIdCache = existingAlbum.id;
        return existingAlbum.id;
      }

      // 2. Create it if not found
      const createResponse = await axios.post(
        'https://photoslibrary.googleapis.com/v1/albums',
        { album: { title: 'SnapVault' } },
        { headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' } }
      );

      this.albumIdCache = createResponse.data.id;
      return createResponse.data.id;
    } catch (error: any) {
      console.error('Google Photos Album retrieval/creation error:', error?.response?.data || error.message);
      throw new Error(error?.response?.data?.error?.message || 'Failed to resolve Google Photos Album');
    }
  }

  /**
   * Uploads photo to Google Photos and appends it to the "SnapVault" album
   */
  static async upload(
    item: MediaItem,
    accessToken: string,
    onProgress?: (sent: number, total: number) => void
  ): Promise<string> {
    try {
      const albumId = await this.getOrCreateAlbumId(accessToken);

      // Step 1: Upload the raw file bytes using expo-file-system uploadAsync
      const uploadUrl = 'https://photoslibrary.googleapis.com/v1/uploads';

      const uploadResult = await FileSystem.uploadAsync(uploadUrl, item.localPath, {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-type': 'application/octet-stream',
          'X-Goog-Upload-Content-Type': 'image/jpeg',
          'X-Goog-Upload-Protocol': 'raw',
        },
      });

      // Notify progress as complete
      if (onProgress) {
        onProgress(item.fileSize, item.fileSize);
      }

      if (uploadResult.status !== 200) {
        throw new Error(`Byte upload failed with status code: ${uploadResult.status}`);
      }

      const uploadToken = uploadResult.body.trim();
      if (!uploadToken) {
        throw new Error('Did not receive upload token from Google Photos bytes endpoint');
      }

      // Step 2: Create media item in SnapVault album using the upload token
      const batchResponse = await axios.post(
        'https://photoslibrary.googleapis.com/v1/mediaItems:batchCreate',
        {
          albumId: albumId,
          newMediaItems: [
            {
              description: 'Captured via SnapVault',
              simpleMediaItem: {
                uploadToken: uploadToken,
              },
            },
          ],
        },
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const creationResults = batchResponse.data.newMediaItemResults || [];
      const result = creationResults[0];

      if (result?.status?.message && result.status.message !== 'Success') {
        throw new Error(`Media creation failed: ${result.status.message}`);
      }

      const cloudId = result?.mediaItem?.id;
      if (!cloudId) {
        throw new Error('Google Photos did not return a media ID');
      }

      return cloudId;
    } catch (error: any) {
      console.error('Google Photos upload failed:', error?.response?.data || error.message);
      throw error;
    }
  }
}
export default GooglePhotosService;
