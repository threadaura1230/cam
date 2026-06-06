import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import { FileUtils } from '../../core/utils/fileUtils';
import { UploadQueueDb } from '../sync/uploadQueueDb';
import { MediaItem, UploadJob } from '../../models/types';

export class CaptureHandler {
  static async handlePhotoCapture(tempUri: string): Promise<MediaItem> {
    const fileName = FileUtils.generateFileName('photo');
    const destPath = `${FileSystem.documentDirectory}${fileName}`;

    // Move file to permanent app documents folder
    await FileSystem.moveAsync({
      from: tempUri,
      to: destPath,
    });

    // Save to public photo gallery
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status === 'granted') {
        const asset = await MediaLibrary.createAssetAsync(destPath);
        // Try to add to a "SnapVault" album
        let album = await MediaLibrary.getAlbumAsync('SnapVault');
        if (album) {
          await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
        } else {
          await MediaLibrary.createAlbumAsync('SnapVault', asset, false);
        }
      }
    } catch (e) {
      console.warn('Failed to save photo to media library:', e);
    }

    // Get file info
    const fileInfo = await FileSystem.getInfoAsync(destPath);
    const fileSize = (fileInfo as any).size || 0;

    const mediaItem: MediaItem = {
      id: Math.random().toString(36).substring(2, 15),
      localPath: destPath,
      type: 'photo',
      capturedAt: new Date().toISOString(),
      fileSize,
      syncStatus: 'pending',
    };

    // Save to local database
    await UploadQueueDb.saveMediaItem(mediaItem);

    // Enqueue Google Photos job
    const photoJob: UploadJob = {
      id: Math.random().toString(36).substring(2, 15),
      mediaItemId: mediaItem.id,
      destination: 'photos',
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      uploadedBytes: 0,
    };
    await UploadQueueDb.enqueueUploadJob(photoJob);

    return mediaItem;
  }

  static async handleVideoCapture(tempUri: string): Promise<MediaItem> {
    // Note: expo-camera captures video directly; no separate compression step needed.
    // For advanced compression, consider adding expo-av or a custom native module later.
    const fileName = FileUtils.generateFileName('video');
    const destPath = `${FileSystem.documentDirectory}${fileName}`;

    // Move video to permanent storage
    await FileSystem.moveAsync({
      from: tempUri,
      to: destPath,
    });

    // Cleanup: the source file is already moved, no separate unlink needed

    // Save to public photo gallery
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status === 'granted') {
        const asset = await MediaLibrary.createAssetAsync(destPath);
        let album = await MediaLibrary.getAlbumAsync('SnapVault');
        if (album) {
          await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
        } else {
          await MediaLibrary.createAlbumAsync('SnapVault', asset, false);
        }
      }
    } catch (e) {
      console.warn('Failed to save video to media library:', e);
    }

    // Get file info
    const fileInfo = await FileSystem.getInfoAsync(destPath);
    const fileSize = (fileInfo as any).size || 0;

    const mediaItem: MediaItem = {
      id: Math.random().toString(36).substring(2, 15),
      localPath: destPath,
      type: 'video',
      capturedAt: new Date().toISOString(),
      fileSize,
      syncStatus: 'pending',
    };

    // Save to local database
    await UploadQueueDb.saveMediaItem(mediaItem);

    // Enqueue Google Drive job (videos fallback to Drive)
    const videoJob: UploadJob = {
      id: Math.random().toString(36).substring(2, 15),
      mediaItemId: mediaItem.id,
      destination: 'drive',
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      uploadedBytes: 0,
    };
    await UploadQueueDb.enqueueUploadJob(videoJob);

    return mediaItem;
  }
}
