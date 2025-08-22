import Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';

export function initDB(path='lingualive.db'){
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT,
      role TEXT DEFAULT 'user',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS organizations(
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS org_members(
      org_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT DEFAULT 'member',
      PRIMARY KEY (org_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS glossaries(
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      source_lang TEXT,
      target_lang TEXT,
      source_term TEXT,
      target_term TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS conversations(
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages(
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      source_lang TEXT,
      target_lang TEXT,
      original_text TEXT,
      translated_text TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS phrasebook(
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      source_lang TEXT,
      target_lang TEXT,
      source_text TEXT,
      translated_text TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS usage_minutes(
      user_id TEXT,
      minutes INTEGER DEFAULT 0,
      updated_at TEXT,
      PRIMARY KEY(user_id)
    );
  `);
  return db;
}

export function createUser(db, { email, password, display_name }){
  const id = randomUUID();
  const password_hash = bcrypt.hashSync(password, 10);
  const created_at = new Date().toISOString();
  db.prepare('INSERT INTO users (id,email,password_hash,display_name,created_at) VALUES (?,?,?,?,?)')
    .run(id, email, password_hash, display_name||email.split('@')[0], created_at);
  return { id, email, display_name };
}
