export class FileUtils {
  /**
   * Generates a standardized, unique file name for captured media:
   * Format: snapvault_YYYYMMDD_HHmmss_[8-char-random-id].ext
   */
  static generateFileName(type: 'photo' | 'video'): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    const dateString = `${year}${month}${day}_${hours}${minutes}${seconds}`;
    const randomId = Math.random().toString(36).substring(2, 10);
    const extension = type === 'photo' ? 'jpg' : 'mp4';

    return `snapvault_${dateString}_${randomId}.${extension}`;
  }
}
