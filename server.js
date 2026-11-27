import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const OWNER_AUTH_FILE = path.resolve(DATA_DIR, 'owner-auth.json');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
const SESSIONS_FILE = path.resolve(DATA_DIR, 'sessions.json');
const SOCIAL_FILE = path.resolve(DATA_DIR, 'social.json');

const PUBLIC_DIR = path.resolve(__dirname, 'public');
const GAMES_JSON_FILE = path.resolve(PUBLIC_DIR, 'games.json');

const SESSION_COOKIE_NAME = 'recess_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_PUBLIC_MESSAGES = 100;
const MAX_DM_MESSAGES = 100;
const MAX_MESSAGE_LENGTH = 500;
const MAX_NAME_LENGTH = 20;
const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,20}$/;
const ALLOWED_CATEGORIES = new Set(['Arcade', 'Puzzles', 'Sports', 'Shooter', 'Horror', 'Simulation']);

function ensureInsideDir(targetPath, baseDir) {
  return targetPath.startsWith(baseDir + path.sep);
}

function sanitizeName(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

function sanitizeMessage(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH);
}

function sanitizeShortText(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maxLen);
}

function isSafeHttpOrRelativeUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('./')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function readJsonFile(filePath, baseDir, fallback) {
  try {
    if (!ensureInsideDir(filePath, baseDir)) return fallback;
    if (!fs.existsSync(filePath)) return fallback;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath, baseDir, data, mode = 0o600) {
  if (!ensureInsideDir(filePath, baseDir)) {
    throw new Error('Invalid storage path.');
  }
  fs.mkdirSync(baseDir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode });
}

function readGamesFile() {
  const data = readJsonFile(GAMES_JSON_FILE, PUBLIC_DIR, []);
  return Array.isArray(data) ? data : [];
}

function writeGamesFile(games) {
  writeJsonFile(GAMES_JSON_FILE, PUBLIC_DIR, games, 0o644);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest();
}

function hashTokenHex(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function hashPassword(password, salt = crypto.randomBytes(16)) {
  const hash = crypto.scryptSync(password, salt, 64);
  return {
    salt: salt.toString('hex'),
    hash: hash.toString('hex'),
  };
}

function verifyPassword(password, saltHex, expectedHashHex) {
  if (typeof password !== 'string' || !password || !saltHex || !expectedHashHex) {
    return false;
  }
  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(expectedHashHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getThreadKey(userA, userB) {
  return [userA, userB].sort().join('::');
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return Boolean(req.secure || forwardedProto === 'https');
}

function setSessionCookie(req, res, sessionToken) {
  const base = `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}; Path=/; Max-Age=${Math.floor(
    SESSION_TTL_MS / 1000
  )}; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.setHeader('Set-Cookie', `${base}; Secure; SameSite=None; Partitioned`);
  } else {
    res.setHeader('Set-Cookie', `${base}; SameSite=Lax`);
  }
}

function clearSessionCookie(req, res) {
  const base = `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.setHeader('Set-Cookie', `${base}; Secure; SameSite=None; Partitioned`);
  } else {
    res.setHeader('Set-Cookie', `${base}; SameSite=Lax`);
  }
}

function hasValidSameOriginOrHeader(req) {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function getEnvOwnerPasscode() {
  const val = process.env.OWNER_PASSCODE;
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : '';
}

function readClaimedOwnerRecord() {
  const parsed = readJsonFile(OWNER_AUTH_FILE, DATA_DIR, null);
  if (parsed && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
    return parsed;
  }
  return null;
}

function getOwnerConfigStatus() {
  const envPasscode = getEnvOwnerPasscode();
  const claimed = readClaimedOwnerRecord();
  const configured = Boolean(envPasscode || claimed);
  return {
    configured,
    canClaim: !configured,
  };
}

function verifyOwnerPasscode(candidate) {
  if (typeof candidate !== 'string' || !candidate) return false;
  const envPasscode = getEnvOwnerPasscode();
  if (envPasscode) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const claimed = readClaimedOwnerRecord();
  if (!claimed) return false;
  return verifyPassword(candidate, claimed.salt, claimed.hash);
}

function toPublicUser(u) {
  return {
    userId: u.userId,
    username: u.username || null,
    displayName: u.displayName,
    isAccount: Boolean(u.isAccount),
    isOwner: Boolean(u.isOwner),
    isDev: Boolean(u.isDev),
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));
  const server = http.createServer(app);

  const wss = new WebSocketServer({
    server,
    path: '/ws/presence',
  });

  /** @type {Map<string, any>} */
  const users = new Map();
  /** @type {Map<string, string>} usernameLower -> userId */
  const accountsByUsername = new Map();
  /** @type {Map<string, Set<WebSocket>>} */
  const userSockets = new Map();
  /** @type {Map<string, { userId: string, expiresAt: number }>} sessionHashHex -> session */
  const persistentSessions = new Map();
  /** @type {Array<any>} */
  const publicMessages = [];
  /** @type {Map<string, Set<string>>} */
  const friendships = new Map();
  /** @type {Map<string, Set<string>>} */
  const incomingRequests = new Map();
  /** @type {Map<string, Array<any>>} */
  const dmThreads = new Map();
  /** @type {Map<string, { count: number, resetAt: number }>} */
  const rateLimits = new Map();

  function checkRateLimit(bucketKey, maxAttempts = 10, windowMs = 60000) {
    const now = Date.now();
    const rec = rateLimits.get(bucketKey);
    if (rec && rec.resetAt > now && rec.count >= maxAttempts) {
      return false;
    }
    return true;
  }

  function recordFailedAttempt(bucketKey, windowMs = 60000) {
    const now = Date.now();
    const rec = rateLimits.get(bucketKey);
    if (!rec || rec.resetAt <= now) {
      rateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
    } else {
      rec.count += 1;
    }
  }

  function loadPersistedState() {
    const rawAccounts = readJsonFile(ACCOUNTS_FILE, DATA_DIR, { accounts: [] });
    if (Array.isArray(rawAccounts?.accounts)) {
      for (const acc of rawAccounts.accounts) {
        if (!acc || typeof acc.userId !== 'string' || typeof acc.username !== 'string') continue;
        const usernameLower = String(acc.usernameLower || acc.username).toLowerCase();
        const userRecord = {
          userId: acc.userId,
          username: acc.username,
          usernameLower,
          displayName: acc.displayName || acc.username,
          salt: acc.salt,
          passwordHash: acc.passwordHash,
          isAccount: true,
          isOwner: Boolean(acc.isOwner),
          isDev: Boolean(acc.isDev),
          createdAt: acc.createdAt || Date.now(),
          tokenHashes: new Set(),
        };
        users.set(acc.userId, userRecord);
        accountsByUsername.set(usernameLower, acc.userId);
      }
    }

    const now = Date.now();
    const rawSessions = readJsonFile(SESSIONS_FILE, DATA_DIR, { sessions: {} });
    if (rawSessions && typeof rawSessions.sessions === 'object' && rawSessions.sessions) {
      for (const [hashHex, sess] of Object.entries(rawSessions.sessions)) {
        if (
          sess &&
          typeof sess.userId === 'string' &&
          typeof sess.expiresAt === 'number' &&
          sess.expiresAt > now &&
          users.get(sess.userId)?.isAccount
        ) {
          persistentSessions.set(hashHex, {
            userId: sess.userId,
            expiresAt: sess.expiresAt,
          });
        }
      }
    }

    const rawSocial = readJsonFile(SOCIAL_FILE, DATA_DIR, {});
    if (rawSocial && typeof rawSocial === 'object') {
      if (rawSocial.friendships && typeof rawSocial.friendships === 'object') {
        for (const [uid, list] of Object.entries(rawSocial.friendships)) {
          if (users.get(uid)?.isAccount && Array.isArray(list)) {
            friendships.set(
              uid,
              new Set(list.filter((fid) => users.get(fid)?.isAccount))
            );
          }
        }
      }
      if (rawSocial.incomingRequests && typeof rawSocial.incomingRequests === 'object') {
        for (const [uid, list] of Object.entries(rawSocial.incomingRequests)) {
          if (users.get(uid)?.isAccount && Array.isArray(list)) {
            incomingRequests.set(
              uid,
              new Set(list.filter((fid) => users.get(fid)?.isAccount))
            );
          }
        }
      }
      if (rawSocial.dmThreads && typeof rawSocial.dmThreads === 'object') {
        for (const [threadKey, msgs] of Object.entries(rawSocial.dmThreads)) {
          if (Array.isArray(msgs)) {
            dmThreads.set(threadKey, msgs.slice(-MAX_DM_MESSAGES));
          }
        }
      }
      if (Array.isArray(rawSocial.publicMessages)) {
        for (const m of rawSocial.publicMessages.slice(-MAX_PUBLIC_MESSAGES)) {
          if (m && typeof m.id === 'string' && typeof m.text === 'string') {
            publicMessages.push(m);
          }
        }
      }
    }
  }

  function saveAccounts() {
    const list = [];
    for (const u of users.values()) {
      if (!u.isAccount) continue;
      list.push({
        userId: u.userId,
        username: u.username,
        usernameLower: u.usernameLower,
        displayName: u.displayName,
        salt: u.salt,
        passwordHash: u.passwordHash,
        isOwner: Boolean(u.isOwner),
        isDev: Boolean(u.isDev),
        createdAt: u.createdAt || Date.now(),
      });
    }
    writeJsonFile(ACCOUNTS_FILE, DATA_DIR, { accounts: list });
  }

  function saveSessions() {
    const now = Date.now();
    const out = {};
    for (const [hashHex, sess] of persistentSessions.entries()) {
      if (sess.expiresAt > now) {
        out[hashHex] = sess;
      } else {
        persistentSessions.delete(hashHex);
      }
    }
    writeJsonFile(SESSIONS_FILE, DATA_DIR, { sessions: out });
  }

  function saveSocialState() {
    const persistedFriendships = {};
    for (const [uid, set] of friendships.entries()) {
      if (!users.get(uid)?.isAccount) continue;
      const savedFriends = Array.from(set).filter((fid) => users.get(fid)?.isAccount);
      if (savedFriends.length > 0) {
        persistedFriendships[uid] = savedFriends;
      }
    }

    const persistedRequests = {};
    for (const [uid, set] of incomingRequests.entries()) {
      if (!users.get(uid)?.isAccount) continue;
      const savedSenders = Array.from(set).filter((fid) => users.get(fid)?.isAccount);
      if (savedSenders.length > 0) {
        persistedRequests[uid] = savedSenders;
      }
    }

    const persistedThreads = {};
    for (const [key, msgs] of dmThreads.entries()) {
      const [a, b] = key.split('::');
      if (users.get(a)?.isAccount && users.get(b)?.isAccount && msgs.length > 0) {
        persistedThreads[key] = msgs.slice(-MAX_DM_MESSAGES);
      }
    }

    writeJsonFile(SOCIAL_FILE, DATA_DIR, {
      friendships: persistedFriendships,
      incomingRequests: persistedRequests,
      dmThreads: persistedThreads,
      publicMessages: publicMessages.slice(-MAX_PUBLIC_MESSAGES),
    });
  }

  loadPersistedState();

  function isUserOnline(userId) {
    const set = userSockets.get(userId);
    if (!set) return false;
    for (const sock of set) {
      if (sock.readyState === WebSocket.OPEN) return true;
    }
    return false;
  }

  function addUserSocket(userId, ws) {
    if (!userSockets.has(userId)) userSockets.set(userId, new Set());
    userSockets.get(userId).add(ws);
  }

  function removeUserSocket(userId, ws) {
    const set = userSockets.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) userSockets.delete(userId);
  }

  function issueWsToken(user) {
    const token = crypto.randomBytes(24).toString('hex');
    if (!user.tokenHashes) user.tokenHashes = new Set();
    user.tokenHashes.add(hashTokenHex(token));
    if (user.tokenHashes.size > 12) {
      const oldest = user.tokenHashes.values().next().value;
      user.tokenHashes.delete(oldest);
    }
    return token;
  }

  function verifyWsToken(user, token) {
    if (!user || !token || !user.tokenHashes || user.tokenHashes.size === 0) return false;
    const candidateHex = hashTokenHex(token);
    const candidateBuf = Buffer.from(candidateHex, 'hex');
    for (const storedHex of user.tokenHashes) {
      const storedBuf = Buffer.from(storedHex, 'hex');
      if (
        storedBuf.length === candidateBuf.length &&
        crypto.timingSafeEqual(storedBuf, candidateBuf)
      ) {
        return true;
      }
    }
    return false;
  }

  function createPersistentCookieSession(req, res, userId) {
    const rawCookieToken = crypto.randomBytes(32).toString('hex');
    const hashHex = hashTokenHex(rawCookieToken);
    persistentSessions.set(hashHex, {
      userId,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    saveSessions();
    setSessionCookie(req, res, rawCookieToken);
  }

  function areFriends(a, b) {
    return Boolean(friendships.get(a)?.has(b));
  }

  function addMutualFriendship(a, b) {
    if (!friendships.has(a)) friendships.set(a, new Set());
    if (!friendships.has(b)) friendships.set(b, new Set());
    friendships.get(a).add(b);
    friendships.get(b).add(a);
    saveSocialState();
  }

  function removeMutualFriendship(a, b) {
    friendships.get(a)?.delete(b);
    friendships.get(b)?.delete(a);
    saveSocialState();
  }

  function getOnlineCount() {
    let count = 0;
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        count += 1;
      }
    }
    return count;
  }

  function getOnlineUsersList() {
    const list = [];
    for (const [uid, sockSet] of userSockets.entries()) {
      let hasOpen = false;
      for (const sock of sockSet) {
        if (sock.readyState === WebSocket.OPEN) {
          hasOpen = true;
          break;
        }
      }
      if (hasOpen) {
        const u = users.get(uid);
        if (u) {
          list.push({
            ...toPublicUser(u),
            online: true,
          });
        }
      }
    }
    return list;
  }

  function getFriendsPayload(userId) {
    const friendIds = Array.from(friendships.get(userId) || []);
    const friends = friendIds
      .map((fid) => {
        const u = users.get(fid);
        if (!u) return null;
        return {
          ...toPublicUser(u),
          online: isUserOnline(fid),
        };
      })
      .filter(Boolean);

    const incoming = Array.from(incomingRequests.get(userId) || [])
      .map((fromId) => {
        const u = users.get(fromId);
        return u ? toPublicUser(u) : null;
      })
      .filter(Boolean);

    const outgoing = [];
    for (const [targetId, senders] of incomingRequests.entries()) {
      if (senders.has(userId)) {
        const u = users.get(targetId);
        if (u) outgoing.push(toPublicUser(u));
      }
    }

    return { friends, incomingRequests: incoming, outgoingRequests: outgoing };
  }

  function getUserDmThreads(userId) {
    const result = {};
    const friendIds = Array.from(friendships.get(userId) || []);
    for (const fid of friendIds) {
      const key = getThreadKey(userId, fid);
      result[fid] = dmThreads.get(key) || [];
    }
    return result;
  }

  function sendJson(ws, payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function sendJsonToUser(userId, payload) {
    const set = userSockets.get(userId);
    if (!set) return;
    for (const sock of set) {
      sendJson(sock, payload);
    }
  }

  function broadcastAll(payload) {
    const raw = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  }

  function sendFriendsSync(userId) {
    const set = userSockets.get(userId);
    if (!set || set.size === 0) return;
    const payload = {
      type: 'friends:state',
      ...getFriendsPayload(userId),
      dmThreads: getUserDmThreads(userId),
    };
    for (const sock of set) {
      sendJson(sock, payload);
    }
  }

  function broadcastPresence() {
    broadcastAll({
      type: 'presence:count',
      count: getOnlineCount(),
      onlineUsers: getOnlineUsersList(),
    });
  }

  function authenticateBearer(req) {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return null;
    const rawToken = header.slice('Bearer '.length).trim();
    const dotIdx = rawToken.indexOf('.');
    if (dotIdx <= 0) return null;
    const userId = rawToken.slice(0, dotIdx);
    const token = rawToken.slice(dotIdx + 1);
    const user = users.get(userId);
    if (!user || !verifyWsToken(user, token)) return null;
    return user;
  }

  function syncUserRoleUpdate(user) {
    sendJsonToUser(user.userId, {
      type: 'profile:updated',
      user: toPublicUser(user),
    });
    broadcastPresence();
    for (const friendId of friendships.get(user.userId) || []) {
      sendFriendsSync(friendId);
    }
  }

  app.get('/games.json', (_req, res) => {
    res.json(readGamesFile());
  });

  app.get('/api/presence', (_req, res) => {
    res.json({ count: getOnlineCount() });
  });

  app.get('/api/owner/status', (_req, res) => {
    res.json(getOwnerConfigStatus());
  });

  function describeWeatherCode(code) {
    if (code === 0) return 'Clear';
    if (code === 1 || code === 2) return 'Partly Cloudy';
    if (code === 3) return 'Cloudy';
    if (code === 45 || code === 48) return 'Foggy';
    if (code >= 51 && code <= 57) return 'Drizzle';
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
    if (code >= 95) return 'Storm';
    return 'Mild';
  }

  app.get('/api/weather', async (req, res) => {
    try {
      const rawCity = typeof req.query?.city === 'string' ? req.query.city.trim() : '';
      let lat = typeof req.query?.lat === 'string' ? Number(req.query.lat) : NaN;
      let lon = typeof req.query?.lon === 'string' ? Number(req.query.lon) : NaN;
      let resolvedCity = '';

      if (rawCity) {
        if (rawCity.length > 80) {
          return res.status(400).json({ error: 'City name is too long.' });
        }
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          rawCity
        )}&count=1&language=en&format=json`;
        const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(5000) });
        if (!geoRes.ok) {
          return res.status(502).json({ error: 'Weather lookup failed.' });
        }
        const geoData = await geoRes.json();
        const match = Array.isArray(geoData?.results) ? geoData.results[0] : null;
        if (!match) {
          return res.status(404).json({ error: 'City not found.' });
        }
        lat = Number(match.latitude);
        lon = Number(match.longitude);
        resolvedCity = match.name || rawCity;
      }

      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return res.status(400).json({ error: 'Provide a valid city or coordinates.' });
      }

      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        lat.toFixed(4)
      )}&longitude=${encodeURIComponent(
        lon.toFixed(4)
      )}&current=temperature_2m,weather_code,is_day&temperature_unit=celsius`;
      const wxRes = await fetch(forecastUrl, { signal: AbortSignal.timeout(5000) });
      if (!wxRes.ok) {
        return res.status(502).json({ error: 'Weather service unavailable.' });
      }
      const wxData = await wxRes.json();
      const tempC = Number(wxData?.current?.temperature_2m);
      const code = Number(wxData?.current?.weather_code ?? 0);
      const isDay = Boolean(wxData?.current?.is_day ?? 1);
      if (!Number.isFinite(tempC)) {
        return res.status(502).json({ error: 'Incomplete weather data.' });
      }

      return res.json({
        city: resolvedCity || 'Local',
        tempC: Math.round(tempC),
        tempF: Math.round((tempC * 9) / 5 + 32),
        condition: describeWeatherCode(code),
        code,
        isDay,
      });
    } catch {
      return res.status(502).json({ error: 'Could not reach weather service.' });
    }
  });

  app.get('/api/auth/me', (req, res) => {
    const cookies = parseCookies(req);
    const rawSession = cookies[SESSION_COOKIE_NAME];
    if (!rawSession) {
      return res.json({ authenticated: false, user: null, token: null });
    }
    const hashHex = hashTokenHex(rawSession);
    const sess = persistentSessions.get(hashHex);
    if (!sess || sess.expiresAt <= Date.now()) {
      if (sess) {
        persistentSessions.delete(hashHex);
        saveSessions();
      }
      clearSessionCookie(req, res);
      return res.json({ authenticated: false, user: null, token: null });
    }
    const user = users.get(sess.userId);
    if (!user || !user.isAccount) {
      persistentSessions.delete(hashHex);
      saveSessions();
      clearSessionCookie(req, res);
      return res.json({ authenticated: false, user: null, token: null });
    }
    const wsToken = issueWsToken(user);
    return res.json({
      authenticated: true,
      user: toPublicUser(user),
      token: wsToken,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const ipKey = `reg:${req.ip || 'unknown'}`;
    if (!checkRateLimit(ipKey, 12, 60000)) {
      return res.status(429).json({ error: 'Too many signup attempts. Wait a minute and try again.' });
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!USERNAME_REGEX.test(username)) {
      return res.status(400).json({
        error: 'Username must be 3–20 characters using only letters, numbers, _ or -.',
      });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({
        error: 'Password must be between 6 and 128 characters.',
      });
    }

    const usernameLower = username.toLowerCase();
    if (accountsByUsername.has(usernameLower)) {
      recordFailedAttempt(ipKey);
      return res.status(409).json({ error: 'That username is already taken.' });
    }

    const existingSessionUser = authenticateBearer(req);
    const { salt, hash } = hashPassword(password);
    const newUserId = crypto.randomUUID();

    const newAccount = {
      userId: newUserId,
      username,
      usernameLower,
      displayName: username,
      salt,
      passwordHash: hash,
      isAccount: true,
      isOwner: Boolean(existingSessionUser && !existingSessionUser.isAccount && existingSessionUser.isOwner),
      isDev: Boolean(existingSessionUser && !existingSessionUser.isAccount && existingSessionUser.isDev),
      createdAt: Date.now(),
      tokenHashes: new Set(),
    };

    users.set(newUserId, newAccount);
    accountsByUsername.set(usernameLower, newUserId);
    saveAccounts();

    if (existingSessionUser && !existingSessionUser.isAccount) {
      users.delete(existingSessionUser.userId);
    }

    const wsToken = issueWsToken(newAccount);
    createPersistentCookieSession(req, res, newUserId);

    return res.status(201).json({
      ok: true,
      user: toPublicUser(newAccount),
      token: wsToken,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ipKey = `login:${req.ip || 'unknown'}`;
    if (!checkRateLimit(ipKey, 12, 60000)) {
      return res.status(429).json({ error: 'Too many login attempts. Wait a minute and try again.' });
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const userId = accountsByUsername.get(username.toLowerCase());
    const account = userId ? users.get(userId) : null;

    if (!account || !account.isAccount || !verifyPassword(password, account.salt, account.passwordHash)) {
      recordFailedAttempt(ipKey);
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    rateLimits.delete(ipKey);
    const wsToken = issueWsToken(account);
    createPersistentCookieSession(req, res, account.userId);

    return res.json({
      ok: true,
      user: toPublicUser(account),
      token: wsToken,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!hasValidSameOriginOrHeader(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const cookies = parseCookies(req);
    const rawSession = cookies[SESSION_COOKIE_NAME];
    if (rawSession) {
      const hashHex = hashTokenHex(rawSession);
      if (persistentSessions.delete(hashHex)) {
        saveSessions();
      }
    }
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  app.post('/api/games', (req, res) => {
    const user = authenticateBearer(req);
    if (!user) {
      return res.status(401).json({ error: 'Active session required.' });
    }
    if (!user.isOwner) {
      return res.status(403).json({ error: 'Only the site owner can add games.' });
    }

    const title = sanitizeShortText(req.body?.title, 60);
    const iframeUrl = typeof req.body?.iframeUrl === 'string' ? req.body.iframeUrl.trim() : '';
    const thumbnailUrl =
      typeof req.body?.thumbnailUrl === 'string' ? req.body.thumbnailUrl.trim() : '';
    const category = ALLOWED_CATEGORIES.has(req.body?.category) ? req.body.category : 'Arcade';
    const players = sanitizeShortText(req.body?.players, 30) || '1 Player';
    const controls = sanitizeShortText(req.body?.controls, 60) || 'Keyboard / Mouse';
    const description =
      sanitizeShortText(req.body?.description, 220) ||
      'Browser game loaded directly from its stored iframe URL.';

    if (!title) {
      return res.status(400).json({ error: 'Enter a valid game title.' });
    }
    if (!isSafeHttpOrRelativeUrl(iframeUrl)) {
      return res
        .status(400)
        .json({ error: 'Provide a valid https://, http://, or relative / iframe URL.' });
    }
    if (thumbnailUrl && !isSafeHttpOrRelativeUrl(thumbnailUrl)) {
      return res
        .status(400)
        .json({ error: 'Thumbnail URL must be a valid https://, http://, or relative / path.' });
    }

    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'game';

    const games = readGamesFile();
    const newGame = {
      id: `${slug}-${Date.now()}`,
      title,
      thumbnailUrl,
      iframeUrl,
      category,
      players,
      controls,
      description,
    };

    const nextGames = [...games, newGame];
    try {
      writeGamesFile(nextGames);
    } catch {
      return res.status(500).json({ error: 'Failed to save game to games.json.' });
    }

    broadcastAll({ type: 'games:updated', games: nextGames });
    return res.status(201).json({ ok: true, game: newGame, games: nextGames });
  });

  app.delete('/api/games/:id', (req, res) => {
    const user = authenticateBearer(req);
    if (!user) {
      return res.status(401).json({ error: 'Active session required.' });
    }
    if (!user.isOwner) {
      return res.status(403).json({ error: 'Only the site owner can remove games.' });
    }

    const targetId = typeof req.params.id === 'string' ? req.params.id : '';
    const games = readGamesFile();
    const nextGames = games.filter((g) => g.id !== targetId);
    if (nextGames.length === games.length) {
      return res.status(404).json({ error: 'Game not found.' });
    }

    try {
      writeGamesFile(nextGames);
    } catch {
      return res.status(500).json({ error: 'Failed to update games.json.' });
    }

    broadcastAll({ type: 'games:updated', games: nextGames });
    return res.json({ ok: true, games: nextGames });
  });

  app.post('/api/owner/claim', (req, res) => {
    const user = authenticateBearer(req);
    if (!user) {
      return res.status(401).json({ error: 'Active session required.' });
    }

    const status = getOwnerConfigStatus();
    if (!status.canClaim) {
      return res.status(403).json({ error: 'Owner passcode is already configured.' });
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      return res
        .status(400)
        .json({ error: 'Owner passcode must be between 6 and 128 characters.' });
    }

    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const { salt, hash } = hashPassword(passcode);
      if (!ensureInsideDir(OWNER_AUTH_FILE, DATA_DIR)) {
        return res.status(500).json({ error: 'Invalid auth storage path.' });
      }
      fs.writeFileSync(
        OWNER_AUTH_FILE,
        JSON.stringify({
          salt,
          hash,
          claimedAt: new Date().toISOString(),
        }),
        { flag: 'wx', mode: 0o600 }
      );
    } catch (err) {
      if (err && err.code === 'EEXIST') {
        return res.status(403).json({ error: 'Owner passcode was already claimed.' });
      }
      return res.status(500).json({ error: 'Failed to store owner passcode.' });
    }

    user.isOwner = true;
    if (user.isAccount) saveAccounts();
    syncUserRoleUpdate(user);
    broadcastAll({ type: 'owner:status', ...getOwnerConfigStatus() });
    return res.json({ ok: true, isOwner: true, ...getOwnerConfigStatus() });
  });

  app.post('/api/owner/login', (req, res) => {
    const user = authenticateBearer(req);
    if (!user) {
      return res.status(401).json({ error: 'Active session required.' });
    }

    const attemptKey = `owner:${user.userId}`;
    if (!checkRateLimit(attemptKey, 8, 60000)) {
      return res.status(429).json({ error: 'Too many attempts. Wait a minute and try again.' });
    }

    const status = getOwnerConfigStatus();
    if (!status.configured) {
      return res.status(400).json({ error: 'Claim an owner passcode first.' });
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!verifyOwnerPasscode(passcode)) {
      recordFailedAttempt(attemptKey, 60000);
      return res.status(403).json({ error: 'Incorrect owner passcode.' });
    }

    rateLimits.delete(attemptKey);
    user.isOwner = true;
    if (user.isAccount) saveAccounts();
    syncUserRoleUpdate(user);
    return res.json({ ok: true, isOwner: true });
  });

  app.post('/api/owner/logout', (req, res) => {
    const user = authenticateBearer(req);
    if (!user) {
      return res.status(401).json({ error: 'Active session required.' });
    }
    user.isOwner = false;
    if (user.isAccount) saveAccounts();
    syncUserRoleUpdate(user);
    return res.json({ ok: true, isOwner: false });
  });

  app.post('/api/owner/dev', (req, res) => {
    const user = authenticateBearer(req);
    if (!user) {
      return res.status(401).json({ error: 'Active session required.' });
    }
    if (!user.isOwner) {
      return res.status(403).json({ error: 'Only the site owner can assign Dev status.' });
    }

    const targetUserId =
      typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    const targetUsername =
      typeof req.body?.targetUsername === 'string' ? req.body.targetUsername.trim() : '';

    let targetUser = targetUserId ? users.get(targetUserId) : null;
    if (!targetUser && targetUsername) {
      const uid = accountsByUsername.get(targetUsername.toLowerCase());
      if (uid) targetUser = users.get(uid) || null;
    }

    if (!targetUser) {
      return res.status(404).json({ error: 'User or account not found.' });
    }

    targetUser.isDev = Boolean(req.body?.isDev);
    if (targetUser.isAccount) saveAccounts();
    syncUserRoleUpdate(targetUser);
    return res.json({
      ok: true,
      targetUserId: targetUser.userId,
      username: targetUser.username || null,
      isDev: targetUser.isDev,
    });
  });

  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.userId = null;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'session:init') {
        if (ws.userId) {
          removeUserSocket(ws.userId, ws);
        }

        let matchedUser = null;
        if (typeof msg.userId === 'string' && typeof msg.token === 'string') {
          const existing = users.get(msg.userId);
          if (existing && verifyWsToken(existing, msg.token)) {
            matchedUser = existing;
          }
        }

        if (matchedUser) {
          ws.userId = matchedUser.userId;
          addUserSocket(matchedUser.userId, ws);
          sendJson(ws, {
            type: 'session:welcome',
            user: toPublicUser(matchedUser),
            token: msg.token,
            ownerStatus: getOwnerConfigStatus(),
            publicMessages,
            ...getFriendsPayload(matchedUser.userId),
            dmThreads: getUserDmThreads(matchedUser.userId),
          });
        } else {
          const userId = crypto.randomUUID();
          const preferred = sanitizeName(msg.preferredName);
          const displayName =
            preferred.length >= 2 ? preferred : `Player-${crypto.randomInt(1000, 9999)}`;

          const guestUser = {
            userId,
            username: null,
            usernameLower: null,
            displayName,
            isAccount: false,
            isOwner: false,
            isDev: false,
            tokenHashes: new Set(),
          };
          const token = issueWsToken(guestUser);
          users.set(userId, guestUser);
          ws.userId = userId;
          addUserSocket(userId, ws);

          sendJson(ws, {
            type: 'session:welcome',
            user: toPublicUser(guestUser),
            token,
            ownerStatus: getOwnerConfigStatus(),
            publicMessages,
            ...getFriendsPayload(userId),
            dmThreads: {},
          });
        }

        broadcastPresence();
        for (const friendId of friendships.get(ws.userId) || []) {
          sendFriendsSync(friendId);
        }
        return;
      }

      if (msg.type === 'presence:sync') {
        sendJson(ws, {
          type: 'presence:count',
          count: getOnlineCount(),
          onlineUsers: getOnlineUsersList(),
        });
        return;
      }

      const currentUser = ws.userId ? users.get(ws.userId) : null;
      if (!currentUser) {
        sendJson(ws, { type: 'chat:error', message: 'Session not initialized.' });
        return;
      }

      if (msg.type === 'profile:rename') {
        const nextName = sanitizeName(msg.displayName);
        if (nextName.length < 2) {
          sendJson(ws, {
            type: 'chat:error',
            message: 'Display name must be at least 2 characters.',
          });
          return;
        }
        currentUser.displayName = nextName;
        if (currentUser.isAccount) saveAccounts();
        syncUserRoleUpdate(currentUser);
        return;
      }

      if (msg.type === 'chat:public') {
        const text = sanitizeMessage(msg.text);
        if (!text) return;
        const entry = {
          id: crypto.randomUUID(),
          senderId: currentUser.userId,
          senderUsername: currentUser.username || null,
          senderName: currentUser.displayName,
          senderIsOwner: Boolean(currentUser.isOwner),
          senderIsDev: Boolean(currentUser.isDev),
          text,
          createdAt: Date.now(),
        };
        publicMessages.push(entry);
        if (publicMessages.length > MAX_PUBLIC_MESSAGES) {
          publicMessages.shift();
        }
        saveSocialState();
        broadcastAll({ type: 'chat:public:new', message: entry });
        return;
      }

      if (msg.type === 'friend:request' || msg.type === 'friend:request-username') {
        let targetId = '';
        if (msg.type === 'friend:request-username') {
          const uname = typeof msg.username === 'string' ? msg.username.trim().toLowerCase() : '';
          targetId = accountsByUsername.get(uname) || '';
          if (!targetId) {
            sendJson(ws, {
              type: 'chat:error',
              message: `No account found with username "${uname}".`,
            });
            return;
          }
        } else {
          targetId = typeof msg.targetUserId === 'string' ? msg.targetUserId : '';
        }

        if (!targetId || targetId === currentUser.userId || !users.has(targetId)) {
          if (msg.type === 'friend:request-username') {
            sendJson(ws, {
              type: 'chat:error',
              message: 'You cannot add yourself as a friend.',
            });
          }
          return;
        }
        if (areFriends(currentUser.userId, targetId)) {
          sendJson(ws, {
            type: 'chat:error',
            message: 'You are already friends with this player.',
          });
          return;
        }

        if (incomingRequests.get(currentUser.userId)?.has(targetId)) {
          incomingRequests.get(currentUser.userId).delete(targetId);
          addMutualFriendship(currentUser.userId, targetId);
          sendFriendsSync(currentUser.userId);
          sendFriendsSync(targetId);
          return;
        }

        if (!incomingRequests.has(targetId)) {
          incomingRequests.set(targetId, new Set());
        }
        incomingRequests.get(targetId).add(currentUser.userId);
        saveSocialState();
        sendFriendsSync(currentUser.userId);
        sendFriendsSync(targetId);
        return;
      }

      if (msg.type === 'friend:respond') {
        const fromUserId = typeof msg.fromUserId === 'string' ? msg.fromUserId : '';
        const accept = Boolean(msg.accept);
        const pending = incomingRequests.get(currentUser.userId);
        if (!pending || !pending.has(fromUserId)) {
          return;
        }
        pending.delete(fromUserId);
        if (accept && users.has(fromUserId)) {
          addMutualFriendship(currentUser.userId, fromUserId);
        } else {
          saveSocialState();
        }
        sendFriendsSync(currentUser.userId);
        sendFriendsSync(fromUserId);
        return;
      }

      if (msg.type === 'friend:remove') {
        const targetId = typeof msg.targetUserId === 'string' ? msg.targetUserId : '';
        if (!targetId) return;
        removeMutualFriendship(currentUser.userId, targetId);
        sendFriendsSync(currentUser.userId);
        sendFriendsSync(targetId);
        return;
      }

      if (msg.type === 'chat:dm') {
        const recipientId = typeof msg.recipientId === 'string' ? msg.recipientId : '';
        const text = sanitizeMessage(msg.text);
        if (!recipientId || !text) return;

        if (!areFriends(currentUser.userId, recipientId)) {
          sendJson(ws, {
            type: 'chat:error',
            message: 'You can only send private messages to accepted friends.',
          });
          return;
        }

        const entry = {
          id: crypto.randomUUID(),
          senderId: currentUser.userId,
          senderName: currentUser.displayName,
          senderIsOwner: Boolean(currentUser.isOwner),
          senderIsDev: Boolean(currentUser.isDev),
          recipientId,
          text,
          createdAt: Date.now(),
        };
        const key = getThreadKey(currentUser.userId, recipientId);
        if (!dmThreads.has(key)) {
          dmThreads.set(key, []);
        }
        const thread = dmThreads.get(key);
        thread.push(entry);
        if (thread.length > MAX_DM_MESSAGES) {
          thread.shift();
        }
        saveSocialState();

        sendJsonToUser(currentUser.userId, {
          type: 'chat:dm:new',
          friendId: recipientId,
          message: entry,
        });
        if (recipientId !== currentUser.userId) {
          sendJsonToUser(recipientId, {
            type: 'chat:dm:new',
            friendId: currentUser.userId,
            message: entry,
          });
        }
      }
    });

    ws.on('close', () => {
      if (ws.userId) {
        removeUserSocket(ws.userId, ws);
        for (const friendId of friendships.get(ws.userId) || []) {
          sendFriendsSync(friendId);
        }
      }
      broadcastPresence();
    });

    ws.on('error', () => {
      if (ws.userId) {
        removeUserSocket(ws.userId, ws);
      }
      broadcastPresence();
    });

    broadcastPresence();
  });

  const heartbeatInterval = setInterval(() => {
    let terminatedAny = false;
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        if (ws.userId) {
          removeUserSocket(ws.userId, ws);
        }
        ws.terminate();
        terminatedAny = true;
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
    if (terminatedAny) {
      broadcastPresence();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');

  if (!isProd || !fs.existsSync(distIndex)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: __dirname,
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (path.extname(req.path)) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.sendFile(distIndex);
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`The Cove server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
