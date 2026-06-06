import axios from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import { MediaItem } from '../../models/types';

export class GoogleDriveService {
  private static folderIdCache: string | null = null;

  /**
   * Resolves or creates a folder named "SnapVault" in Google Drive root
   */
  static async getOrCreateFolderId(accessToken: string): Promise<string> {
    if (this.folderIdCache) return this.folderIdCache;

    try {
      // 1. Search for existing folder
      const listResponse = await axios.get('https://www.googleapis.com/drive/v3/files', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          q: "name = 'SnapVault' and mimeType = 'application/vnd.google-apps.folder' and trashed = false",
          fields: 'files(id)',
          spaces: 'drive',
        },
      });

      const files = listResponse.data.files || [];
      if (files.length > 0) {
        this.folderIdCache = files[0].id;
        return files[0].id;
      }

      // 2. Create it if not found
      const createResponse = await axios.post(
        'https://www.googleapis.com/drive/v3/files',
        {
          name: 'SnapVault',
          mimeType: 'application/vnd.google-apps.folder',
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      this.folderIdCache = createResponse.data.id;
      return createResponse.data.id;
    } catch (error: any) {
      console.error('Google Drive Folder retrieval/creation error:', error?.response?.data || error.message);
      throw new Error(error?.response?.data?.error?.message || 'Failed to resolve Google Drive folder');
    }
  }

  /**
   * Performs resumable upload of video to Google Drive SnapVault folder
   */
  static async upload(
    item: MediaItem,
    accessToken: string,
    onProgress?: (sent: number, total: number) => void
  ): Promise<string> {
    try {
      const folderId = await this.getOrCreateFolderId(accessToken);
      const fileName = item.localPath.split('/').pop() || 'video.mp4';

      // Step 1: Initiate resumable upload session
      const initiateUrl = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable';
      const initiateResponse = await axios.post(
        initiateUrl,
        {
          name: fileName,
          parents: [folderId],
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json; charset=UTF-8',
            'X-Upload-Content-Type': 'video/mp4',
            'X-Upload-Content-Length': String(item.fileSize),
          },
        }
      );

      // Extract unique session URL from Location header
      const sessionUrl = initiateResponse.headers['location'];
      if (!sessionUrl) {
        throw new Error('Did not receive resumable session URL from Google Drive initiate endpoint');
      }

      // Step 2: Upload raw file bytes using expo-file-system uploadAsync
      const uploadResult = await FileSystem.uploadAsync(sessionUrl, item.localPath, {
        httpMethod: 'PUT',
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: {
          'Content-Length': String(item.fileSize),
          'Content-Range': `bytes 0-${item.fileSize - 1}/${item.fileSize}`,
        },
      });

      // Notify progress as complete (expo-file-system uploadAsync doesn't have granular progress)
      if (onProgress) {
        onProgress(item.fileSize, item.fileSize);
      }

      if (uploadResult.status !== 200 && uploadResult.status !== 201) {
        throw new Error(`Google Drive byte upload failed with status: ${uploadResult.status}`);
      }

      // Response contains created file metadata, parse to get the ID
      const responseData = JSON.parse(uploadResult.body);
      const cloudId = responseData.id;

      if (!cloudId) {
        throw new Error('Google Drive did not return a file ID');
      }

      return cloudId;
    } catch (error: any) {
      console.error('Google Drive upload failed:', error?.response?.data || error.message);
      throw error;
    }
  }
}
export default GoogleDriveService;
