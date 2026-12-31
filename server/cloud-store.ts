import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { applyOps, emptySnapshot, type LibraryOp, type LibrarySnapshot } from '@/lib/sync-ops';
import type { CloudUser } from '@/types/music';

type StoredUser = CloudUser & {
  passwordHash: string;
  passwordSalt: string;
};

type SessionRecord = {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
};

type ResetRecord = {
  tokenHash: string;
  userId: string;
  expiresAt: string;
};

type UserLibrary = {
  snapshot: LibrarySnapshot;
  appliedOpIds: string[];
};

type CloudDb = {
  users: StoredUser[];
  sessions: SessionRecord[];
  resets: ResetRecord[];
  libraries: Record<string, UserLibrary>;
};

const DB_DIR = path.join(process.cwd(), '.onde-cloud');
const DB_PATH = path.join(DB_DIR, 'db.json');

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString('hex');
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

async function readDb(): Promise<CloudDb> {
  try {
    const raw = await readFile(DB_PATH, 'utf8');
    return JSON.parse(raw) as CloudDb;
  } catch {
    return { users: [], sessions: [], resets: [], libraries: {} };
  }
}

async function writeDb(db: CloudDb) {
  await mkdir(DB_DIR, { recursive: true });
  await writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function publicUser(user: StoredUser): CloudUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };
}

function prune(db: CloudDb) {
  const now = Date.now();
  db.sessions = db.sessions.filter((session) => Date.parse(session.expiresAt) > now);
  db.resets = db.resets.filter((reset) => Date.parse(reset.expiresAt) > now);
}

export async function registerUser(input: { email: string; password: string; username: string }) {
  const email = input.email.trim().toLowerCase();
  const username = input.username.trim();
  if (!email.includes('@') || input.password.length < 8 || username.length < 2) {
    throw new Error('E-mail, nom ou mot de passe invalide. Le mot de passe doit contenir au moins 8 caractères.');
  }
  const db = await readDb();
  prune(db);
  if (db.users.some((user) => user.email === email)) {
    throw new Error('Un compte existe déjà avec cet e-mail.');
  }
  const salt = randomBytes(16).toString('hex');
  const user: StoredUser = {
    id: `usr-${randomBytes(8).toString('hex')}`,
    email,
    username,
    createdAt: new Date().toISOString(),
    passwordSalt: salt,
    passwordHash: hashPassword(input.password, salt),
  };
  db.users.push(user);
  db.libraries[user.id] = { snapshot: emptySnapshot(), appliedOpIds: [] };
  await writeDb(db);
  return createSession(user.id);
}

export async function loginUser(email: string, password: string) {
  const db = await readDb();
  prune(db);
  const user = db.users.find((item) => item.email === email.trim().toLowerCase());
  if (!user || !safeEqual(user.passwordHash, hashPassword(password, user.passwordSalt))) {
    throw new Error('E-mail ou mot de passe incorrect.');
  }
  await writeDb(db);
  return createSession(user.id);
}

async function createSession(userId: string) {
  const db = await readDb();
  prune(db);
  const token = randomBytes(32).toString('hex');
  db.sessions.push({
    tokenHash: hashToken(token),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
  });
  await writeDb(db);
  const user = db.users.find((item) => item.id === userId);
  if (!user) throw new Error('Compte introuvable.');
  return { token, user: publicUser(user) };
}

export async function userFromToken(token: string | null) {
  if (!token) return null;
  const db = await readDb();
  prune(db);
  const session = db.sessions.find((item) => item.tokenHash === hashToken(token));
  if (!session) return null;
  const user = db.users.find((item) => item.id === session.userId);
  return user ? publicUser(user) : null;
}

export async function logoutToken(token: string | null) {
  if (!token) return;
  const db = await readDb();
  db.sessions = db.sessions.filter((item) => item.tokenHash !== hashToken(token));
  await writeDb(db);
}

export async function updateProfile(userId: string, patch: { username?: string; avatarUrl?: string }) {
  const db = await readDb();
  const user = db.users.find((item) => item.id === userId);
  if (!user) throw new Error('Compte introuvable.');
  if (patch.username?.trim()) user.username = patch.username.trim();
  if (patch.avatarUrl !== undefined) user.avatarUrl = patch.avatarUrl.trim() || undefined;
  await writeDb(db);
  return publicUser(user);
}

export async function changePassword(userId: string, currentPassword: string, nextPassword: string) {
  if (nextPassword.length < 8) throw new Error('Le nouveau mot de passe doit contenir au moins 8 caractères.');
  const db = await readDb();
  const user = db.users.find((item) => item.id === userId);
  if (!user || !safeEqual(user.passwordHash, hashPassword(currentPassword, user.passwordSalt))) {
    throw new Error('Mot de passe actuel incorrect.');
  }
  user.passwordSalt = randomBytes(16).toString('hex');
  user.passwordHash = hashPassword(nextPassword, user.passwordSalt);
  db.sessions = db.sessions.filter((session) => session.userId !== userId);
  await writeDb(db);
}

export async function requestPasswordReset(email: string) {
  const db = await readDb();
  prune(db);
  const user = db.users.find((item) => item.email === email.trim().toLowerCase());
  if (!user) return { delivered: false as const };
  const token = randomBytes(24).toString('hex');
  db.resets.push({
    tokenHash: hashToken(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + 1000 * 60 * 30).toISOString(),
  });
  await writeDb(db);
  return {
    delivered: false as const,
    resetToken: process.env.ONDE_EXPOSE_RESET_TOKEN === '1' ? token : undefined,
  };
}

export async function resetPassword(token: string, nextPassword: string) {
  if (nextPassword.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
  const db = await readDb();
  prune(db);
  const reset = db.resets.find((item) => item.tokenHash === hashToken(token));
  if (!reset) throw new Error('Lien de réinitialisation invalide ou expiré.');
  const user = db.users.find((item) => item.id === reset.userId);
  if (!user) throw new Error('Compte introuvable.');
  user.passwordSalt = randomBytes(16).toString('hex');
  user.passwordHash = hashPassword(nextPassword, user.passwordSalt);
  db.resets = db.resets.filter((item) => item.userId !== user.id);
  db.sessions = db.sessions.filter((session) => session.userId !== user.id);
  await writeDb(db);
}

export async function deleteAccount(userId: string) {
  const db = await readDb();
  db.users = db.users.filter((user) => user.id !== userId);
  db.sessions = db.sessions.filter((session) => session.userId !== userId);
  db.resets = db.resets.filter((reset) => reset.userId !== userId);
  delete db.libraries[userId];
  await writeDb(db);
}

export async function loadUserLibrary(userId: string) {
  const db = await readDb();
  return db.libraries[userId]?.snapshot ?? emptySnapshot();
}

export async function syncUserLibrary(userId: string, ops: LibraryOp[], snapshot?: LibrarySnapshot) {
  const db = await readDb();
  const current = db.libraries[userId] ?? { snapshot: emptySnapshot(), appliedOpIds: [] };
  const known = new Set(current.appliedOpIds);
  const fresh = ops.filter((op) => !known.has(op.id));
  let nextSnapshot = applyOps(current.snapshot, fresh);
  if (snapshot && current.snapshot.playlists.length === 0 && current.snapshot.favoriteIds.length === 0 && ops.length === 0) {
    nextSnapshot = snapshot;
  }
  db.libraries[userId] = {
    snapshot: nextSnapshot,
    appliedOpIds: [...current.appliedOpIds, ...fresh.map((op) => op.id)].slice(-2000),
  };
  await writeDb(db);
  return nextSnapshot;
}

export async function replaceUserLibrary(userId: string, snapshot: LibrarySnapshot) {
  const db = await readDb();
  db.libraries[userId] = {
    snapshot,
    appliedOpIds: db.libraries[userId]?.appliedOpIds ?? [],
  };
  await writeDb(db);
  return snapshot;
}

export function readBearer(request: Request) {
  const header = request.headers.get('authorization') ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}
