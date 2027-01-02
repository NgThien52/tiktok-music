export interface BaseRecord {
  id: string;
  updatedAt: number; // Dấu thời gian mili-giây bắt buộc để chống ghi đè dữ liệu cũ
  deleted?: boolean; // Cờ xóa mềm để đồng bộ thao tác xóa giữa các thiết bị
}

export interface TrackRecord extends BaseRecord {
  title: string;
  author: string;
  sourceUrl: string; // Liên kết gốc từ TikTok
  audioUrl: string; // Đường dẫn tệp âm thanh trích xuất
  coverUrl?: string;
  durationSec: number;
  playlistIds: string[];
  sortOrder?: number;
  createdAt?: number;
  hasLocalBlob?: boolean;
}

export interface PlaylistRecord extends BaseRecord {
  name: string;
  trackIds: string[];
}

export interface AppSettings {
  theme: 'dark' | 'light' | 'system';
  themeId?: string;
  schemaVersion: number;
  updatedAt: number;
}

export interface FirebaseConfigInput {
  apiKey: string;
  authDomain?: string;
  databaseURL: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  syncRoomKey: string;
}
