import { useCallback, useEffect, useRef, useState } from 'react';

function appendUniqueMessage(list, message) {
  if (list.some((m) => m.id === message.id)) return list;
  return [...list, message];
}

export function useLiveSocial() {
  const [onlineCount, setOnlineCount] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [status, setStatus] = useState('connecting');
  const [currentUser, setCurrentUser] = useState(null);
  const [ownerStatus, setOwnerStatus] = useState({ configured: true, canClaim: false });
  const [publicMessages, setPublicMessages] = useState([]);
  const [friends, setFriends] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [dmThreads, setDmThreads] = useState({});
  const [syncedGames, setSyncedGames] = useState(null);
  const [chatError, setChatError] = useState('');

  const wsRef = useRef(null);
  const sessionRef = useRef({ userId: null, token: null });

  const sendEvent = useCallback((payload) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    let reconnectTimer = null;
    let unmounted = false;
    let attempt = 0;

    async function checkBackendAndConnect() {
      let hasBackend = false;
      try {
        const [presenceRes, ownerRes] = await Promise.all([
          fetch('./api/presence'),
          fetch('./api/owner/status'),
        ]);
        if (presenceRes.ok && (presenceRes.headers.get('content-type') || '').includes('application/json')) {
          const data = await presenceRes.json();
          hasBackend = true;
          if (!unmounted && typeof data?.count === 'number') {
            setOnlineCount((prev) => (prev === null ? Math.max(1, data.count) : prev));
          }
        }
        if (ownerRes.ok && (ownerRes.headers.get('content-type') || '').includes('application/json')) {
          const oData = await ownerRes.json();
          if (!unmounted && typeof oData?.canClaim === 'boolean') {
            setOwnerStatus(oData);
          }
        }
      } catch {
        // Ignore transient HTTP fallback errors or static-only hosts
      }
      return hasBackend;
    }

    async function restoreCookieSession() {
      try {
        const res = await fetch('./api/auth/me', {
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
        if (!res.ok || !(res.headers.get('content-type') || '').includes('application/json')) return;
        const data = await res.json();
        if (!unmounted && data?.authenticated && data?.user?.userId && data?.token) {
          sessionRef.current = {
            userId: data.user.userId,
            token: data.token,
          };
          setCurrentUser(data.user);
        }
      } catch {
        // Continue as guest if session check fails
      }
    }

    function connect() {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/presence`;

      let ws;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      wsRef.current = ws;

      ws.addEventListener('open', () => {
        if (unmounted) return;
        attempt = 0;
        setStatus('connected');
        ws.send(
          JSON.stringify({
            type: 'session:init',
            userId: sessionRef.current.userId,
            token: sessionRef.current.token,
          })
        );
      });

      ws.addEventListener('message', (event) => {
        if (unmounted) return;
        let msg;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        switch (msg.type) {
          case 'presence:count':
            if (typeof msg.count === 'number') setOnlineCount(msg.count);
            if (Array.isArray(msg.onlineUsers)) setOnlineUsers(msg.onlineUsers);
            break;

          case 'session:welcome':
            sessionRef.current = {
              userId: msg.user?.userId || null,
              token: msg.token || null,
            };
            setCurrentUser(msg.user || null);
            if (msg.ownerStatus) setOwnerStatus(msg.ownerStatus);
            if (Array.isArray(msg.publicMessages)) setPublicMessages(msg.publicMessages);
            if (Array.isArray(msg.friends)) setFriends(msg.friends);
            if (Array.isArray(msg.incomingRequests)) setIncomingRequests(msg.incomingRequests);
            if (Array.isArray(msg.outgoingRequests)) setOutgoingRequests(msg.outgoingRequests);
            if (msg.dmThreads && typeof msg.dmThreads === 'object') setDmThreads(msg.dmThreads);
            break;

          case 'owner:status':
            setOwnerStatus({
              configured: Boolean(msg.configured),
              canClaim: Boolean(msg.canClaim),
            });
            break;

          case 'profile:updated':
            if (msg.user) setCurrentUser(msg.user);
            break;

          case 'games:updated':
            if (Array.isArray(msg.games)) setSyncedGames(msg.games);
            break;

          case 'chat:public:new':
            if (msg.message) {
              setPublicMessages((prev) => appendUniqueMessage(prev, msg.message));
            }
            break;

          case 'friends:state':
            if (Array.isArray(msg.friends)) setFriends(msg.friends);
            if (Array.isArray(msg.incomingRequests)) setIncomingRequests(msg.incomingRequests);
            if (Array.isArray(msg.outgoingRequests)) setOutgoingRequests(msg.outgoingRequests);
            if (msg.dmThreads && typeof msg.dmThreads === 'object') setDmThreads(msg.dmThreads);
            break;

          case 'chat:dm:new':
            if (msg.friendId && msg.message) {
              setDmThreads((prev) => ({
                ...prev,
                [msg.friendId]: appendUniqueMessage(prev[msg.friendId] || [], msg.message),
              }));
            }
            break;

          case 'chat:error':
            if (typeof msg.message === 'string') {
              setChatError(msg.message);
              window.setTimeout(() => setChatError(''), 3500);
            }
            break;

          default:
            break;
        }
      });

      ws.addEventListener('close', () => {
        if (unmounted) return;
        setStatus('reconnecting');
        scheduleReconnect();
      });

      ws.addEventListener('error', () => {
        ws.close();
      });
    }

    function scheduleReconnect() {
      if (unmounted) return;
      clearTimeout(reconnectTimer);
      const delay = Math.min(10000, 1000 * Math.pow(1.6, attempt));
      attempt += 1;
      reconnectTimer = window.setTimeout(connect, delay);
    }

    void (async () => {
      const hasBackend = await checkBackendAndConnect();
      if (unmounted) return;
      if (!hasBackend) {
        setStatus('offline');
        setOnlineCount(1);
        return;
      }
      await restoreCookieSession();
      connect();
    })();

    return () => {
      unmounted = true;
      clearTimeout(reconnectTimer);
      const ws = wsRef.current;
      if (ws && ws.readyState <= WebSocket.OPEN) {
        ws.close();
      }
    };
  }, []);

  const getAuthHeaders = () => {
    const { userId, token } = sessionRef.current;
    if (!userId || !token) return null;
    return {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Authorization: `Bearer ${userId}.${token}`,
    };
  };

  const registerAccount = useCallback(
    async (username, password) => {
      const headers = getAuthHeaders() || {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: data.error || 'Could not create account.' };
        if (data.user?.userId && data.token) {
          sessionRef.current = { userId: data.user.userId, token: data.token };
          setCurrentUser(data.user);
          sendEvent({
            type: 'session:init',
            userId: data.user.userId,
            token: data.token,
          });
        }
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: 'Network error. Please try again.' };
      }
    },
    [sendEvent]
  );

  const loginAccount = useCallback(
    async (username, password) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: data.error || 'Invalid username or password.' };
        if (data.user?.userId && data.token) {
          sessionRef.current = { userId: data.user.userId, token: data.token };
          setCurrentUser(data.user);
          sendEvent({
            type: 'session:init',
            userId: data.user.userId,
            token: data.token,
          });
        }
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: 'Network error. Please try again.' };
      }
    },
    [sendEvent]
  );

  const logoutAccount = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
    } catch {
      // Proceed resetting local session state even if network errors
    }
    sessionRef.current = { userId: null, token: null };
    setFriends([]);
    setIncomingRequests([]);
    setOutgoingRequests([]);
    setDmThreads({});
    sendEvent({ type: 'session:init' });
  }, [sendEvent]);

  const claimOwner = useCallback(async (passcode) => {
    const headers = getAuthHeaders();
    if (!headers) return { ok: false, error: 'Chat session not ready.' };
    try {
      const res = await fetch('/api/owner/claim', {
        method: 'POST',
        headers,
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data.error || 'Could not claim owner passcode.' };
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error. Please try again.' };
    }
  }, []);

  const loginOwner = useCallback(async (passcode) => {
    const headers = getAuthHeaders();
    if (!headers) return { ok: false, error: 'Chat session not ready.' };
    try {
      const res = await fetch('/api/owner/login', {
        method: 'POST',
        headers,
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data.error || 'Incorrect owner passcode.' };
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error. Please try again.' };
    }
  }, []);

  const logoutOwner = useCallback(async () => {
    const headers = getAuthHeaders();
    if (!headers) return;
    try {
      await fetch('/api/owner/logout', { method: 'POST', headers });
    } catch {
      // Ignore transient network errors on logout
    }
  }, []);

  const setUserDevStatus = useCallback(async (targetUserId, isDev) => {
    const headers = getAuthHeaders();
    if (!headers) return { ok: false, error: 'Chat session not ready.' };
    try {
      const res = await fetch('/api/owner/dev', {
        method: 'POST',
        headers,
        body: JSON.stringify({ targetUserId, isDev }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data.error || 'Failed to update Dev status.' };
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error. Please try again.' };
    }
  }, []);

  const setUsernameDevStatus = useCallback(async (targetUsername, isDev) => {
    const headers = getAuthHeaders();
    if (!headers) return { ok: false, error: 'Chat session not ready.' };
    try {
      const res = await fetch('/api/owner/dev', {
        method: 'POST',
        headers,
        body: JSON.stringify({ targetUsername, isDev }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data.error || 'Failed to update Dev status.' };
      return { ok: true, username: data.username, isDev: data.isDev };
    } catch {
      return { ok: false, error: 'Network error. Please try again.' };
    }
  }, []);

  const addOwnerGame = useCallback(async (gamePayload) => {
    const headers = getAuthHeaders();
    if (!headers) return { ok: false, error: 'Chat session not ready.' };
    try {
      const res = await fetch('/api/games', {
        method: 'POST',
        headers,
        body: JSON.stringify(gamePayload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data.error || 'Failed to add game.' };
      return { ok: true, game: data.game, games: data.games };
    } catch {
      return { ok: false, error: 'Network error. Please try again.' };
    }
  }, []);

  const deleteOwnerGame = useCallback(async (gameId) => {
    const headers = getAuthHeaders();
    if (!headers) return { ok: false, error: 'Chat session not ready.' };
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(gameId)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data.error || 'Failed to delete game.' };
      return { ok: true, games: data.games };
    } catch {
      return { ok: false, error: 'Network error. Please try again.' };
    }
  }, []);

  const renameProfile = useCallback(
    (displayName) => sendEvent({ type: 'profile:rename', displayName }),
    [sendEvent]
  );

  const sendPublicMessage = useCallback(
    (text) => sendEvent({ type: 'chat:public', text }),
    [sendEvent]
  );

  const sendFriendRequest = useCallback(
    (targetUserId) => sendEvent({ type: 'friend:request', targetUserId }),
    [sendEvent]
  );

  const sendFriendRequestByUsername = useCallback(
    (username) => sendEvent({ type: 'friend:request-username', username }),
    [sendEvent]
  );

  const respondFriendRequest = useCallback(
    (fromUserId, accept) => sendEvent({ type: 'friend:respond', fromUserId, accept }),
    [sendEvent]
  );

  const removeFriend = useCallback(
    (targetUserId) => sendEvent({ type: 'friend:remove', targetUserId }),
    [sendEvent]
  );

  const sendDirectMessage = useCallback(
    (recipientId, text) => sendEvent({ type: 'chat:dm', recipientId, text }),
    [sendEvent]
  );

  return {
    onlineCount,
    onlineUsers,
    status,
    currentUser,
    ownerStatus,
    publicMessages,
    friends,
    incomingRequests,
    outgoingRequests,
    dmThreads,
    syncedGames,
    chatError,
    registerAccount,
    loginAccount,
    logoutAccount,
    claimOwner,
    loginOwner,
    logoutOwner,
    setUserDevStatus,
    setUsernameDevStatus,
    addOwnerGame,
    deleteOwnerGame,
    renameProfile,
    sendPublicMessage,
    sendFriendRequest,
    sendFriendRequestByUsername,
    respondFriendRequest,
    removeFriend,
    sendDirectMessage,
  };
}
