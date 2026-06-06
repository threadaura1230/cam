import * as SQLite from 'expo-sqlite';

export class SqliteClient {
  private static db: SQLite.SQLiteDatabase | null = null;

  static async getDb(): Promise<SQLite.SQLiteDatabase> {
    if (this.db) return this.db;

    try {
      this.db = await SQLite.openDatabaseAsync('snapvault.db');
      await this.initTables();
      return this.db;
    } catch (error) {
      console.error('Failed to open SQLite database:', error);
      throw error;
    }
  }

  private static async initTables(): Promise<void> {
    if (!this.db) return;

    try {
      // Create media_items table
      await this.db.execAsync(`
        CREATE TABLE IF NOT EXISTS media_items (
          id TEXT PRIMARY KEY,
          localPath TEXT NOT NULL,
          type TEXT NOT NULL,
          capturedAt TEXT NOT NULL,
          fileSize INTEGER NOT NULL,
          syncStatus TEXT NOT NULL,
          cloudId TEXT,
          thumbnailPath TEXT
        );
      `);

      // Create upload_jobs table
      await this.db.execAsync(`
        CREATE TABLE IF NOT EXISTS upload_jobs (
          id TEXT PRIMARY KEY,
          mediaItemId TEXT NOT NULL,
          destination TEXT NOT NULL,
          status TEXT NOT NULL,
          retryCount INTEGER NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL,
          lastAttemptAt TEXT,
          uploadedBytes INTEGER NOT NULL DEFAULT 0,
          errorMessage TEXT,
          FOREIGN KEY(mediaItemId) REFERENCES media_items(id) ON DELETE CASCADE
        );
      `);
    } catch (error) {
      console.error('Failed to initialize database tables:', error);
      throw error;
    }
  }
}
