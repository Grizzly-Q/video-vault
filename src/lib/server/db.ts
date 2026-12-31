import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

export const dataDir = resolve(process.env.VIDEO_DATA_DIR || 'data');
export const downloadsDir = resolve(dataDir, 'downloads');
mkdirSync(downloadsDir, { recursive: true });
const db = new DatabaseSync(resolve(dataDir, 'library.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY, url TEXT NOT NULL, platform TEXT NOT NULL,
  quality TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL,
  progress REAL NOT NULL DEFAULT 0, error TEXT,
  filename TEXT, bytes INTEGER, duration REAL,
  created_at TEXT NOT NULL, completed_at TEXT
);`);

export type Video = { id: string; url: string; platform: string; quality: string; title: string; status: 'queued' | 'downloading' | 'completed' | 'failed'; progress: number; error: string | null; filename: string | null; bytes: number | null; duration: number | null; created_at: string; completed_at: string | null; };
export function recoverInterrupted() {
  db.prepare("UPDATE videos SET status='failed',error='La aplicación se cerró durante la descarga.' WHERE status IN ('queued','downloading')").run();
}
export function videos(): Video[] {
  return db.prepare('SELECT * FROM videos ORDER BY created_at DESC').all() as unknown as Video[];
}
export function video(id: string): Video | undefined {
  return db.prepare('SELECT * FROM videos WHERE id=?').get(id) as unknown as Video | undefined;
}
export function addVideo(id: string, url: string, platform: string, quality: string) {
  db.prepare("INSERT INTO videos(id,url,platform,quality,title,status,created_at) VALUES(?,?,?,?,?,'queued',?)").run(id,url,platform,quality,'Preparando video',new Date().toISOString());
}
export function updateProgress(id: string, progress: number) {
  db.prepare("UPDATE videos SET status='downloading',progress=? WHERE id=?").run(progress,id);
}
export function finishVideo(id: string, title: string, filename: string, bytes: number, duration: number | null) {
  db.prepare("UPDATE videos SET status='completed',progress=100,title=?,filename=?,bytes=?,duration=?,completed_at=? WHERE id=?").run(title,filename,bytes,duration,new Date().toISOString(),id);
}
export function failVideo(id: string, error: string) {
  db.prepare("UPDATE videos SET status='failed',error=? WHERE id=?").run(error.slice(0,500),id);
}
