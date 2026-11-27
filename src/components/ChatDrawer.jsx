import {
  Check,
  Code2,
  Crown,
  MessageSquare,
  Send,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function OwnerTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--accent-text)] uppercase shrink-0">
      <Crown className="h-2.5 w-2.5" aria-hidden="true" />
      <span>Owner</span>
    </span>
  );
}

function DevTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-sky-400 uppercase shrink-0">
      <Code2 className="h-2.5 w-2.5" aria-hidden="true" />
      <span>Dev</span>
    </span>
  );
}

export function ChatDrawer({ isOpen, onClose, social }) {
  const {
    onlineUsers,
    status,
    currentUser,
    ownerStatus,
    publicMessages,
    friends,
    incomingRequests,
    outgoingRequests,
    dmThreads,
    chatError,
    registerAccount,
    loginAccount,
    logoutAccount,
    claimOwner,
    loginOwner,
    logoutOwner,
    setUserDevStatus,
    setUsernameDevStatus,
    renameProfile,
    sendPublicMessage,
    sendFriendRequest,
    sendFriendRequestByUsername,
    respondFriendRequest,
    removeFriend,
    sendDirectMessage,
  } = social;

  const [activeTab, setActiveTab] = useState('public');
  const [selectedFriendId, setSelectedFriendId] = useState(null);
  const [publicDraft, setPublicDraft] = useState('');
  const [dmDraft, setDmDraft] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  const [accountFormOpen, setAccountFormOpen] = useState(false);
  const [accountMode, setAccountMode] = useState('register');
  const [usernameDraft, setUsernameDraft] = useState('');
  const [passwordDraft, setPasswordDraft] = useState('');
  const [accountError, setAccountError] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);

  const [ownerFormOpen, setOwnerFormOpen] = useState(false);
  const [passcodeDraft, setPasscodeDraft] = useState('');
  const [ownerError, setOwnerError] = useState('');
  const [ownerBusy, setOwnerBusy] = useState(false);

  const [friendUsernameDraft, setFriendUsernameDraft] = useState('');
  const [devUsernameDraft, setDevUsernameDraft] = useState('');
  const [devFeedback, setDevFeedback] = useState('');

  const publicEndRef = useRef(null);
  const dmEndRef = useRef(null);

  const friendIdsSet = useMemo(() => new Set(friends.map((f) => f.userId)), [friends]);
  const incomingIdsSet = useMemo(
    () => new Set(incomingRequests.map((r) => r.userId)),
    [incomingRequests]
  );
  const outgoingIdsSet = useMemo(
    () => new Set(outgoingRequests.map((r) => r.userId)),
    [outgoingRequests]
  );

  const activeFriend = useMemo(() => {
    if (!friends.length) return null;
    return friends.find((f) => f.userId === selectedFriendId) || friends[0];
  }, [friends, selectedFriendId]);

  useEffect(() => {
    if (activeFriend && selectedFriendId !== activeFriend.userId) {
      setSelectedFriendId(activeFriend.userId);
    }
  }, [activeFriend, selectedFriendId]);

  useEffect(() => {
    if (isOpen && activeTab === 'public') {
      publicEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, activeTab, publicMessages.length]);

  useEffect(() => {
    if (isOpen && activeTab === 'private' && activeFriend) {
      dmEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, activeTab, activeFriend, dmThreads]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const otherOnlineUsers = onlineUsers.filter(
    (u) => !currentUser || u.userId !== currentUser.userId
  );

  const handleRenameSubmit = (e) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (cleaned.length < 2) return;
    renameProfile(cleaned);
    setEditingName(false);
  };

  const handleAccountSubmit = async (e) => {
    e.preventDefault();
    setAccountError('');
    const uname = usernameDraft.trim();
    if (!uname) {
      setAccountError('Enter a username.');
      return;
    }
    if (!passwordDraft) {
      setAccountError('Enter a password.');
      return;
    }

    setAccountBusy(true);
    const result =
      accountMode === 'register'
        ? await registerAccount(uname, passwordDraft)
        : await loginAccount(uname, passwordDraft);
    setAccountBusy(false);

    if (!result.ok) {
      setAccountError(result.error || 'Authentication failed.');
      return;
    }
    setUsernameDraft('');
    setPasswordDraft('');
    setAccountFormOpen(false);
  };

  const handleOwnerSubmit = async (e) => {
    e.preventDefault();
    setOwnerError('');
    const code = passcodeDraft.trim();
    if (!code) {
      setOwnerError('Enter an owner passcode.');
      return;
    }
    setOwnerBusy(true);
    const result = ownerStatus.canClaim
      ? await claimOwner(code)
      : await loginOwner(code);
    setOwnerBusy(false);

    if (!result.ok) {
      setOwnerError(result.error || 'Verification failed.');
      return;
    }
    setPasscodeDraft('');
    setOwnerFormOpen(false);
  };

  const handleAddFriendByUsername = (e) => {
    e.preventDefault();
    const uname = friendUsernameDraft.trim();
    if (!uname) return;
    if (sendFriendRequestByUsername(uname)) {
      setFriendUsernameDraft('');
    }
  };

  const handleDevByUsername = async (grant) => {
    const uname = devUsernameDraft.trim();
    if (!uname) return;
    setDevFeedback('');
    const res = await setUsernameDevStatus(uname, grant);
    if (!res.ok) {
      setDevFeedback(res.error || 'Failed to update Dev status.');
      return;
    }
    setDevUsernameDraft('');
    setDevFeedback(
      `${res.isDev ? 'Granted' : 'Revoked'} Dev status for @${res.username}.`
    );
  };

  const handleSendPublic = (e) => {
    e.preventDefault();
    const text = publicDraft.trim();
    if (!text) return;
    if (sendPublicMessage(text)) {
      setPublicDraft('');
    }
  };

  const handleSendDm = (e) => {
    e.preventDefault();
    if (!activeFriend) return;
    const text = dmDraft.trim();
    if (!text) return;
    if (sendDirectMessage(activeFriend.userId, text)) {
      setDmDraft('');
    }
  };

  const openPrivateChatWith = (friendId) => {
    setSelectedFriendId(friendId);
    setActiveTab('private');
  };

  const activeDmMessages = activeFriend ? dmThreads[activeFriend.userId] || [] : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Community chat and friends"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-hero)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">
                Arcade Chat
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                <span>{status === 'connected' ? 'Live' : 'Reconnecting'}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono-tabular text-[var(--text-primary)]">{onlineUsers.length}</span>{' '}
                <span>{onlineUsers.length === 1 ? 'player' : 'players'} in chat</span>
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat"
              className="rounded-lg p-2 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5">
            {editingName ? (
              <form onSubmit={handleRenameSubmit} className="flex w-full items-center gap-2">
                <input
                  type="text"
                  maxLength={20}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Enter display name"
                  autoFocus
                  className="min-w-0 flex-1 rounded bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-primary)] border border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className="rounded px-2 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs text-[var(--text-muted)] truncate">
                      <strong className="font-semibold text-[var(--text-primary)]">
                        {currentUser ? currentUser.displayName : 'Connecting…'}
                      </strong>
                      {currentUser?.isAccount && currentUser.username ? (
                        <span className="ml-1 font-mono text-[11px] text-[var(--text-muted)]">
                          @{currentUser.username}
                        </span>
                      ) : currentUser ? (
                        <span className="ml-1 text-[11px] text-[var(--text-muted)]">· Guest</span>
                      ) : null}
                    </span>
                    {currentUser?.isOwner && <OwnerTag />}
                    {currentUser?.isDev && <DevTag />}
                  </div>

                  {currentUser && (
                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setNameDraft(currentUser.displayName);
                          setEditingName(true);
                          setOwnerFormOpen(false);
                          setAccountFormOpen(false);
                        }}
                        className="text-xs font-medium text-[var(--accent-text)] hover:opacity-85 whitespace-nowrap cursor-pointer"
                      >
                        Rename
                      </button>

                      {currentUser.isAccount ? (
                        <button
                          type="button"
                          onClick={() => void logoutAccount()}
                          className="text-xs font-medium text-[var(--text-secondary)] hover:text-red-400 whitespace-nowrap cursor-pointer"
                        >
                          Log Out
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountError('');
                            setOwnerFormOpen(false);
                            setAccountFormOpen((o) => !o);
                          }}
                          className="text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap cursor-pointer"
                        >
                          Account
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {currentUser && !currentUser.isOwner && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span>
                      {currentUser.isAccount
                        ? 'Saved account active'
                        : 'Create an account to save friends & roles'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOwnerError('');
                        setAccountFormOpen(false);
                        setOwnerFormOpen((o) => !o);
                      }}
                      className="font-medium text-[var(--text-secondary)] hover:text-[var(--accent-text)] whitespace-nowrap cursor-pointer"
                    >
                      {ownerStatus.canClaim ? 'Claim Owner' : 'Owner Login'}
                    </button>
                  </div>
                )}

                {currentUser && currentUser.isOwner && !currentUser.isAccount && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span>Owner unlocked on guest session</span>
                    <button
                      type="button"
                      onClick={() => void logoutOwner()}
                      className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                    >
                      Lock Owner
                    </button>
                  </div>
                )}
              </div>
            )}

            {accountFormOpen && !currentUser?.isAccount && (
              <form
                onSubmit={handleAccountSubmit}
                className="mt-2.5 border-t border-[var(--border-subtle)] pt-2.5 space-y-2"
              >
                <div className="flex items-center gap-1 rounded bg-[var(--bg-canvas)] p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('register');
                      setAccountError('');
                    }}
                    className={`flex-1 rounded py-1 text-[11px] font-medium cursor-pointer ${
                      accountMode === 'register'
                        ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('login');
                      setAccountError('');
                    }}
                    className={`flex-1 rounded py-1 text-[11px] font-medium cursor-pointer ${
                      accountMode === 'login'
                        ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Sign In
                  </button>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Just pick a username and password—saves your Owner, Dev status, and friends list.
                </p>
                {accountError && <p className="text-[11px] text-red-400">{accountError}</p>}
                <div className="space-y-1.5">
                  <input
                    type="text"
                    maxLength={20}
                    autoComplete="username"
                    value={usernameDraft}
                    onChange={(e) => setUsernameDraft(e.target.value)}
                    placeholder="Username (3-20 chars)"
                    className="w-full rounded bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] border border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      maxLength={128}
                      autoComplete={accountMode === 'register' ? 'new-password' : 'current-password'}
                      value={passwordDraft}
                      onChange={(e) => setPasswordDraft(e.target.value)}
                      placeholder="Password (min 6 chars)"
                      className="min-w-0 flex-1 rounded bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] border border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={accountBusy}
                      className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {accountBusy
                        ? 'Saving...'
                        : accountMode === 'register'
                        ? 'Create'
                        : 'Sign In'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {ownerFormOpen && !currentUser?.isOwner && (
              <form
                onSubmit={handleOwnerSubmit}
                className="mt-2.5 border-t border-[var(--border-subtle)] pt-2.5 space-y-2"
              >
                <p className="text-[11px] text-[var(--text-muted)]">
                  {ownerStatus.canClaim
                    ? 'Set your private Owner passcode (min 6 chars) so only you can wear the Owner tag.'
                    : 'Enter your Owner passcode to unlock the Owner tag.'}
                </p>
                {ownerError && (
                  <p className="text-[11px] text-red-400">{ownerError}</p>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={passcodeDraft}
                    onChange={(e) => setPasscodeDraft(e.target.value)}
                    placeholder={
                      ownerStatus.canClaim ? 'Choose owner passcode...' : 'Owner passcode...'
                    }
                    className="min-w-0 flex-1 rounded bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] border border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={ownerBusy}
                    className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {ownerBusy ? 'Checking...' : ownerStatus.canClaim ? 'Claim' : 'Verify'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Chat sections"
            className="mt-3 grid grid-cols-3 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'public'}
              onClick={() => setActiveTab('public')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'public'
                  ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Public
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'friends'}
              onClick={() => setActiveTab('friends')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'friends'
                  ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Friends
              {incomingRequests.length > 0 ? ` (${incomingRequests.length})` : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'private'}
              onClick={() => setActiveTab('private')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'private'
                  ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Private
            </button>
          </div>

          {chatError && (
            <p className="mt-2.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {chatError}
            </p>
          )}
        </div>

        {activeTab === 'public' && (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {publicMessages.length === 0 ? (
                <div className="py-12 text-center">
                  <MessageSquare
                    className="mx-auto h-7 w-7 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">Public Channel</p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Everyone on the site shares this channel. Say hello!
                  </p>
                </div>
              ) : (
                publicMessages.map((msg) => {
                  const isOwn = currentUser && msg.senderId === currentUser.userId;
                  const isFriend = friendIdsSet.has(msg.senderId);
                  const isOutgoing = outgoingIdsSet.has(msg.senderId);
                  const isIncoming = incomingIdsSet.has(msg.senderId);
                  const senderOnline = onlineUsers.some((u) => u.userId === msg.senderId);

                  return (
                    <div
                      key={msg.id}
                      className={`rounded-lg border px-3.5 py-2.5 ${
                        isOwn
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-[var(--text-primary)] truncate">
                            {msg.senderName}
                            {isOwn ? ' (You)' : ''}
                          </span>
                          {msg.senderIsOwner && <OwnerTag />}
                          {msg.senderIsDev && <DevTag />}
                          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] shrink-0">
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>

                        {!isOwn && (
                          <div className="shrink-0">
                            {isFriend ? (
                              <button
                                type="button"
                                onClick={() => openPrivateChatWith(msg.senderId)}
                                className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                              >
                                Message
                              </button>
                            ) : isIncoming ? (
                              <button
                                type="button"
                                onClick={() => respondFriendRequest(msg.senderId, true)}
                                className="text-[11px] font-medium text-[var(--accent-text)] hover:opacity-85 cursor-pointer"
                              >
                                Accept Request
                              </button>
                            ) : isOutgoing ? (
                              <span className="text-[11px] text-[var(--text-muted)]">Request Sent</span>
                            ) : senderOnline || msg.senderUsername ? (
                              <button
                                type="button"
                                onClick={() => sendFriendRequest(msg.senderId)}
                                className="text-[11px] font-medium text-[var(--accent-text)] hover:opacity-85 cursor-pointer"
                              >
                                Add Friend
                              </button>
                            ) : null}
                          </div>
                        )}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)] break-words">
                        {msg.text}
                      </p>
                    </div>
                  );
                })
              )}
              <div ref={publicEndRef} />
            </div>

            <form
              onSubmit={handleSendPublic}
              className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={500}
                value={publicDraft}
                onChange={(e) => setPublicDraft(e.target.value)}
                placeholder="Message everyone..."
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!publicDraft.trim() || status !== 'connected'}
                aria-label="Send public message"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--accent-on)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Send</span>
              </button>
            </form>
          </>
        )}

        {activeTab === 'friends' && (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
            <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2">
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">Add Friend by Username</h3>
              <form onSubmit={handleAddFriendByUsername} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={20}
                  value={friendUsernameDraft}
                  onChange={(e) => setFriendUsernameDraft(e.target.value)}
                  placeholder="Enter saved username..."
                  className="min-w-0 flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!friendUsernameDraft.trim() || status !== 'connected'}
                  className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send Request</span>
                </button>
              </form>
            </section>

            {currentUser?.isOwner && (
              <section className="rounded-lg border border-sky-500/30 bg-[var(--bg-surface)] p-3 space-y-2">
                <h3 className="text-xs font-semibold text-sky-400">
                  Manage Dev Status by Username
                </h3>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={devUsernameDraft}
                    onChange={(e) => setDevUsernameDraft(e.target.value)}
                    placeholder="Account username..."
                    className="min-w-0 flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!devUsernameDraft.trim()}
                    onClick={() => void handleDevByUsername(true)}
                    className="rounded-md bg-sky-500/20 border border-sky-500/40 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/30 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Grant Dev
                  </button>
                  <button
                    type="button"
                    disabled={!devUsernameDraft.trim()}
                    onClick={() => void handleDevByUsername(false)}
                    className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
                {devFeedback && <p className="text-[11px] text-sky-400">{devFeedback}</p>}
              </section>
            )}

            {incomingRequests.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold text-[var(--accent-text)]">
                  Friend Requests ({incomingRequests.length})
                </h3>
                <div className="mt-2 space-y-2">
                  {incomingRequests.map((req) => (
                    <div
                      key={req.userId}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--accent-border)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {req.displayName}
                          {req.username && req.username !== req.displayName ? (
                            <span className="ml-1 font-mono text-[11px] text-[var(--text-muted)]">
                              @{req.username}
                            </span>
                          ) : null}
                        </span>
                        {req.isOwner && <OwnerTag />}
                        {req.isDev && <DevTag />}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req.userId, true)}
                          className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req.userId, false)}
                          className="rounded-md border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                Your Friends ({friends.length})
              </h3>
              {friends.length === 0 ? (
                <p className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
                  No friends added yet. Enter a friend&apos;s username above, or add someone online below or from Public chat.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {friends.map((friend) => (
                    <div
                      key={friend.userId}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {friend.displayName}
                            {friend.username && friend.username !== friend.displayName ? (
                              <span className="ml-1 font-mono text-[11px] font-normal text-[var(--text-muted)]">
                                @{friend.username}
                              </span>
                            ) : null}
                          </p>
                          {friend.isOwner && <OwnerTag />}
                          {friend.isDev && <DevTag />}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {friend.online ? 'Online' : 'Offline'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {currentUser?.isOwner && (
                          <button
                            type="button"
                            onClick={() => void setUserDevStatus(friend.userId, !friend.isDev)}
                            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              friend.isDev
                                ? 'border-sky-500/40 bg-sky-500/15 text-sky-400 hover:bg-sky-500/25'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {friend.isDev ? 'Revoke Dev' : 'Grant Dev'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openPrivateChatWith(friend.userId)}
                          className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] cursor-pointer"
                        >
                          Private Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFriend(friend.userId)}
                          className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:border-red-500/40 hover:text-red-400 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                People Online Now ({otherOnlineUsers.length})
              </h3>
              {otherOnlineUsers.length === 0 ? (
                <div className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center">
                  <Users className="mx-auto h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
                  <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                    No other players are connected right now. You can still send a friend request by username above.
                  </p>
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  {otherOnlineUsers.map((person) => {
                    const isFriend = friendIdsSet.has(person.userId);
                    const isOutgoing = outgoingIdsSet.has(person.userId);
                    const isIncoming = incomingIdsSet.has(person.userId);

                    return (
                      <div
                        key={person.userId}
                        className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {person.displayName}
                              {person.username && person.username !== person.displayName ? (
                                <span className="ml-1 font-mono text-[11px] font-normal text-[var(--text-muted)]">
                                  @{person.username}
                                </span>
                              ) : null}
                            </p>
                            {person.isOwner && <OwnerTag />}
                            {person.isDev && <DevTag />}
                          </div>
                          <p className="text-xs text-emerald-400">Online</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {currentUser?.isOwner && (
                            <button
                              type="button"
                              onClick={() => void setUserDevStatus(person.userId, !person.isDev)}
                              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                person.isDev
                                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-400 hover:bg-sky-500/25'
                                  : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                              }`}
                            >
                              {person.isDev ? 'Revoke Dev' : 'Grant Dev'}
                            </button>
                          )}

                          {isFriend ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Friends</span>
                            </span>
                          ) : isIncoming ? (
                            <button
                              type="button"
                              onClick={() => respondFriendRequest(person.userId, true)}
                              className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] cursor-pointer"
                            >
                              Accept
                            </button>
                          ) : isOutgoing ? (
                            <span className="text-xs text-[var(--text-muted)]">Request Sent</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => sendFriendRequest(person.userId)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                            >
                              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Add Friend</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'private' && (
          <>
            {friends.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <Users className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
                <p className="mt-3 font-display text-base font-semibold text-[var(--text-primary)]">
                  Friends-Only Private Chat
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
                  You can only send private messages to players you are friends with. Add someone from the Friends or Public tab first.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('friends')}
                  className="mt-4 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  Find Friends
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
                  {friends.map((f) => (
                    <button
                      key={f.userId}
                      type="button"
                      onClick={() => setSelectedFriendId(f.userId)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        activeFriend?.userId === f.userId
                          ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-hero)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{f.displayName}</span>
                      {f.isOwner && <span>· Owner</span>}
                      {f.isDev && <span>· Dev</span>}
                      {f.online ? <span>· On</span> : null}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                  {activeDmMessages.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-sm font-medium text-[var(--text-secondary)]">
                        Private chat with {activeFriend?.displayName}
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Only you and {activeFriend?.displayName} can see these messages.
                      </p>
                    </div>
                  ) : (
                    activeDmMessages.map((msg) => {
                      const isOwn = currentUser && msg.senderId === currentUser.userId;
                      return (
                        <div
                          key={msg.id}
                          className={`rounded-lg border px-3.5 py-2.5 ${
                            isOwn
                              ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-semibold text-[var(--text-primary)] truncate">
                                {msg.senderName}
                                {isOwn ? ' (You)' : ''}
                              </span>
                              {msg.senderIsOwner && <OwnerTag />}
                              {msg.senderIsDev && <DevTag />}
                            </div>
                            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                              {formatTime(msg.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)] break-words">
                            {msg.text}
                          </p>
                        </div>
                      );
                    })
                  )}
                  <div ref={dmEndRef} />
                </div>

                <form
                  onSubmit={handleSendDm}
                  className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={500}
                    value={dmDraft}
                    onChange={(e) => setDmDraft(e.target.value)}
                    placeholder={`Message ${activeFriend?.displayName}...`}
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!dmDraft.trim() || status !== 'connected'}
                    aria-label="Send private message"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--accent-on)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
