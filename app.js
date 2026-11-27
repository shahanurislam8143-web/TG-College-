// app.js — TG College Main Social Network Client (Pure Vanilla ES Modules)

import {
  auth,
  db,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  serverTimestamp,
  increment,
  arrayUnion,
  arrayRemove,
  compressImageFile,
  uploadFileWithProgress
} from './firebase.js';
import {
  ASSET_IMAGES,
  BANGLADESH_COLLEGES,
  SEED_WELCOME,
  SEED_BRANDING,
  SEED_USERS,
  SEED_POSTS,
  SEED_COMMENTS,
  SEED_TEACHERS,
  SEED_NOTICES,
  SEED_CLASS_ROUTINES,
  SEED_EXAM_ROUTINES,
  escapeHtml,
  sanitizeUrl,
  getInitials,
  filterColleges,
  validateRegistration,
  validateMediaMetadata,
  validatePostInput,
  buildConversationId,
  buildFriendRequestId,
  canModerate,
  canEditResource,
  formatRelativeTime,
  sortPostsTrending
} from './utils.js';
import {
  renderAdminView,
  handleAdminFormSubmit,
  handleAdminAction,
  fetchActivityLogs
} from './admin.js';

const PAGE_SIZE = 6;

const state = {
  route: 'feed', // feed | explore | colleges | friends | messages | notifications | profile | admin
  showWelcome: true,
  welcomeDismissed: false,
  theme: localStorage.getItem('tgc_theme') || 'light',
  loadingFeed: true,
  loadingMore: false,
  firebaseConnected: true,
  currentUser: null,
  authError: '',
  selectedProfileUid: null,
  profileTab: 'posts',
  selectedCollegeId: null,
  collegeSubPage: 'info', // info | admission | notices | class-routine | exam-routine | teachers
  collegeSearch: '',
  collegeDivision: 'All',
  exploreQuery: '',
  exploreTab: 'trending', // trending | students | colleges | posts
  welcome: { ...SEED_WELCOME },
  branding: { ...SEED_BRANDING },
  colleges: [...BANGLADESH_COLLEGES],
  users: [...SEED_USERS],
  posts: [...SEED_POSTS],
  comments: [...SEED_COMMENTS],
  teachers: [...SEED_TEACHERS],
  notices: [...SEED_NOTICES],
  classRoutines: [...SEED_CLASS_ROUTINES],
  examRoutines: [...SEED_EXAM_ROUTINES],
  friendRequests: [],
  conversations: [],
  activeConvId: null,
  activeMessages: [],
  notifications: [],
  reports: [],
  activityLogs: [],
  openCommentsForPost: {},
  replyTarget: null, // { postId, commentId, authorName }
  pendingMedia: [], // [{ file, previewUrl, type }]
  uploadProgress: 0,
  lastPostCursor: null,
  hasMorePosts: false,
  adminSection: 'overview',
  adminSearch: '',
  modal: null // { type, payload }
};

let unsubNotifications = null;
let unsubFriendRequests = null;
let unsubConversations = null;
let unsubMessages = null;

// ---------- Helpers ----------

function toast(message, variant = 'info') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${variant === 'error' ? 'is-error' : variant === 'success' ? 'is-success' : ''}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

function applyTheme() {
  const isDark = state.theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  document.documentElement.classList.toggle('dark', isDark);
  localStorage.setItem('tgc_theme', state.theme);
}

function applyBranding() {
  if (state.branding.siteName) {
    document.title = `${state.branding.siteName} — ${state.branding.tagline || 'Bangladesh Student Social Network'}`;
  }
  if (state.branding.primaryColor) {
    document.documentElement.style.setProperty('--accent', state.branding.primaryColor);
  }
}

function isAdminPath() {
  return window.location.pathname === '/admin' || window.location.hash === '#/admin';
}

function navigate(nextRoute, options = {}) {
  state.route = nextRoute;
  if (nextRoute === 'admin') {
    if (window.location.protocol.startsWith('http') && !window.location.pathname.endsWith('.html')) {
      try {
        history.pushState({}, '', '/admin');
      } catch {
        window.location.hash = '#/admin';
      }
    } else {
      window.location.hash = '#/admin';
    }
    loadAdminCollections();
  } else if (isAdminPath()) {
    try {
      history.pushState({}, '', '/');
    } catch {
      window.location.hash = '';
    }
  }

  if (options.profileUid) state.selectedProfileUid = options.profileUid;
  if (options.collegeId) {
    state.selectedCollegeId = options.collegeId;
    state.collegeSubPage = options.subPage || 'info';
  }
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderAvatar(userOrName, photoUrl, sizeClass = '') {
  const name = typeof userOrName === 'string' ? userOrName : userOrName?.fullName || 'Student';
  const url = sanitizeUrl(photoUrl ?? userOrName?.photoURL ?? '');
  const initials = escapeHtml(getInitials(name));
  if (url) {
    return `
      <span class="avatar ${sizeClass}">
        <img src="${escapeHtml(url)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer" loading="lazy"
          onerror="this.style.display='none';this.parentElement.textContent='${initials}'" />
      </span>
    `;
  }
  return `<span class="avatar ${sizeClass}" aria-hidden="true">${initials}</span>`;
}

function renderVerifiedBadge(verified) {
  if (!verified) return '';
  return `
    <span class="verified-icon" title="Verified Student" aria-label="Verified Student">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2l2.9 2.3 3.7-.3 1.2 3.5 3.1 2-1.2 3.5 1.2 3.5-3.1 2-1.2 3.5-3.7-.3L12 22l-2.9-2.3-3.7.3-1.2-3.5-3.1-2 1.2-3.5-1.2-3.5 3.1-2 1.2-3.5 3.7.3L12 2zm-1.1 13.4l5.2-5.2-1.4-1.4-3.8 3.8-1.9-1.9-1.4 1.4 3.3 3.3z"/>
      </svg>
    </span>
  `;
}

function getUserById(uid) {
  return state.users.find((u) => u.uid === uid) || null;
}

function getTimestampMs(ts) {
  if (!ts) return Date.now();
  if (typeof ts === 'number') return ts;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts.seconds) return ts.seconds * 1000;
  return Date.now();
}

// ---------- Firebase Data Loading & Realtime Listeners ----------

async function loadInitialPublicData() {
  state.loadingFeed = true;
  render();

  try {
    const [welcomeSnap, brandSnap, collegesSnap, postsSnap, commentsSnap, usersSnap, teachersSnap, noticesSnap, crSnap, erSnap] =
      await Promise.all([
        getDoc(doc(db, 'settings', 'welcome_screen')).catch(() => null),
        getDoc(doc(db, 'settings', 'branding')).catch(() => null),
        getDocs(collection(db, 'colleges')).catch(() => null),
        getDocs(query(collection(db, 'posts'), orderBy('createdAtMs', 'desc'), limit(PAGE_SIZE))).catch(() => null),
        getDocs(query(collection(db, 'comments'), orderBy('createdAtMs', 'asc'), limit(120))).catch(() => null),
        getDocs(query(collection(db, 'users'), limit(60))).catch(() => null),
        getDocs(collection(db, 'teachers')).catch(() => null),
        getDocs(collection(db, 'notices')).catch(() => null),
        getDocs(collection(db, 'classRoutines')).catch(() => null),
        getDocs(collection(db, 'examRoutines')).catch(() => null)
      ]);

    if (welcomeSnap && welcomeSnap.exists()) {
      state.welcome = { ...SEED_WELCOME, ...welcomeSnap.data() };
    }
    if (brandSnap && brandSnap.exists()) {
      state.branding = { ...SEED_BRANDING, ...brandSnap.data() };
    }
    if (collegesSnap && !collegesSnap.empty) {
      const liveColleges = collegesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const map = new Map(BANGLADESH_COLLEGES.map((c) => [c.id, c]));
      liveColleges.forEach((c) => map.set(c.id, c));
      state.colleges = Array.from(map.values());
    }
    if (postsSnap && !postsSnap.empty) {
      state.posts = postsSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAtMs: d.data().createdAtMs || getTimestampMs(d.data().createdAt)
      }));
      state.lastPostCursor = postsSnap.docs[postsSnap.docs.length - 1];
      state.hasMorePosts = postsSnap.docs.length === PAGE_SIZE;
    } else {
      state.hasMorePosts = false;
    }
    if (commentsSnap && !commentsSnap.empty) {
      state.comments = commentsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    if (usersSnap && !usersSnap.empty) {
      const liveUsers = usersSnap.docs.map((d) => ({ uid: d.id, ...d.data() }));
      const uMap = new Map(SEED_USERS.map((u) => [u.uid, u]));
      liveUsers.forEach((u) => uMap.set(u.uid, u));
      state.users = Array.from(uMap.values());
    }
    if (teachersSnap && !teachersSnap.empty) {
      state.teachers = teachersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    if (noticesSnap && !noticesSnap.empty) {
      state.notices = noticesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    if (crSnap && !crSnap.empty) {
      state.classRoutines = crSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    if (erSnap && !erSnap.empty) {
      state.examRoutines = erSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }

    applyBranding();
  } catch (err) {
    console.warn('Firestore public load fallback:', err?.message || err);
    state.firebaseConnected = false;
  } finally {
    state.loadingFeed = false;
    render();
  }
}

async function loadMorePosts() {
  if (!state.lastPostCursor || state.loadingMore) return;
  state.loadingMore = true;
  render();
  try {
    const snap = await getDocs(
      query(collection(db, 'posts'), orderBy('createdAtMs', 'desc'), startAfter(state.lastPostCursor), limit(PAGE_SIZE))
    );
    const next = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const existingIds = new Set(state.posts.map((p) => p.id));
    next.forEach((p) => {
      if (!existingIds.has(p.id)) state.posts.push(p);
    });
    state.lastPostCursor = snap.docs[snap.docs.length - 1] || null;
    state.hasMorePosts = snap.docs.length === PAGE_SIZE;
  } catch (err) {
    toast(err?.message || 'Unable to load older posts.', 'error');
  } finally {
    state.loadingMore = false;
    render();
  }
}

async function loadAdminCollections() {
  if (!state.currentUser || !canModerate(state.currentUser.role)) return;
  try {
    const [usersSnap, reportsSnap, logs] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(150))).catch(() => null),
      getDocs(query(collection(db, 'reports'), orderBy('createdAtMs', 'desc'), limit(60))).catch(() => null),
      fetchActivityLogs().catch(() => [])
    ]);
    if (usersSnap && !usersSnap.empty) {
      state.users = usersSnap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    }
    if (reportsSnap) {
      state.reports = reportsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    state.activityLogs = logs;
    render();
  } catch (err) {
    console.warn('Admin data load warning:', err?.message || err);
  }
}

function cleanupUserListeners() {
  if (unsubNotifications) {
    unsubNotifications();
    unsubNotifications = null;
  }
  if (unsubFriendRequests) {
    unsubFriendRequests();
    unsubFriendRequests = null;
  }
  if (unsubConversations) {
    unsubConversations();
    unsubConversations = null;
  }
  if (unsubMessages) {
    unsubMessages();
    unsubMessages = null;
  }
}

function startUserListeners(uid) {
  cleanupUserListeners();
  if (!uid) return;

  try {
    const nq = query(collection(db, 'notifications'), where('toUid', '==', uid), limit(30));
    unsubNotifications = onSnapshot(
      nq,
      (snap) => {
        state.notifications = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        render();
      },
      () => {}
    );

    const rqIn = query(collection(db, 'friendRequests'), where('toUid', '==', uid));
    const rqOut = query(collection(db, 'friendRequests'), where('fromUid', '==', uid));
    let incoming = [];
    let outgoing = [];
    const syncReqs = () => {
      const merged = new Map();
      [...incoming, ...outgoing].forEach((r) => merged.set(r.id, r));
      state.friendRequests = Array.from(merged.values());
      render();
    };
    const u1 = onSnapshot(rqIn, (s) => {
      incoming = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      syncReqs();
    }, () => {});
    const u2 = onSnapshot(rqOut, (s) => {
      outgoing = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      syncReqs();
    }, () => {});
    unsubFriendRequests = () => {
      u1();
      u2();
    };

    const cq = query(collection(db, 'conversations'), where('participants', 'array-contains', uid));
    unsubConversations = onSnapshot(
      cq,
      (snap) => {
        state.conversations = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
        render();
      },
      () => {}
    );
  } catch (err) {
    console.warn('Listener setup skipped:', err?.message || err);
  }
}

function subscribeToConversationMessages(convId) {
  if (unsubMessages) {
    unsubMessages();
    unsubMessages = null;
  }
  state.activeConvId = convId;
  state.activeMessages = [];
  if (!convId) {
    render();
    return;
  }
  const mq = query(collection(db, 'conversations', convId, 'messages'), orderBy('createdAtMs', 'asc'), limit(80));
  unsubMessages = onSnapshot(
    mq,
    (snap) => {
      state.activeMessages = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      // Mark incoming messages as read
      if (state.currentUser) {
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.senderId !== state.currentUser.uid && !(data.readBy || []).includes(state.currentUser.uid)) {
            updateDoc(doc(db, 'conversations', convId, 'messages', d.id), {
              readBy: arrayUnion(state.currentUser.uid),
              seen: true
            }).catch(() => {});
          }
        });
      }
      render();
      const box = document.getElementById('chat-messages-box');
      if (box) box.scrollTop = box.scrollHeight;
    },
    () => {}
  );
}

// ---------- Auth State Sync ----------

onAuthStateChanged(auth, async (fbUser) => {
  if (!fbUser) {
    cleanupUserListeners();
    state.currentUser = null;
    state.friendRequests = [];
    state.conversations = [];
    state.notifications = [];
    render();
    return;
  }

  try {
    const userRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);
    let profile = snap.exists() ? { uid: fbUser.uid, ...snap.data() } : null;

    if (!profile) {
      profile = {
        uid: fbUser.uid,
        fullName: fbUser.displayName || 'TG College Student',
        email: fbUser.email || '',
        role: 'student',
        verified: false,
        status: 'active',
        collegeId: 'dhaka-college',
        collegeName: 'Dhaka College',
        department: 'Science',
        academicYear: 'HSC 1st Year',
        studentId: '',
        bio: '',
        photoURL: fbUser.photoURL || '',
        coverURL: '',
        privacyProfile: 'public',
        privacyFriends: 'public',
        onlineStatus: true,
        friends: []
      };
    } else {
      await updateDoc(userRef, { onlineStatus: true, lastSeen: serverTimestamp() }).catch(() => {});
    }

    if (profile.status === 'banned') {
      toast('Your account has been banned by an administrator.', 'error');
      await signOut(auth);
      return;
    }

    state.currentUser = profile;
    const idx = state.users.findIndex((u) => u.uid === profile.uid);
    if (idx >= 0) state.users[idx] = profile;
    else state.users.unshift(profile);

    startUserListeners(profile.uid);
    if (state.route === 'admin' && canModerate(profile.role)) {
      loadAdminCollections();
    }
    render();
  } catch (err) {
    console.warn('Profile sync error:', err?.message || err);
  }
});

// ---------- Rendering: Welcome Screen ----------

function renderWelcomeScreen() {
  const w = state.welcome;
  const fbHref = sanitizeUrl(w.facebookUrl) || 'https://www.facebook.com/';
  return `
    <section class="welcome-overlay" data-testid="welcome-screen" aria-label="Welcome to TG College">
      <div class="welcome-card">
        <div class="welcome-cover">
          <img src="${escapeHtml(ASSET_IMAGES.campusBanner)}" alt="Bangladesh college campus" referrerpolicy="no-referrer"
            onerror="this.style.display='none'" />
          <div class="welcome-cover-scrim"></div>
        </div>
        <div class="welcome-body">
          <div class="welcome-profile-row">
            <div class="welcome-avatar-wrap">
              <img src="${escapeHtml(sanitizeUrl(w.adminPhoto) || ASSET_IMAGES.adminAvatar)}" alt="${escapeHtml(w.adminName)}" referrerpolicy="no-referrer"
                onerror="this.src='';this.alt='Admin';this.style.display='none'" />
            </div>
            <a href="${escapeHtml(fbHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
              Admin Facebook Profile
            </a>
          </div>
          <p class="welcome-brand-kicker">${escapeHtml(state.branding.siteName)} · ${escapeHtml(state.branding.tagline)}</p>
          <h1 class="welcome-title">${escapeHtml(w.adminName)}</h1>
          <p class="welcome-admin-meta">${escapeHtml(w.adminIntro)}</p>
          <div class="welcome-message-box">
            ${escapeHtml(w.welcomeMessage)}
          </div>
          <div class="welcome-actions">
            <div class="welcome-btn-group">
              <button type="button" class="btn btn-primary" data-action="enter-website">Enter Website</button>
              <button type="button" class="btn btn-secondary" data-action="skip-welcome">Skip</button>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-action="open-admin-portal">Admin Portal</button>
          </div>
        </div>
      </div>
    </section>
  `;
}

// ---------- Rendering: Top Bar & Navigation ----------

function renderTopBar() {
  const user = state.currentUser;
  const unreadNotif = state.notifications.filter((n) => !n.read).length;
  const logoSrc = sanitizeUrl(state.branding.logoUrl);

  return `
    <header class="topbar">
      <a href="#/" class="brand-link" data-action="nav" data-route="feed">
        ${
          logoSrc
            ? `<img src="${escapeHtml(logoSrc)}" alt="" class="brand-logo-img" referrerpolicy="no-referrer" onerror="this.style.display='none'" />`
            : ''
        }
        <span>${escapeHtml(state.branding.siteName)}</span>
      </a>

      <nav class="topbar-nav" aria-label="Primary navigation">
        <button type="button" class="topbar-nav-link ${state.route === 'feed' ? 'is-active' : ''}" data-action="nav" data-route="feed">Home</button>
        <button type="button" class="topbar-nav-link ${state.route === 'explore' ? 'is-active' : ''}" data-action="nav" data-route="explore">Explore</button>
        <button type="button" class="topbar-nav-link ${state.route === 'colleges' ? 'is-active' : ''}" data-action="nav" data-route="colleges">Colleges</button>
        <button type="button" class="topbar-nav-link ${state.route === 'messages' ? 'is-active' : ''}" data-action="nav" data-route="messages">Messages</button>
        <button type="button" class="topbar-nav-link ${state.route === 'notifications' ? 'is-active' : ''}" data-action="nav" data-route="notifications">
          Notifications${unreadNotif > 0 ? ` (${unreadNotif})` : ''}
        </button>
      </nav>

      <div class="topbar-actions">
        <button type="button" class="icon-btn" data-action="toggle-theme" aria-label="Toggle dark mode" title="Toggle Light/Dark Mode">
          ${
            state.theme === 'dark'
              ? '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>'
              : '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
          }
        </button>
        ${
          user
            ? `<button type="button" class="btn btn-secondary btn-sm" data-action="open-my-profile">
                ${escapeHtml(user.fullName.split(' ')[0])}
              </button>`
            : `<button type="button" class="btn btn-primary btn-sm" data-action="open-auth" data-mode="login">Sign In</button>`
        }
      </div>
    </header>
  `;
}

function renderMobileBottomNav() {
  const unreadNotif = state.notifications.filter((n) => !n.read).length;
  return `
    <nav class="mobile-bottom-nav" aria-label="Mobile navigation">
      <button type="button" class="bottom-nav-btn ${state.route === 'feed' ? 'is-active' : ''}" data-action="nav" data-route="feed">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>
        <span>Home</span>
      </button>
      <button type="button" class="bottom-nav-btn ${state.route === 'explore' ? 'is-active' : ''}" data-action="nav" data-route="explore">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <span>Explore</span>
      </button>
      <button type="button" class="bottom-nav-btn" data-action="open-create-post">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>
        <span>Create</span>
      </button>
      <button type="button" class="bottom-nav-btn ${state.route === 'notifications' ? 'is-active' : ''}" data-action="nav" data-route="notifications">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        ${unreadNotif > 0 ? `<span class="nav-badge-count">${unreadNotif}</span>` : ''}
        <span>Alerts</span>
      </button>
      <button type="button" class="bottom-nav-btn ${state.route === 'profile' ? 'is-active' : ''}" data-action="open-my-profile">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        <span>Profile</span>
      </button>
    </nav>
  `;
}

function renderLeftRail() {
  const user = state.currentUser;
  const incomingReqCount = state.friendRequests.filter((r) => user && r.toUid === user.uid && r.status === 'pending').length;
  const unreadNotif = state.notifications.filter((n) => !n.read).length;

  return `
    <aside class="left-rail" aria-label="Sidebar navigation">
      ${
        user
          ? `<div class="card">
              <div class="row-gap">
                ${renderAvatar(user)}
                <div style="min-width:0">
                  <button type="button" class="post-author-name" data-action="open-my-profile">
                    ${escapeHtml(user.fullName)}${renderVerifiedBadge(user.verified)}
                  </button>
                  <div class="muted-meta" style="font-size:12px">${escapeHtml(user.collegeName)}</div>
                </div>
              </div>
            </div>`
          : `<div class="card">
              <h2 class="section-title" style="margin-bottom:6px">Join TG College</h2>
              <p class="muted-meta" style="margin:0 0 12px">Connect with students from every college in Bangladesh.</p>
              <div class="row-gap">
                <button type="button" class="btn btn-primary btn-sm" data-action="open-auth" data-mode="register">Register</button>
                <button type="button" class="btn btn-secondary btn-sm" data-action="open-auth" data-mode="login">Login</button>
              </div>
            </div>`
      }

      <div class="card" style="padding:8px">
        <nav class="rail-nav">
          <button type="button" class="rail-btn ${state.route === 'feed' ? 'is-active' : ''}" data-action="nav" data-route="feed">
            <span class="rail-btn-label">News Feed</span>
          </button>
          <button type="button" class="rail-btn ${state.route === 'explore' ? 'is-active' : ''}" data-action="nav" data-route="explore">
            <span class="rail-btn-label">Explore & Search</span>
          </button>
          <button type="button" class="rail-btn ${state.route === 'colleges' ? 'is-active' : ''}" data-action="nav" data-route="colleges">
            <span class="rail-btn-label">Colleges Directory</span>
            <span class="count-text tabular-nums">${state.colleges.length}</span>
          </button>
          <button type="button" class="rail-btn ${state.route === 'friends' ? 'is-active' : ''}" data-action="nav" data-route="friends">
            <span class="rail-btn-label">Friends</span>
            ${incomingReqCount > 0 ? `<span class="count-text tabular-nums">${incomingReqCount}</span>` : ''}
          </button>
          <button type="button" class="rail-btn ${state.route === 'messages' ? 'is-active' : ''}" data-action="nav" data-route="messages">
            <span class="rail-btn-label">Private Messenger</span>
          </button>
          <button type="button" class="rail-btn ${state.route === 'notifications' ? 'is-active' : ''}" data-action="nav" data-route="notifications">
            <span class="rail-btn-label">Notifications</span>
            ${unreadNotif > 0 ? `<span class="count-text tabular-nums">${unreadNotif}</span>` : ''}
          </button>
          <button type="button" class="rail-btn ${state.route === 'profile' ? 'is-active' : ''}" data-action="open-my-profile">
            <span class="rail-btn-label">My Profile</span>
          </button>
          <hr class="divider" style="margin:6px 4px" />
          <button type="button" class="rail-btn" data-action="open-admin-portal">
            <span class="rail-btn-label">Admin Portal</span>
          </button>
          ${
            user
              ? `<button type="button" class="rail-btn" data-action="logout"><span class="rail-btn-label">Sign Out</span></button>`
              : ''
          }
        </nav>
      </div>
    </aside>
  `;
}

function renderRightRail() {
  const user = state.currentUser;
  const suggested = state.users
    .filter((u) => (!user || u.uid !== user.uid) && !(user?.friends || []).includes(u.uid))
    .slice(0, 4);
  const topNotices = state.notices.slice(0, 3);

  return `
    <aside class="right-rail" aria-label="Campus highlights">
      <div class="card">
        <div class="card-header">
          <h2 class="section-title">Latest Notices</h2>
          <button type="button" class="text-link-btn" data-action="nav" data-route="colleges">View All</button>
        </div>
        ${
          topNotices.length === 0
            ? '<p class="muted-meta">No notices posted.</p>'
            : `<div style="display:flex;flex-direction:column;gap:12px">
                ${topNotices
                  .map((n) => {
                    const col = state.colleges.find((c) => c.id === n.collegeId);
                    return `<div>
                      <button type="button" class="post-author-name" style="font-size:14px" data-action="open-college" data-college-id="${escapeHtml(n.collegeId)}" data-sub="notices">
                        ${escapeHtml(n.title)}
                      </button>
                      <div class="muted-meta" style="font-size:12px">
                        <span>${escapeHtml(col?.shortName || n.collegeId)}</span>
                        <span aria-hidden="true">·</span>
                        <span class="tabular-nums">${escapeHtml(n.date || '')}</span>
                      </div>
                    </div>`;
                  })
                  .join('')}
              </div>`
        }
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="section-title">Suggested Students</h2>
          <button type="button" class="text-link-btn" data-action="nav" data-route="friends">Find</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px">
          ${suggested
            .map(
              (s) => `
              <div class="row-between" style="flex-wrap:nowrap">
                <div class="row-gap" style="min-width:0;flex-wrap:nowrap">
                  ${renderAvatar(s, null, 'avatar-sm')}
                  <div style="min-width:0">
                    <button type="button" class="post-author-name" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:135px" data-action="view-profile" data-uid="${escapeHtml(s.uid)}">
                      ${escapeHtml(s.fullName)}${renderVerifiedBadge(s.verified)}
                    </button>
                    <div class="muted-meta" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(s.collegeName)}</div>
                  </div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" data-action="send-friend-req" data-uid="${escapeHtml(s.uid)}">Add</button>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    </aside>
  `;
}

// ---------- Rendering: News Feed ----------

function renderFeedView() {
  const user = state.currentUser;
  return `
    <div class="mobile-quick-links" aria-label="Quick campus links">
      <button type="button" class="btn btn-secondary btn-sm" data-action="nav" data-route="colleges">Colleges</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="nav" data-route="friends">Friends</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="nav" data-route="messages">Messages</button>
      <button type="button" class="btn btn-secondary btn-sm" data-action="open-admin-portal">Admin</button>
    </div>

    ${
      state.branding.announcementBanner
        ? `<div class="notice-banner">
            <span><strong>Announcement:</strong> ${escapeHtml(state.branding.announcementBanner)}</span>
          </div>`
        : ''
    }

    <div class="card">
      <div class="composer-top">
        ${renderAvatar(user || { fullName: 'Guest' })}
        <button type="button" class="composer-trigger" data-action="open-create-post">
          ${user ? `Share study notes, campus news, or photos, ${escapeHtml(user.fullName.split(' ')[0])}...` : 'Sign in to post updates to your college feed...'}
        </button>
      </div>
      <div class="composer-media-row">
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-create-post">Photo / Multi-Photo</button>
        ${
          state.branding.allowVideoUploads !== false
            ? `<button type="button" class="btn btn-ghost btn-sm" data-action="open-create-post">Video</button>`
            : ''
        }
        <button type="button" class="btn btn-ghost btn-sm" data-action="nav" data-route="colleges">Class & Exam Routines</button>
      </div>
    </div>

    ${
      state.loadingFeed
        ? `<div class="card"><div class="boot-card" style="padding:24px"><div class="spinner"></div><span>Loading feed...</span></div></div>`
        : state.posts.length === 0
        ? `<div class="card empty-state">
            <h2 class="section-title">No posts yet</h2>
            <p class="muted-meta" style="justify-content:center;margin:8px 0 16px">Be the first student to share an update from your college.</p>
            <button type="button" class="btn btn-primary" data-action="open-create-post">Create First Post</button>
          </div>`
        : state.posts.map((post) => renderPostCard(post)).join('')
    }

    ${
      state.hasMorePosts
        ? `<button type="button" class="btn btn-secondary" style="width:100%" data-action="load-more-posts" ${state.loadingMore ? 'disabled' : ''}>
            ${state.loadingMore ? 'Loading...' : 'Load More Posts'}
          </button>`
        : ''
    }
  `;
}

function renderPostCard(post) {
  const user = state.currentUser;
  const isLiked = user && Array.isArray(post.likes) && post.likes.includes(user.uid);
  const canEdit = canEditResource(user, post.authorId);
  const media = Array.isArray(post.media) ? post.media : [];
  const commentsOpen = Boolean(state.openCommentsForPost[post.id]);
  const postComments = state.comments.filter((c) => c.postId === post.id);
  const topComments = postComments.filter((c) => !c.parentId);

  return `
    <article class="card post-card" data-post-id="${escapeHtml(post.id)}">
      <div class="post-header">
        <div class="post-author-block">
          ${renderAvatar(post.authorName, post.authorPhoto)}
          <div style="min-width:0">
            <button type="button" class="post-author-name" data-action="view-profile" data-uid="${escapeHtml(post.authorId)}">
              ${escapeHtml(post.authorName)}${renderVerifiedBadge(post.authorVerified)}
            </button>
            <div class="muted-meta" style="font-size:12px">
              <button type="button" class="text-link-btn" data-action="open-college" data-college-id="${escapeHtml(post.collegeId || 'dhaka-college')}">
                ${escapeHtml(post.collegeName || 'Bangladesh College')}
              </button>
              <span aria-hidden="true">·</span>
              <span class="tabular-nums">${formatRelativeTime(post.createdAtMs)}</span>
            </div>
          </div>
        </div>
        <div class="row-gap">
          ${
            canEdit
              ? `<button type="button" class="btn btn-ghost btn-sm" data-action="edit-post-modal" data-id="${escapeHtml(post.id)}">Edit</button>
                 <button type="button" class="btn btn-ghost btn-sm" data-action="confirm-delete-post" data-id="${escapeHtml(post.id)}">Delete</button>`
              : `<button type="button" class="btn btn-ghost btn-sm" data-action="open-report" data-target-type="post" data-target-id="${escapeHtml(post.id)}">Report</button>`
          }
        </div>
      </div>

      ${post.text ? `<div class="post-body">${escapeHtml(post.text)}</div>` : ''}

      ${
        media.length > 0
          ? `<div class="post-media-grid ${media.length === 1 ? 'count-1' : media.length === 2 ? 'count-2' : 'count-many'}">
              ${media
                .map((m) =>
                  m.type === 'video'
                    ? `<video class="post-video-item" controls preload="metadata" src="${escapeHtml(sanitizeUrl(m.url))}"></video>`
                    : `<img class="post-media-item" src="${escapeHtml(sanitizeUrl(m.url))}" alt="Post attachment" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" />`
                )
                .join('')}
            </div>`
          : ''
      }

      <div class="post-stats-row">
        <span class="tabular-nums">${post.likeCount || (post.likes || []).length} likes</span>
        <div class="row-gap" style="font-size:13px">
          <button type="button" class="text-link-btn tabular-nums" data-action="toggle-comments" data-id="${escapeHtml(post.id)}">
            ${postComments.length || post.commentCount || 0} comments
          </button>
          <span aria-hidden="true">·</span>
          <span class="tabular-nums">${post.shareCount || 0} shares</span>
        </div>
      </div>

      <div class="post-actions-row">
        <button type="button" class="post-action-btn ${isLiked ? 'is-liked' : ''}" data-action="toggle-like" data-id="${escapeHtml(post.id)}">
          <span>${isLiked ? 'Liked' : 'Like'}</span>
        </button>
        <button type="button" class="post-action-btn" data-action="toggle-comments" data-id="${escapeHtml(post.id)}">
          <span>Comment</span>
        </button>
        <button type="button" class="post-action-btn" data-action="share-post" data-id="${escapeHtml(post.id)}">
          <span>Share</span>
        </button>
      </div>

      ${
        commentsOpen
          ? `<div class="comments-section">
              ${
                topComments.length === 0
                  ? '<p class="muted-meta" style="margin:0">No comments yet. Start the discussion.</p>'
                  : topComments
                      .map((c) => {
                        const replies = postComments.filter((r) => r.parentId === c.id);
                        return `
                          ${renderCommentRow(c, false, post.id)}
                          ${replies.map((r) => renderCommentRow(r, true, post.id)).join('')}
                        `;
                      })
                      .join('')
              }
              <form data-form="add-comment" data-post-id="${escapeHtml(post.id)}" style="margin-top:4px">
                ${
                  state.replyTarget && state.replyTarget.postId === post.id
                    ? `<div class="muted-meta" style="font-size:12px;margin-bottom:6px">
                        <span>Replying to ${escapeHtml(state.replyTarget.authorName)}</span>
                        <button type="button" class="text-link-btn" data-action="cancel-reply">Cancel</button>
                      </div>`
                    : ''
                }
                <div class="row-gap" style="flex-wrap:nowrap">
                  <input name="commentText" class="input" placeholder="Write a comment..." required style="min-height:38px" />
                  <button type="submit" class="btn btn-primary btn-sm">Send</button>
                </div>
              </form>
            </div>`
          : ''
      }
    </article>
  `;
}

function renderCommentRow(comment, isReply, postId) {
  const user = state.currentUser;
  const canEdit = canEditResource(user, comment.authorId);
  return `
    <div class="comment-item ${isReply ? 'is-reply' : ''}">
      ${renderAvatar(comment.authorName, comment.authorPhoto, 'avatar-sm')}
      <div style="flex:1;min-width:0">
        <div class="comment-bubble">
          <button type="button" class="post-author-name" style="font-size:13px" data-action="view-profile" data-uid="${escapeHtml(comment.authorId)}">
            ${escapeHtml(comment.authorName)}${renderVerifiedBadge(comment.authorVerified)}
          </button>
          <div style="font-size:14px">${escapeHtml(comment.text)}</div>
        </div>
        <div class="comment-actions">
          <span class="tabular-nums">${formatRelativeTime(comment.createdAtMs)}</span>
          <button type="button" class="text-link-btn" data-action="reply-comment" data-post-id="${escapeHtml(postId)}" data-comment-id="${escapeHtml(comment.id)}" data-author="${escapeHtml(comment.authorName)}">Reply</button>
          ${
            canEdit
              ? `<button type="button" class="text-link-btn" data-action="edit-comment-modal" data-id="${escapeHtml(comment.id)}">Edit</button>
                 <button type="button" class="text-link-btn" data-action="delete-comment" data-id="${escapeHtml(comment.id)}" data-post-id="${escapeHtml(postId)}">Delete</button>`
              : `<button type="button" class="text-link-btn" data-action="open-report" data-target-type="comment" data-target-id="${escapeHtml(comment.id)}">Report</button>`
          }
        </div>
      </div>
    </div>
  `;
}

// ---------- Rendering: Explore & Discovery ----------

function renderExploreView() {
  const q = state.exploreQuery.trim().toLowerCase();
  const trendingPosts = sortPostsTrending(
    q ? state.posts.filter((p) => `${p.text} ${p.authorName} ${p.collegeName}`.toLowerCase().includes(q)) : state.posts
  );
  const matchingStudents = state.users.filter((u) =>
    !q ? true : `${u.fullName} ${u.collegeName} ${u.department}`.toLowerCase().includes(q)
  );
  const matchingColleges = filterColleges(state.colleges, q);

  return `
    <div class="card">
      <h1 class="section-title" style="font-size:20px;margin-bottom:10px">Explore & Search Bangladesh Campuses</h1>
      <input type="search" class="input" placeholder="Search students, colleges, posts, or study topics..." value="${escapeHtml(state.exploreQuery)}" data-input="explore-query" />
      <div class="segmented-tabs" style="margin-top:12px">
        <button type="button" class="seg-tab ${state.exploreTab === 'trending' ? 'is-active' : ''}" data-action="explore-tab" data-tab="trending">Trending Posts (${trendingPosts.length})</button>
        <button type="button" class="seg-tab ${state.exploreTab === 'students' ? 'is-active' : ''}" data-action="explore-tab" data-tab="students">Students (${matchingStudents.length})</button>
        <button type="button" class="seg-tab ${state.exploreTab === 'colleges' ? 'is-active' : ''}" data-action="explore-tab" data-tab="colleges">Colleges (${matchingColleges.length})</button>
      </div>
    </div>

    ${
      state.exploreTab === 'trending'
        ? trendingPosts.length === 0
          ? '<div class="card empty-state">No matching posts found.</div>'
          : trendingPosts.map((p) => renderPostCard(p)).join('')
        : state.exploreTab === 'students'
        ? `<div class="college-grid">
            ${matchingStudents
              .map(
                (s) => `<div class="card">
                  <div class="row-between">
                    <div class="row-gap">
                      ${renderAvatar(s)}
                      <div>
                        <button type="button" class="post-author-name" data-action="view-profile" data-uid="${escapeHtml(s.uid)}">
                          ${escapeHtml(s.fullName)}${renderVerifiedBadge(s.verified)}
                        </button>
                        <div class="muted-meta" style="font-size:12px">${escapeHtml(s.collegeName)} · ${escapeHtml(s.department || '')}</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="send-friend-req" data-uid="${escapeHtml(s.uid)}">Add Friend</button>
                  </div>
                </div>`
              )
              .join('')}
          </div>`
        : `<div class="college-grid">
            ${matchingColleges.map((c) => renderCollegeDirectoryCard(c)).join('')}
          </div>`
    }
  `;
}

// ---------- Rendering: Colleges Directory & 6 Sub-Pages ----------

function renderCollegeDirectoryCard(c) {
  return `
    <div class="card college-card">
      <div>
        <div class="row-gap" style="margin-bottom:8px">
          ${renderAvatar(c.shortName || c.name, c.logo)}
          <div>
            <h3 class="section-title" style="font-size:16px">${escapeHtml(c.name)}</h3>
            <div class="muted-meta" style="font-size:12px">
              <span>${escapeHtml(c.division || 'Bangladesh')}</span>
              ${c.eiin ? `<span aria-hidden="true">·</span><span class="tabular-nums">EIIN ${escapeHtml(c.eiin)}</span>` : ''}
            </div>
          </div>
        </div>
        <p class="muted-meta" style="margin:0">${escapeHtml((c.description || '').slice(0, 125))}...</p>
      </div>
      <div class="row-between">
        <button type="button" class="btn btn-primary btn-sm" data-action="open-college" data-college-id="${escapeHtml(c.id)}">Open Campus</button>
        <button type="button" class="text-link-btn" data-action="open-college" data-college-id="${escapeHtml(c.id)}" data-sub="notices">Notices & Routines</button>
      </div>
    </div>
  `;
}

function renderCollegesView() {
  if (state.selectedCollegeId) {
    return renderSingleCollegeView(state.selectedCollegeId);
  }

  const divisions = ['All', 'Dhaka', 'Chattogram', 'Rajshahi', 'Sylhet', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh'];
  const filtered = filterColleges(state.colleges, state.collegeSearch).filter(
    (c) => state.collegeDivision === 'All' || c.division === state.collegeDivision
  );

  return `
    <div class="card">
      <h1 class="section-title" style="font-size:20px;margin-bottom:10px">Bangladesh Colleges Directory</h1>
      <input type="search" class="input" placeholder="Search college name, city, or short code (e.g. Dhaka College, NDC)..." value="${escapeHtml(state.collegeSearch)}" data-input="college-search" />
      <div class="segmented-tabs" style="margin-top:12px">
        ${divisions
          .map(
            (div) => `<button type="button" class="seg-tab ${state.collegeDivision === div ? 'is-active' : ''}" data-action="college-div" data-div="${div}">${div}</button>`
          )
          .join('')}
      </div>
    </div>

    ${
      filtered.length === 0
        ? '<div class="card empty-state">No colleges match that search or division.</div>'
        : `<div class="college-grid">${filtered.map((c) => renderCollegeDirectoryCard(c)).join('')}</div>`
    }
  `;
}

function renderSingleCollegeView(collegeId) {
  const college = state.colleges.find((c) => c.id === collegeId) || state.colleges[0];
  const sub = state.collegeSubPage || 'info';
  const notices = state.notices.filter((n) => n.collegeId === college.id);
  const classRoutines = state.classRoutines.filter((r) => r.collegeId === college.id);
  const examRoutines = state.examRoutines.filter((e) => e.collegeId === college.id);
  const teachers = state.teachers.filter((t) => t.collegeId === college.id);

  const subTabs = [
    { id: 'info', label: 'College Info' },
    { id: 'admission', label: 'Admission Info' },
    { id: 'notices', label: `Notices (${notices.length})` },
    { id: 'class-routine', label: `Class Routine (${classRoutines.length})` },
    { id: 'exam-routine', label: `Exam Routine (${examRoutines.length})` },
    { id: 'teachers', label: `Teachers (${teachers.length})` }
  ];

  return `
    <div class="card card-flush">
      <div class="profile-cover" style="height:150px">
        <img src="${escapeHtml(ASSET_IMAGES.campusBanner)}" alt="${escapeHtml(college.name)}" referrerpolicy="no-referrer" onerror="this.style.display='none'" />
      </div>
      <div class="profile-head-body">
        <div class="profile-avatar-row">
          <div class="profile-avatar-ring">${renderAvatar(college.shortName || college.name, college.logo, 'avatar-lg')}</div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="back-colleges">All Colleges</button>
        </div>
        <h1 class="section-title" style="font-size:21px">${escapeHtml(college.name)}</h1>
        <div class="muted-meta" style="margin-top:4px">
          <span>${escapeHtml(college.address)}</span>
          ${college.division ? `<span aria-hidden="true">·</span><span>${escapeHtml(college.division)} Division</span>` : ''}
        </div>
        <div class="segmented-tabs" style="margin-top:14px">
          ${subTabs
            .map(
              (t) => `<button type="button" class="seg-tab ${sub === t.id ? 'is-active' : ''}" data-action="college-sub" data-sub="${t.id}">${escapeHtml(t.label)}</button>`
            )
            .join('')}
        </div>
      </div>
    </div>

    ${
      sub === 'info'
        ? `<div class="card">
            <h2 class="section-title" style="margin-bottom:8px">College Information</h2>
            <p>${escapeHtml(college.description)}</p>
            <div class="muted-meta">
              ${college.established ? `<span>Established: <strong class="tabular-nums">${escapeHtml(college.established)}</strong></span><span aria-hidden="true">·</span>` : ''}
              ${college.eiin ? `<span>EIIN: <strong class="tabular-nums">${escapeHtml(college.eiin)}</strong></span>` : ''}
            </div>
            ${
              sanitizeUrl(college.website)
                ? `<div style="margin-top:14px"><a href="${escapeHtml(sanitizeUrl(college.website))}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Official Website</a></div>`
                : ''
            }
          </div>`
        : sub === 'admission'
        ? `<div class="card">
            <h2 class="section-title" style="margin-bottom:8px">Admission Information</h2>
            <p>${escapeHtml(college.admissionInfo || 'Admission notices follow the Ministry of Education XI Class & National University central schedule.')}</p>
          </div>`
        : sub === 'notices'
        ? `<div class="card">
            <h2 class="section-title" style="margin-bottom:12px">College Notices</h2>
            ${
              notices.length === 0
                ? '<div class="empty-state">No notices published for this college yet.</div>'
                : `<div style="display:flex;flex-direction:column;gap:14px">
                    ${notices
                      .map(
                        (n) => `<div style="padding-bottom:12px;border-bottom:1px solid var(--border-hairline)">
                          <div class="row-between">
                            <strong>${escapeHtml(n.title)}</strong>
                            <span class="muted-meta tabular-nums">${escapeHtml(n.date || '')}</span>
                          </div>
                          <div class="muted-meta" style="font-size:12px;margin:2px 0 6px">${escapeHtml(n.category || 'Notice')}</div>
                          <p style="margin:0">${escapeHtml(n.body)}</p>
                        </div>`
                      )
                      .join('')}
                  </div>`
            }
          </div>`
        : sub === 'class-routine'
        ? `<div class="card">
            <h2 class="section-title" style="margin-bottom:12px">Class Routine</h2>
            ${
              classRoutines.length === 0
                ? '<div class="empty-state">No class routine uploaded for this college yet.</div>'
                : `<div class="data-table-wrap"><table class="data-table">
                    <thead><tr><th>Day</th><th>Time</th><th>Subject</th><th>Dept & Year</th><th>Room</th><th>Teacher</th></tr></thead>
                    <tbody>
                      ${classRoutines
                        .map(
                          (r) => `<tr>
                            <td><strong>${escapeHtml(r.day)}</strong></td>
                            <td class="tabular-nums">${escapeHtml(r.timeSlot)}</td>
                            <td>${escapeHtml(r.subject)}</td>
                            <td>${escapeHtml(r.department)} · ${escapeHtml(r.academicYear)}</td>
                            <td>${escapeHtml(r.room)}</td>
                            <td>${escapeHtml(r.teacherName)}</td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table></div>`
            }
          </div>`
        : sub === 'exam-routine'
        ? `<div class="card">
            <h2 class="section-title" style="margin-bottom:12px">Exam Routine</h2>
            ${
              examRoutines.length === 0
                ? '<div class="empty-state">No exam schedule published for this college yet.</div>'
                : `<div class="data-table-wrap"><table class="data-table">
                    <thead><tr><th>Exam</th><th>Date</th><th>Time</th><th>Subject</th><th>Dept</th><th>Hall</th></tr></thead>
                    <tbody>
                      ${examRoutines
                        .map(
                          (e) => `<tr>
                            <td>${escapeHtml(e.examTitle)}</td>
                            <td class="tabular-nums">${escapeHtml(e.date)}</td>
                            <td class="tabular-nums">${escapeHtml(e.timeSlot)}</td>
                            <td><strong>${escapeHtml(e.subject)}</strong></td>
                            <td>${escapeHtml(e.department)}</td>
                            <td>${escapeHtml(e.hall)}</td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table></div>`
            }
          </div>`
        : `<div class="card">
            <h2 class="section-title" style="margin-bottom:12px">Teacher Profiles</h2>
            ${
              teachers.length === 0
                ? '<div class="empty-state">No teacher profiles added for this college yet.</div>'
                : `<div class="college-grid">
                    ${teachers
                      .map(
                        (t) => `<div class="card">
                          <div class="row-gap" style="margin-bottom:8px">
                            ${renderAvatar(t.name, t.photoURL)}
                            <div>
                              <strong>${escapeHtml(t.name)}</strong>
                              <div class="muted-meta" style="font-size:12px">${escapeHtml(t.designation)} · ${escapeHtml(t.department)}</div>
                            </div>
                          </div>
                          <p style="font-size:13px;margin:0 0 6px"><strong>Qualification:</strong> ${escapeHtml(t.qualification)}</p>
                          <p style="font-size:13px;margin:0 0 6px">${escapeHtml(t.bio)}</p>
                          ${t.contact ? `<div class="muted-meta" style="font-size:12px">Contact: ${escapeHtml(t.contact)}</div>` : ''}
                        </div>`
                      )
                      .join('')}
                  </div>`
            }
          </div>`
    }
  `;
}

// ---------- Rendering: Student Profile ----------

function renderProfileView() {
  const viewer = state.currentUser;
  const targetUid = state.selectedProfileUid || viewer?.uid || state.users[0]?.uid;
  const profile = getUserById(targetUid);
  if (!profile) {
    return `<div class="card empty-state">Student profile not found.</div>`;
  }
  const isMe = viewer && viewer.uid === profile.uid;
  const isFriend = viewer && (viewer.friends || []).includes(profile.uid);
  const canViewFull = isMe || profile.privacyProfile !== 'private' || isFriend;

  const userPosts = state.posts.filter((p) => p.authorId === profile.uid);
  const userPhotos = userPosts.flatMap((p) => (p.media || []).filter((m) => m.type === 'image'));
  const userVideos = userPosts.flatMap((p) => (p.media || []).filter((m) => m.type === 'video'));
  const friendList = (profile.friends || []).map((fUid) => getUserById(fUid)).filter(Boolean);

  return `
    <div class="card card-flush">
      <div class="profile-cover">
        ${
          sanitizeUrl(profile.coverURL)
            ? `<img src="${escapeHtml(sanitizeUrl(profile.coverURL))}" alt="Cover photo" referrerpolicy="no-referrer" onerror="this.style.display='none'" />`
            : `<img src="${escapeHtml(ASSET_IMAGES.campusBanner)}" alt="Campus cover" referrerpolicy="no-referrer" onerror="this.style.display='none'" />`
        }
      </div>
      <div class="profile-head-body">
        <div class="profile-avatar-row">
          <div class="profile-avatar-ring">${renderAvatar(profile, null, 'avatar-xl')}</div>
          <div class="row-gap">
            ${
              isMe
                ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-edit-profile">Edit Profile</button>
                   <button type="button" class="btn btn-secondary btn-sm" data-action="open-privacy-modal">Privacy</button>
                   <button type="button" class="btn btn-danger btn-sm" data-action="open-delete-account">Delete Account</button>`
                : `<button type="button" class="btn btn-primary btn-sm" data-action="start-chat" data-uid="${escapeHtml(profile.uid)}">Message</button>
                   ${
                     isFriend
                       ? `<button type="button" class="btn btn-secondary btn-sm" data-action="remove-friend" data-uid="${escapeHtml(profile.uid)}">Remove Friend</button>`
                       : `<button type="button" class="btn btn-secondary btn-sm" data-action="send-friend-req" data-uid="${escapeHtml(profile.uid)}">Add Friend</button>`
                   }
                   <button type="button" class="btn btn-ghost btn-sm" data-action="open-report" data-target-type="profile" data-target-id="${escapeHtml(profile.uid)}">Report</button>`
            }
          </div>
        </div>

        <h1 class="section-title" style="font-size:22px">
          ${escapeHtml(profile.fullName)}${renderVerifiedBadge(profile.verified)}
        </h1>
        <div class="muted-meta" style="margin:4px 0 8px">
          <span>${escapeHtml(profile.collegeName)}</span>
          <span aria-hidden="true">·</span>
          <span>${escapeHtml(profile.department || '')}</span>
          <span aria-hidden="true">·</span>
          <span>${escapeHtml(profile.academicYear || '')}</span>
          ${profile.studentId ? `<span aria-hidden="true">·</span><span class="tabular-nums">ID: ${escapeHtml(profile.studentId)}</span>` : ''}
        </div>
        ${profile.bio ? `<p style="margin:0 0 12px">${escapeHtml(profile.bio)}</p>` : ''}

        <div class="segmented-tabs">
          <button type="button" class="seg-tab ${state.profileTab === 'posts' ? 'is-active' : ''}" data-action="profile-tab" data-tab="posts">Posts (${userPosts.length})</button>
          <button type="button" class="seg-tab ${state.profileTab === 'photos' ? 'is-active' : ''}" data-action="profile-tab" data-tab="photos">Photos (${userPhotos.length})</button>
          <button type="button" class="seg-tab ${state.profileTab === 'videos' ? 'is-active' : ''}" data-action="profile-tab" data-tab="videos">Videos (${userVideos.length})</button>
          <button type="button" class="seg-tab ${state.profileTab === 'friends' ? 'is-active' : ''}" data-action="profile-tab" data-tab="friends">Friends (${friendList.length})</button>
        </div>
      </div>
    </div>

    ${
      !canViewFull
        ? `<div class="card empty-state">This student set their profile posts to Friends Only.</div>`
        : state.profileTab === 'posts'
        ? userPosts.length === 0
          ? '<div class="card empty-state">No posts published yet.</div>'
          : userPosts.map((p) => renderPostCard(p)).join('')
        : state.profileTab === 'photos'
        ? `<div class="card">
            ${
              userPhotos.length === 0
                ? '<div class="empty-state">No photos uploaded yet.</div>'
                : `<div class="photo-grid">${userPhotos
                    .map(
                      (ph) => `<div class="photo-tile"><img src="${escapeHtml(sanitizeUrl(ph.url))}" alt="Student photo" loading="lazy" referrerpolicy="no-referrer" /></div>`
                    )
                    .join('')}</div>`
            }
          </div>`
        : state.profileTab === 'videos'
        ? `<div class="card">
            ${
              userVideos.length === 0
                ? '<div class="empty-state">No videos uploaded yet.</div>'
                : `<div class="college-grid">${userVideos
                    .map((v) => `<video controls class="post-video-item" src="${escapeHtml(sanitizeUrl(v.url))}"></video>`)
                    .join('')}</div>`
            }
          </div>`
        : `<div class="card">
            ${
              profile.privacyFriends === 'friends' && !isMe && !isFriend
                ? '<div class="empty-state">Friends list is restricted to friends.</div>'
                : friendList.length === 0
                ? '<div class="empty-state">No friends connected yet.</div>'
                : `<div class="college-grid">
                    ${friendList
                      .map(
                        (f) => `<div class="card row-between">
                          <div class="row-gap">
                            ${renderAvatar(f, null, 'avatar-sm')}
                            <div>
                              <button type="button" class="post-author-name" style="font-size:14px" data-action="view-profile" data-uid="${escapeHtml(f.uid)}">${escapeHtml(f.fullName)}</button>
                              <div class="muted-meta" style="font-size:12px">${escapeHtml(f.collegeName)}</div>
                            </div>
                          </div>
                          <button type="button" class="btn btn-secondary btn-sm" data-action="start-chat" data-uid="${escapeHtml(f.uid)}">Chat</button>
                        </div>`
                      )
                      .join('')}
                  </div>`
            }
          </div>`
    }
  `;
}

// ---------- Rendering: Friends, Messenger, Notifications ----------

function renderFriendsView() {
  const user = state.currentUser;
  if (!user) {
    return `
      <div class="card empty-state">
        <h2 class="section-title">Sign in to manage friends</h2>
        <p class="muted-meta" style="justify-content:center;margin:8px 0 14px">Connect with students from your college and across Bangladesh.</p>
        <button type="button" class="btn btn-primary" data-action="open-auth" data-mode="login">Sign In</button>
      </div>
    `;
  }

  const incoming = state.friendRequests.filter((r) => r.toUid === user.uid && r.status === 'pending');
  const sent = state.friendRequests.filter((r) => r.fromUid === user.uid && r.status === 'pending');
  const myFriends = (user.friends || []).map((uid) => getUserById(uid)).filter(Boolean);
  const suggestions = state.users.filter(
    (u) =>
      u.uid !== user.uid &&
      !(user.friends || []).includes(u.uid) &&
      !incoming.some((r) => r.fromUid === u.uid) &&
      !sent.some((r) => r.toUid === u.uid)
  );

  return `
    <div class="card">
      <h1 class="section-title" style="font-size:20px;margin-bottom:12px">Friend Requests (${incoming.length})</h1>
      ${
        incoming.length === 0
          ? '<p class="muted-meta">No pending incoming friend requests.</p>'
          : `<div class="college-grid">
              ${incoming
                .map((r) => {
                  const sender = getUserById(r.fromUid) || { fullName: r.fromName, collegeName: r.fromCollege };
                  return `<div class="card row-between">
                    <div class="row-gap">
                      ${renderAvatar(sender)}
                      <div>
                        <button type="button" class="post-author-name" data-action="view-profile" data-uid="${escapeHtml(r.fromUid)}">${escapeHtml(sender.fullName)}</button>
                        <div class="muted-meta" style="font-size:12px">${escapeHtml(sender.collegeName || '')}</div>
                      </div>
                    </div>
                    <div class="row-gap">
                      <button type="button" class="btn btn-primary btn-sm" data-action="accept-friend-req" data-id="${escapeHtml(r.id)}" data-uid="${escapeHtml(r.fromUid)}">Accept</button>
                      <button type="button" class="btn btn-secondary btn-sm" data-action="reject-friend-req" data-id="${escapeHtml(r.id)}">Reject</button>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>`
      }
    </div>

    ${
      sent.length > 0
        ? `<div class="card">
            <h2 class="section-title" style="margin-bottom:10px">Sent Requests (${sent.length})</h2>
            <div class="college-grid">
              ${sent
                .map((r) => {
                  const target = getUserById(r.toUid) || { fullName: r.toName || 'Student' };
                  return `<div class="card row-between">
                    <span>${escapeHtml(target.fullName)}</span>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="cancel-friend-req" data-id="${escapeHtml(r.id)}">Cancel</button>
                  </div>`;
                })
                .join('')}
            </div>
          </div>`
        : ''
    }

    <div class="card">
      <h2 class="section-title" style="margin-bottom:10px">Your Friends (${myFriends.length})</h2>
      ${
        myFriends.length === 0
          ? '<p class="muted-meta">You have not added any friends yet.</p>'
          : `<div class="college-grid">
              ${myFriends
                .map(
                  (f) => `<div class="card row-between">
                    <div class="row-gap">
                      ${renderAvatar(f)}
                      <div>
                        <button type="button" class="post-author-name" data-action="view-profile" data-uid="${escapeHtml(f.uid)}">${escapeHtml(f.fullName)}</button>
                        <div class="muted-meta" style="font-size:12px">${escapeHtml(f.collegeName)}</div>
                      </div>
                    </div>
                    <div class="row-gap">
                      <button type="button" class="btn btn-secondary btn-sm" data-action="start-chat" data-uid="${escapeHtml(f.uid)}">Message</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-action="remove-friend" data-uid="${escapeHtml(f.uid)}">Remove</button>
                    </div>
                  </div>`
                )
                .join('')}
            </div>`
      }
    </div>

    <div class="card">
      <h2 class="section-title" style="margin-bottom:10px">Students You May Know</h2>
      <div class="college-grid">
        ${suggestions
          .map(
            (s) => `<div class="card row-between">
              <div class="row-gap">
                ${renderAvatar(s)}
                <div>
                  <button type="button" class="post-author-name" data-action="view-profile" data-uid="${escapeHtml(s.uid)}">${escapeHtml(s.fullName)}${renderVerifiedBadge(s.verified)}</button>
                  <div class="muted-meta" style="font-size:12px">${escapeHtml(s.collegeName)}</div>
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-action="send-friend-req" data-uid="${escapeHtml(s.uid)}">Add Friend</button>
            </div>`
          )
          .join('')}
      </div>
    </div>
  `;
}

function renderMessagesView() {
  const user = state.currentUser;
  if (!user) {
    return `
      <div class="card empty-state">
        <h2 class="section-title">Private Messenger</h2>
        <p class="muted-meta" style="justify-content:center;margin:8px 0 14px">Sign in to message students privately in real time.</p>
        <button type="button" class="btn btn-primary" data-action="open-auth" data-mode="login">Sign In</button>
      </div>
    `;
  }

  const activeConv = state.conversations.find((c) => c.id === state.activeConvId) || state.conversations[0];
  const partnerUid = activeConv?.participants?.find((p) => p !== user.uid);
  const partner = partnerUid ? getUserById(partnerUid) : null;

  return `
    <div class="messenger-shell">
      <div class="chat-list-pane">
        <div style="padding:12px 14px;border-bottom:1px solid var(--border-hairline)">
          <strong class="section-title" style="font-size:16px">Chats</strong>
        </div>
        ${
          state.conversations.length === 0
            ? `<div class="empty-state" style="padding:20px">
                <p style="font-size:13px;margin:0 0 10px">No conversations yet.</p>
                <button type="button" class="btn btn-secondary btn-sm" data-action="nav" data-route="friends">Find Students</button>
              </div>`
            : state.conversations
                .map((c) => {
                  const otherId = c.participants.find((p) => p !== user.uid);
                  const other = getUserById(otherId) || { fullName: c.participantNames?.[otherId] || 'Student' };
                  const isActive = activeConv && activeConv.id === c.id;
                  return `<button type="button" class="chat-thread-btn ${isActive ? 'is-active' : ''}" data-action="select-conv" data-id="${escapeHtml(c.id)}">
                    ${renderAvatar(other, null, 'avatar-sm')}
                    <div style="min-width:0;flex:1">
                      <div style="font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(other.fullName)}</div>
                      <div class="muted-meta" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                        ${escapeHtml(c.lastMessage || 'Start chatting')}
                      </div>
                    </div>
                  </button>`;
                })
                .join('')
        }
      </div>

      <div class="chat-pane">
        ${
          !activeConv
            ? `<div class="empty-state" style="margin:auto">Select a conversation or open any student profile and click Message.</div>`
            : `
              <div class="chat-header">
                <div class="row-gap">
                  ${renderAvatar(partner || { fullName: 'Student' }, null, 'avatar-sm')}
                  <div>
                    <strong style="font-size:15px">${escapeHtml(partner?.fullName || 'Student')}</strong>
                    <div class="muted-meta" style="font-size:12px">${partner?.onlineStatus ? 'Online now' : 'Offline'}</div>
                  </div>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" data-action="open-report" data-target-type="message" data-target-id="${escapeHtml(activeConv.id)}">Report Chat</button>
              </div>
              <div id="chat-messages-box" class="chat-messages">
                ${
                  state.activeMessages.length === 0
                    ? '<div class="empty-state" style="margin:auto">Say hello to start your conversation!</div>'
                    : state.activeMessages
                        .map((m) => {
                          const mine = m.senderId === user.uid;
                          const seen = mine && (m.readBy || []).length > 1;
                          return `<div class="msg-row ${mine ? 'is-mine' : 'is-theirs'}">
                            <div class="msg-bubble">
                              ${m.text ? `<div>${escapeHtml(m.text)}</div>` : ''}
                              ${m.photoURL ? `<img src="${escapeHtml(sanitizeUrl(m.photoURL))}" alt="Chat attachment" class="msg-photo" referrerpolicy="no-referrer" />` : ''}
                            </div>
                            <div class="muted-meta" style="font-size:11px;margin-top:3px">
                              <span class="tabular-nums">${formatRelativeTime(m.createdAtMs)}</span>
                              ${mine ? `<span aria-hidden="true">·</span><span>${seen ? 'Seen' : 'Sent'}</span>` : ''}
                            </div>
                          </div>`;
                        })
                        .join('')
                }
              </div>
              <form data-form="send-message" data-conv-id="${escapeHtml(activeConv.id)}" class="chat-compose">
                <label class="icon-btn" title="Send Photo" style="cursor:pointer">
                  <input type="file" name="chatPhoto" accept="image/*" style="display:none" />
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
                </label>
                <input name="msgText" class="input" placeholder="Type a message..." style="flex:1;min-height:40px" />
                <button type="submit" class="btn btn-primary btn-sm">Send</button>
              </form>
            `
        }
      </div>
    </div>
  `;
}

function renderNotificationsView() {
  const user = state.currentUser;
  if (!user) {
    return `<div class="card empty-state"><h2 class="section-title">Sign in to view notifications</h2></div>`;
  }
  return `
    <div class="card">
      <div class="card-header">
        <h1 class="section-title" style="font-size:20px">Notifications</h1>
        ${
          state.notifications.some((n) => !n.read)
            ? `<button type="button" class="btn btn-secondary btn-sm" data-action="mark-all-read">Mark all read</button>`
            : ''
        }
      </div>
      ${
        state.notifications.length === 0
          ? '<div class="empty-state">You are all caught up. Likes, comments, friend requests, and announcements appear here.</div>'
          : `<div style="display:flex;flex-direction:column;gap:10px">
              ${state.notifications
                .map(
                  (n) => `<div class="card" style="background:${n.read ? 'var(--bg-surface)' : 'var(--accent-soft)'}">
                    <div class="row-between">
                      <div>
                        <strong>${escapeHtml(n.fromName || 'TG College')}</strong> ${escapeHtml(n.message || '')}
                      </div>
                      <span class="muted-meta tabular-nums">${formatRelativeTime(n.createdAtMs)}</span>
                    </div>
                  </div>`
                )
                .join('')}
            </div>`
      }
    </div>
  `;
}

// ---------- Rendering: Modals ----------

function renderModal() {
  if (!state.modal) return '';
  const { type, payload } = state.modal;

  let title = '';
  let body = '';

  if (type === 'auth') {
    const isReg = payload?.mode === 'register';
    const isReset = payload?.mode === 'reset';
    title = isReg ? 'Register Student Account' : isReset ? 'Reset Password' : 'Sign In to TG College';

    if (isReset) {
      body = `
        <form data-form="reset-password">
          <div class="field"><label>Registered Email</label><input name="email" type="email" class="input" required placeholder="you@example.com" /></div>
          <button type="submit" class="btn btn-primary" style="width:100%">Send Password Reset Email</button>
          <p class="muted-meta" style="margin-top:12px;justify-content:center">
            <button type="button" class="text-link-btn" data-action="open-auth" data-mode="login">Back to Sign In</button>
          </p>
        </form>
      `;
    } else if (isReg) {
      body = `
        ${
          state.branding.allowPublicRegistration === false
            ? '<div class="notice-banner">Public registration is currently paused by the administrator.</div>'
            : `<form data-form="register-student" novalidate>
                <div class="form-grid-2">
                  <div class="field"><label>Full Name *</label><input name="fullName" class="input" required placeholder="e.g. Arifur Rahman" /></div>
                  <div class="field"><label>Email Address *</label><input name="email" type="email" class="input" required placeholder="arif@example.com" /></div>
                  <div class="field"><label>Password (min 6 chars) *</label><input name="password" type="password" class="input" required /></div>
                  <div class="field"><label>Profile Photo (Optional)</label><input name="photoFile" type="file" accept="image/*" class="input" /></div>
                </div>
                <div class="field college-picker">
                  <label>Search & Select College in Bangladesh *</label>
                  <input id="reg-college-search" name="collegeName" class="input" required placeholder="Type to search e.g. Dhaka College, NDC..." autocomplete="off" data-input="reg-college-filter" />
                  <input type="hidden" id="reg-college-id" name="collegeId" value="" />
                  <div id="reg-college-dropdown" class="college-dropdown">
                    ${state.colleges
                      .slice(0, 8)
                      .map(
                        (c) => `<button type="button" class="college-option-btn" data-action="pick-reg-college" data-id="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name)}">
                          <strong>${escapeHtml(c.name)}</strong>
                          <span class="muted-meta" style="font-size:12px">${escapeHtml(c.division)} · ${escapeHtml(c.address)}</span>
                        </button>`
                      )
                      .join('')}
                  </div>
                </div>
                <div class="form-grid-2">
                  <div class="field"><label>Department / Group *</label>
                    <select name="department" class="select" required>
                      <option value="Science">Science</option>
                      <option value="Business Studies">Business Studies</option>
                      <option value="Humanities">Humanities</option>
                      <option value="CSE / ICT">CSE / ICT</option>
                      <option value="Economics">Economics</option>
                      <option value="English">English</option>
                      <option value="Other">Other Honours / Degree</option>
                    </select>
                  </div>
                  <div class="field"><label>Academic Year *</label>
                    <select name="academicYear" class="select" required>
                      <option value="HSC 1st Year">HSC 1st Year</option>
                      <option value="HSC 2nd Year">HSC 2nd Year</option>
                      <option value="Honours 1st Year">Honours 1st Year</option>
                      <option value="Honours 2nd Year">Honours 2nd Year</option>
                      <option value="Honours 3rd Year">Honours 3rd Year</option>
                      <option value="Honours 4th Year">Honours 4th Year</option>
                      <option value="Masters">Masters</option>
                    </select>
                  </div>
                  <div class="field"><label>Student ID (Optional)</label><input name="studentId" class="input" placeholder="e.g. DC-24-105" /></div>
                </div>
                <div class="field"><label>Short Bio (Optional)</label><textarea name="bio" class="textarea" placeholder="Subjects, clubs, or academic interests..."></textarea></div>
                ${state.authError ? `<p class="field-error" style="margin-bottom:10px">${escapeHtml(state.authError)}</p>` : ''}
                <button type="submit" class="btn btn-primary" style="width:100%">Create Student Account</button>
              </form>`
        }
        <p class="muted-meta" style="margin-top:12px;justify-content:center">
          Already registered? <button type="button" class="text-link-btn" data-action="open-auth" data-mode="login">Sign In</button>
        </p>
      `;
    } else {
      body = `
        <form data-form="login-student" novalidate>
          <div class="field"><label>Email</label><input name="email" type="email" class="input" required placeholder="student@example.com" /></div>
          <div class="field"><label>Password</label><input name="password" type="password" class="input" required placeholder="Enter your password" /></div>
          ${state.authError ? `<p class="field-error" style="margin-bottom:10px">${escapeHtml(state.authError)}</p>` : ''}
          <button type="submit" class="btn btn-primary" style="width:100%">Sign In</button>
        </form>
        <div class="row-between" style="margin-top:14px">
          <button type="button" class="text-link-btn" data-action="open-auth" data-mode="reset">Forgot Password?</button>
          <button type="button" class="text-link-btn" data-action="open-auth" data-mode="register">Create Student Account</button>
        </div>
      `;
    }
  }

  if (type === 'create-post') {
    const allowVideo = state.branding.allowVideoUploads !== false;
    title = 'Create Post';
    body = `
      <form data-form="create-post">
        <div class="field">
          <label for="post-text-input">Share with ${escapeHtml(state.currentUser?.collegeName || 'TG College')}</label>
          <textarea id="post-text-input" name="text" class="textarea" placeholder="Write notes, questions, or campus updates..."></textarea>
        </div>
        <div class="row-gap" style="margin-bottom:10px">
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">
            <input type="file" accept="image/*" multiple style="display:none" data-input="post-media-files" />
            Add Photos (Gallery)
          </label>
          ${
            allowVideo
              ? `<label class="btn btn-secondary btn-sm" style="cursor:pointer">
                  <input type="file" accept="video/*" style="display:none" data-input="post-media-files" />
                  Add Video (Max 50MB)
                </label>`
              : ''
          }
        </div>
        ${
          state.pendingMedia.length > 0
            ? `<div class="media-preview-strip">
                ${state.pendingMedia
                  .map((m, idx) =>
                    `<div class="media-preview-box">
                      ${
                        m.type === 'video'
                          ? `<video src="${m.previewUrl}" muted></video>`
                          : `<img src="${m.previewUrl}" alt="Selected media" />`
                      }
                      <button type="button" class="media-remove-btn" data-action="remove-pending-media" data-idx="${idx}" aria-label="Remove media">x</button>
                    </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        ${state.uploadProgress > 0 ? `<div class="muted-meta" style="margin:8px 0">Uploading media: ${state.uploadProgress}%</div>` : ''}
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Publish Post</button>
      </form>
    `;
  }

  if (type === 'edit-post') {
    const post = state.posts.find((p) => p.id === payload.id);
    title = 'Edit Post';
    body = `
      <form data-form="edit-post" data-id="${escapeHtml(payload.id)}">
        <div class="field"><label>Post Content</label><textarea name="text" class="textarea" required>${escapeHtml(post?.text || '')}</textarea></div>
        <button type="submit" class="btn btn-primary" style="width:100%">Save Changes</button>
      </form>
    `;
  }

  if (type === 'edit-comment') {
    const com = state.comments.find((c) => c.id === payload.id);
    title = 'Edit Comment';
    body = `
      <form data-form="edit-comment" data-id="${escapeHtml(payload.id)}">
        <div class="field"><label>Comment</label><textarea name="text" class="textarea" required>${escapeHtml(com?.text || '')}</textarea></div>
        <button type="submit" class="btn btn-primary" style="width:100%">Update Comment</button>
      </form>
    `;
  }

  if (type === 'edit-profile') {
    const u = state.currentUser;
    title = 'Edit Student Profile';
    body = `
      <form data-form="edit-profile">
        <div class="form-grid-2">
          <div class="field"><label>Full Name</label><input name="fullName" class="input" value="${escapeHtml(u.fullName)}" required /></div>
          <div class="field"><label>College Name</label>
            <select name="collegeId" class="select">
              ${state.colleges
                .map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === u.collegeId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field"><label>Department</label><input name="department" class="input" value="${escapeHtml(u.department || '')}" required /></div>
          <div class="field"><label>Academic Year</label><input name="academicYear" class="input" value="${escapeHtml(u.academicYear || '')}" required /></div>
          <div class="field"><label>Student ID (Optional)</label><input name="studentId" class="input" value="${escapeHtml(u.studentId || '')}" /></div>
          <div class="field"><label>Change Profile Photo</label><input name="photoFile" type="file" accept="image/*" class="input" /></div>
          <div class="field"><label>Change Cover Photo</label><input name="coverFile" type="file" accept="image/*" class="input" /></div>
        </div>
        <div class="field"><label>Bio</label><textarea name="bio" class="textarea">${escapeHtml(u.bio || '')}</textarea></div>
        <button type="submit" class="btn btn-primary" style="width:100%">Save Profile</button>
      </form>
    `;
  }

  if (type === 'privacy') {
    const u = state.currentUser;
    title = 'Profile Privacy Settings';
    body = `
      <form data-form="save-privacy">
        <div class="field">
          <label>Who can see your posts & profile details?</label>
          <select name="privacyProfile" class="select">
            <option value="public" ${u.privacyProfile !== 'private' ? 'selected' : ''}>Public (All TG College Students)</option>
            <option value="private" ${u.privacyProfile === 'private' ? 'selected' : ''}>Friends Only</option>
          </select>
        </div>
        <div class="field">
          <label>Who can see your friends list?</label>
          <select name="privacyFriends" class="select">
            <option value="public" ${u.privacyFriends !== 'friends' ? 'selected' : ''}>Public</option>
            <option value="friends" ${u.privacyFriends === 'friends' ? 'selected' : ''}>Friends Only</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%">Update Privacy</button>
      </form>
    `;
  }

  if (type === 'delete-account') {
    title = 'Delete Your Account Permanently';
    body = `
      <p style="margin-top:0">This permanently removes your TG College profile and authentication login. Confirm your current password to continue.</p>
      <form data-form="confirm-delete-account">
        <div class="field"><label>Current Password</label><input name="password" type="password" class="input" required /></div>
        <div class="row-between">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-danger">Permanently Delete Account</button>
        </div>
      </form>
    `;
  }

  if (type === 'confirm-delete-post') {
    title = 'Delete Post';
    body = `
      <p style="margin-top:0">Are you sure you want to delete this post? This action cannot be undone.</p>
      <div class="row-between">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="button" class="btn btn-danger" data-action="execute-delete-post" data-id="${escapeHtml(payload.id)}">Delete Post</button>
      </div>
    `;
  }

  if (type === 'report') {
    title = `Report ${escapeHtml(payload.targetType)}`;
    body = `
      <form data-form="submit-report" data-target-type="${escapeHtml(payload.targetType)}" data-target-id="${escapeHtml(payload.targetId)}">
        <div class="field">
          <label>Reason for Report</label>
          <select name="reason" class="select" required>
            <option value="Spam or misleading content">Spam or misleading content</option>
            <option value="Harassment or bullying">Harassment or bullying</option>
            <option value="Inappropriate media">Inappropriate media</option>
            <option value="Fake student identity">Fake student identity</option>
          </select>
        </div>
        <div class="field"><label>Additional Details</label><textarea name="details" class="textarea" placeholder="Describe the issue for moderators..."></textarea></div>
        <button type="submit" class="btn btn-danger" style="width:100%">Submit Report</button>
      </form>
    `;
  }

  return `
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-dialog">
        <div class="modal-header">
          <h2 class="section-title">${escapeHtml(title)}</h2>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close dialog">✕</button>
        </div>
        ${body}
      </div>
    </div>
  `;
}

// ---------- Main Render Loop ----------

function render() {
  const appEl = document.getElementById('app');
  const modalRoot = document.getElementById('modal-root');
  if (!appEl) return;

  if (state.route === 'admin') {
    appEl.innerHTML = renderAdminView({
      state,
      actions: {
        toast,
        render,
        updateState,
        upsertLocal,
        loadAdminCollections,
        applyBranding,
        setAuthError: (msg) => {
          state.authError = msg;
          render();
        }
      }
    });
    if (modalRoot) modalRoot.innerHTML = renderModal();
    return;
  }

  if (state.welcome.enabled && !state.welcomeDismissed) {
    appEl.innerHTML = renderWelcomeScreen();
    if (modalRoot) modalRoot.innerHTML = '';
    return;
  }

  let centerHtml = '';
  if (state.route === 'feed') centerHtml = renderFeedView();
  else if (state.route === 'explore') centerHtml = renderExploreView();
  else if (state.route === 'colleges') centerHtml = renderCollegesView();
  else if (state.route === 'friends') centerHtml = renderFriendsView();
  else if (state.route === 'messages') centerHtml = renderMessagesView();
  else if (state.route === 'notifications') centerHtml = renderNotificationsView();
  else if (state.route === 'profile') centerHtml = renderProfileView();

  appEl.innerHTML = `
    ${renderTopBar()}
    <div class="main-layout">
      ${renderLeftRail()}
      <main class="center-stage">${centerHtml}</main>
      ${renderRightRail()}
    </div>
    ${renderMobileBottomNav()}
  `;

  if (modalRoot) modalRoot.innerHTML = renderModal();
}

function updateState(patch) {
  Object.assign(state, patch);
  render();
}

function upsertLocal(key, item) {
  const arr = [...(state[key] || [])];
  const idx = arr.findIndex((x) => x.id === item.id);
  if (idx >= 0) arr[idx] = item;
  else arr.unshift(item);
  state[key] = arr;
  render();
}

// ---------- Event Delegation (Clicks, Inputs, Form Submits) ----------

document.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;

  if (action === 'enter-website' || action === 'skip-welcome') {
    state.welcomeDismissed = true;
    render();
    return;
  }

  if (action === 'open-admin-portal') {
    state.welcomeDismissed = true;
    navigate('admin');
    return;
  }

  if (action === 'exit-admin') {
    navigate('feed');
    return;
  }

  if (action === 'toggle-theme') {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    render();
    return;
  }

  if (action === 'nav') {
    e.preventDefault();
    if (target.dataset.route === 'colleges') state.selectedCollegeId = null;
    navigate(target.dataset.route);
    return;
  }

  if (action === 'open-auth') {
    state.authError = '';
    state.modal = { type: 'auth', payload: { mode: target.dataset.mode || 'login' } };
    render();
    return;
  }

  if (action === 'close-modal') {
    state.modal = null;
    state.pendingMedia = [];
    state.uploadProgress = 0;
    render();
    return;
  }

  if (action === 'open-my-profile') {
    if (!state.currentUser) {
      state.modal = { type: 'auth', payload: { mode: 'login' } };
      render();
      return;
    }
    navigate('profile', { profileUid: state.currentUser.uid });
    return;
  }

  if (action === 'view-profile') {
    navigate('profile', { profileUid: target.dataset.uid });
    return;
  }

  if (action === 'profile-tab') {
    state.profileTab = target.dataset.tab;
    render();
    return;
  }

  if (action === 'open-edit-profile') {
    state.modal = { type: 'edit-profile' };
    render();
    return;
  }

  if (action === 'open-privacy-modal') {
    state.modal = { type: 'privacy' };
    render();
    return;
  }

  if (action === 'open-delete-account') {
    state.modal = { type: 'delete-account' };
    render();
    return;
  }

  if (action === 'open-college') {
    navigate('colleges', { collegeId: target.dataset.collegeId, subPage: target.dataset.sub || 'info' });
    return;
  }

  if (action === 'back-colleges') {
    state.selectedCollegeId = null;
    render();
    return;
  }

  if (action === 'college-sub') {
    state.collegeSubPage = target.dataset.sub;
    render();
    return;
  }

  if (action === 'college-div') {
    state.collegeDivision = target.dataset.div;
    render();
    return;
  }

  if (action === 'explore-tab') {
    state.exploreTab = target.dataset.tab;
    render();
    return;
  }

  if (action === 'pick-reg-college') {
    const input = document.getElementById('reg-college-search');
    const idInput = document.getElementById('reg-college-id');
    if (input) input.value = target.dataset.name;
    if (idInput) idInput.value = target.dataset.id;
    return;
  }

  if (action === 'open-create-post') {
    if (!state.currentUser) {
      state.modal = { type: 'auth', payload: { mode: 'login' } };
      render();
      return;
    }
    state.pendingMedia = [];
    state.uploadProgress = 0;
    state.modal = { type: 'create-post' };
    render();
    return;
  }

  if (action === 'remove-pending-media') {
    const idx = Number(target.dataset.idx);
    state.pendingMedia.splice(idx, 1);
    render();
    return;
  }

  if (action === 'load-more-posts') {
    loadMorePosts();
    return;
  }

  if (action === 'toggle-like') {
    if (!state.currentUser) {
      state.modal = { type: 'auth', payload: { mode: 'login' } };
      render();
      return;
    }
    const post = state.posts.find((p) => p.id === target.dataset.id);
    if (!post) return;
    const uid = state.currentUser.uid;
    const likes = Array.isArray(post.likes) ? [...post.likes] : [];
    const already = likes.includes(uid);
    post.likes = already ? likes.filter((id) => id !== uid) : [...likes, uid];
    post.likeCount = Math.max(0, (post.likeCount || likes.length) + (already ? -1 : 1));
    render();
    try {
      await updateDoc(doc(db, 'posts', post.id), {
        likes: already ? arrayRemove(uid) : arrayUnion(uid),
        likeCount: post.likeCount
      });
      if (!already && post.authorId !== uid) {
        await addDoc(collection(db, 'notifications'), {
          toUid: post.authorId,
          fromUid: uid,
          fromName: state.currentUser.fullName,
          type: 'like',
          postId: post.id,
          message: 'liked your post.',
          read: false,
          createdAt: serverTimestamp(),
          createdAtMs: Date.now()
        }).catch(() => {});
      }
    } catch (err) {
      console.warn('Like sync warning:', err?.message);
    }
    return;
  }

  if (action === 'toggle-comments') {
    const id = target.dataset.id;
    state.openCommentsForPost[id] = !state.openCommentsForPost[id];
    render();
    return;
  }

  if (action === 'reply-comment') {
    state.replyTarget = {
      postId: target.dataset.postId,
      commentId: target.dataset.commentId,
      authorName: target.dataset.author
    };
    state.openCommentsForPost[target.dataset.postId] = true;
    render();
    return;
  }

  if (action === 'cancel-reply') {
    state.replyTarget = null;
    render();
    return;
  }

  if (action === 'edit-post-modal') {
    state.modal = { type: 'edit-post', payload: { id: target.dataset.id } };
    render();
    return;
  }

  if (action === 'confirm-delete-post') {
    state.modal = { type: 'confirm-delete-post', payload: { id: target.dataset.id } };
    render();
    return;
  }

  if (action === 'execute-delete-post') {
    const postId = target.dataset.id;
    state.modal = null;
    state.posts = state.posts.filter((p) => p.id !== postId);
    render();
    await deleteDoc(doc(db, 'posts', postId)).catch(() => {});
    toast('Post deleted.', 'success');
    return;
  }

  if (action === 'edit-comment-modal') {
    state.modal = { type: 'edit-comment', payload: { id: target.dataset.id } };
    render();
    return;
  }

  if (action === 'delete-comment') {
    const { id, postId } = target.dataset;
    state.comments = state.comments.filter((c) => c.id !== id);
    const post = state.posts.find((p) => p.id === postId);
    if (post && post.commentCount > 0) post.commentCount -= 1;
    render();
    await deleteDoc(doc(db, 'comments', id)).catch(() => {});
    if (postId) await updateDoc(doc(db, 'posts', postId), { commentCount: increment(-1) }).catch(() => {});
    toast('Comment deleted.', 'success');
    return;
  }

  if (action === 'share-post') {
    const post = state.posts.find((p) => p.id === target.dataset.id);
    if (!post) return;
    post.shareCount = (post.shareCount || 0) + 1;
    render();
    updateDoc(doc(db, 'posts', post.id), { shareCount: increment(1) }).catch(() => {});
    const shareText = `${post.authorName} on TG College: ${(post.text || '').slice(0, 120)}`;
    if (navigator.share) {
      navigator.share({ title: 'TG College Post', text: shareText, url: window.location.href }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    toast('Post link copied to share!', 'success');
    return;
  }

  if (action === 'open-report') {
    if (!state.currentUser) {
      state.modal = { type: 'auth', payload: { mode: 'login' } };
      render();
      return;
    }
    state.modal = {
      type: 'report',
      payload: { targetType: target.dataset.targetType, targetId: target.dataset.targetId }
    };
    render();
    return;
  }

  if (action === 'send-friend-req') {
    if (!state.currentUser) {
      state.modal = { type: 'auth', payload: { mode: 'login' } };
      render();
      return;
    }
    const toUid = target.dataset.uid;
    const fromUid = state.currentUser.uid;
    const reqId = buildFriendRequestId(fromUid, toUid);
    if (!reqId) return;
    const reverseExists = state.friendRequests.some((r) => r.fromUid === toUid && r.toUid === fromUid && r.status === 'pending');
    if (state.friendRequests.some((r) => r.id === reqId && r.status === 'pending') || reverseExists) {
      toast('Friend request already pending.');
      return;
    }
    try {
      await setDoc(doc(db, 'friendRequests', reqId), {
        fromUid,
        toUid,
        fromName: state.currentUser.fullName,
        fromCollege: state.currentUser.collegeName,
        status: 'pending',
        createdAt: serverTimestamp(),
        createdAtMs: Date.now()
      });
      await addDoc(collection(db, 'notifications'), {
        toUid,
        fromUid,
        fromName: state.currentUser.fullName,
        type: 'friend_request',
        message: 'sent you a friend request.',
        read: false,
        createdAt: serverTimestamp(),
        createdAtMs: Date.now()
      }).catch(() => {});
      toast('Friend request sent!', 'success');
    } catch (err) {
      toast(err?.message || 'Could not send friend request.', 'error');
    }
    return;
  }

  if (action === 'accept-friend-req') {
    const { id, uid } = target.dataset;
    const me = state.currentUser;
    if (!me) return;
    try {
      await updateDoc(doc(db, 'friendRequests', id), { status: 'accepted' });
      await updateDoc(doc(db, 'users', me.uid), { friends: arrayUnion(uid) });
      await updateDoc(doc(db, 'users', uid), { friends: arrayUnion(me.uid) }).catch(() => {});
      me.friends = [...new Set([...(me.friends || []), uid])];
      await addDoc(collection(db, 'notifications'), {
        toUid: uid,
        fromUid: me.uid,
        fromName: me.fullName,
        type: 'friend_accepted',
        message: 'accepted your friend request.',
        read: false,
        createdAt: serverTimestamp(),
        createdAtMs: Date.now()
      }).catch(() => {});
      toast('Friend request accepted!', 'success');
      render();
    } catch (err) {
      toast(err?.message || 'Unable to accept request.', 'error');
    }
    return;
  }

  if (action === 'reject-friend-req' || action === 'cancel-friend-req') {
    await deleteDoc(doc(db, 'friendRequests', target.dataset.id)).catch(() => {});
    state.friendRequests = state.friendRequests.filter((r) => r.id !== target.dataset.id);
    render();
    toast('Request removed.');
    return;
  }

  if (action === 'remove-friend') {
    const uid = target.dataset.uid;
    const me = state.currentUser;
    if (!me) return;
    me.friends = (me.friends || []).filter((id) => id !== uid);
    render();
    await updateDoc(doc(db, 'users', me.uid), { friends: arrayRemove(uid) }).catch(() => {});
    await updateDoc(doc(db, 'users', uid), { friends: arrayRemove(me.uid) }).catch(() => {});
    toast('Removed from friends list.');
    return;
  }

  if (action === 'start-chat') {
    if (!state.currentUser) {
      state.modal = { type: 'auth', payload: { mode: 'login' } };
      render();
      return;
    }
    const partnerUid = target.dataset.uid;
    const convId = buildConversationId(state.currentUser.uid, partnerUid);
    if (!convId) return;
    const partner = getUserById(partnerUid);
    const existing = state.conversations.find((c) => c.id === convId);
    if (!existing) {
      const payload = {
        participants: [state.currentUser.uid, partnerUid].sort(),
        participantNames: {
          [state.currentUser.uid]: state.currentUser.fullName,
          [partnerUid]: partner?.fullName || 'Student'
        },
        lastMessage: '',
        updatedAtMs: Date.now()
      };
      await setDoc(doc(db, 'conversations', convId), payload, { merge: true }).catch(() => {});
      state.conversations.unshift({ id: convId, ...payload });
    }
    navigate('messages');
    subscribeToConversationMessages(convId);
    return;
  }

  if (action === 'select-conv') {
    subscribeToConversationMessages(target.dataset.id);
    return;
  }

  if (action === 'mark-all-read') {
    await Promise.all(
      state.notifications
        .filter((n) => !n.read)
        .map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {}))
    );
    state.notifications.forEach((n) => (n.read = true));
    render();
    return;
  }

  if (action === 'logout') {
    if (state.currentUser) {
      await updateDoc(doc(db, 'users', state.currentUser.uid), { onlineStatus: false }).catch(() => {});
    }
    await signOut(auth).catch(() => {});
    state.currentUser = null;
    toast('Signed out.');
    render();
    return;
  }

  if (state.route === 'admin') {
    await handleAdminAction(action, target.dataset, {
      state,
      actions: { toast, render, updateState, upsertLocal, loadAdminCollections, applyBranding }
    });
  }
});

document.addEventListener('input', (e) => {
  const kind = e.target.dataset?.input;
  if (!kind) return;

  if (kind === 'college-search') {
    state.collegeSearch = e.target.value;
    render();
    const el = document.querySelector('[data-input="college-search"]');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }

  if (kind === 'explore-query') {
    state.exploreQuery = e.target.value;
    render();
    const el = document.querySelector('[data-input="explore-query"]');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }

  if (kind === 'admin-search') {
    state.adminSearch = e.target.value;
    render();
    const el = document.querySelector('[data-input="admin-search"]');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }

  if (kind === 'reg-college-filter') {
    const listEl = document.getElementById('reg-college-dropdown');
    if (!listEl) return;
    const matches = filterColleges(state.colleges, e.target.value).slice(0, 10);
    listEl.innerHTML =
      matches.length === 0
        ? `<div class="muted-meta" style="padding:10px;font-size:12px">Custom college name will be saved as typed.</div>`
        : matches
            .map(
              (c) => `<button type="button" class="college-option-btn" data-action="pick-reg-college" data-id="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name)}">
                <strong>${escapeHtml(c.name)}</strong>
                <span class="muted-meta" style="font-size:12px">${escapeHtml(c.division)} · ${escapeHtml(c.address)}</span>
              </button>`
            )
            .join('');
  }
});

document.addEventListener('change', async (e) => {
  if (e.target.dataset?.input === 'post-media-files') {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      const check = validateMediaMetadata(file, 'post');
      if (!check.valid) {
        toast(check.error, 'error');
        continue;
      }
      if (state.pendingMedia.length >= 6) {
        toast('Maximum 6 attachments per post.', 'error');
        break;
      }
      state.pendingMedia.push({
        file,
        type: check.mediaType,
        previewUrl: URL.createObjectURL(file)
      });
    }
    render();
  }

  if (e.target.name === 'chatPhoto' && e.target.files?.[0]) {
    const file = e.target.files[0];
    const check = validateMediaMetadata(file, 'chat-image');
    if (!check.valid) {
      toast(check.error, 'error');
      return;
    }
    const formEl = e.target.closest('form');
    const convId = formEl?.dataset?.convId;
    if (!convId || !state.currentUser) return;
    try {
      const compressed = await compressImageFile(file, 1200, 0.82);
      const uploaded = await uploadFileWithProgress(`messages/${convId}/${state.currentUser.uid}`, compressed);
      await addDoc(collection(db, 'conversations', convId, 'messages'), {
        senderId: state.currentUser.uid,
        text: '',
        photoURL: uploaded.url,
        readBy: [state.currentUser.uid],
        createdAt: serverTimestamp(),
        createdAtMs: Date.now()
      });
      await updateDoc(doc(db, 'conversations', convId), {
        lastMessage: 'Sent a photo',
        updatedAtMs: Date.now()
      });
    } catch (err) {
      toast(err?.message || 'Failed to upload chat photo.', 'error');
    }
  }
});

document.addEventListener('submit', async (e) => {
  const formEl = e.target.closest('form[data-form]');
  if (!formEl) return;
  e.preventDefault();
  const formName = formEl.dataset.form;

  if (formName.startsWith('admin-')) {
    await handleAdminFormSubmit(formName, formEl, {
      state,
      actions: {
        toast,
        render,
        updateState,
        upsertLocal,
        loadAdminCollections,
        applyBranding,
        setAuthError: (msg) => {
          state.authError = msg;
          render();
        }
      }
    });
    return;
  }

  if (formName === 'login-student') {
    const email = formEl.email.value.trim();
    const password = formEl.password.value;
    if (!email || !password) {
      state.authError = 'Enter both email and password.';
      render();
      return;
    }
    try {
      await signInWithEmailAndPassword(auth, email, password);
      state.authError = '';
      state.modal = null;
      toast('Welcome back to TG College!', 'success');
    } catch (err) {
      state.authError = err?.message || 'Login failed. Check your credentials.';
      render();
    }
    return;
  }

  if (formName === 'reset-password') {
    const email = formEl.email.value.trim();
    if (!email) {
      toast('Enter your email address.', 'error');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      state.modal = null;
      toast('Password reset email sent. Check your inbox.', 'success');
      render();
    } catch (err) {
      toast(err?.message || 'Could not send reset email.', 'error');
    }
    return;
  }

  if (formName === 'register-student') {
    const payload = {
      fullName: formEl.fullName.value.trim(),
      email: formEl.email.value.trim(),
      password: formEl.password.value,
      collegeName: formEl.collegeName.value.trim(),
      collegeId: formEl.collegeId?.value || formEl.collegeName.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      department: formEl.department.value,
      academicYear: formEl.academicYear.value,
      studentId: formEl.studentId.value.trim(),
      bio: formEl.bio.value.trim()
    };
    const check = validateRegistration(payload);
    if (!check.valid) {
      state.authError = Object.values(check.errors)[0];
      render();
      return;
    }
    const photoFile = formEl.photoFile?.files?.[0];
    if (photoFile) {
      const mCheck = validateMediaMetadata(photoFile, 'avatar');
      if (!mCheck.valid) {
        state.authError = mCheck.error;
        render();
        return;
      }
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, payload.email, payload.password);
      let photoURL = '';
      if (photoFile) {
        const compressed = await compressImageFile(photoFile, 640, 0.85);
        const uploaded = await uploadFileWithProgress(`avatars/${cred.user.uid}`, compressed);
        photoURL = uploaded.url;
      }
      await updateProfile(cred.user, { displayName: payload.fullName, photoURL });
      const userDoc = {
        uid: cred.user.uid,
        fullName: payload.fullName,
        email: payload.email,
        role: 'student',
        verified: false,
        status: 'active',
        collegeId: payload.collegeId,
        collegeName: payload.collegeName,
        department: payload.department,
        academicYear: payload.academicYear,
        studentId: payload.studentId,
        bio: payload.bio,
        photoURL,
        coverURL: '',
        privacyProfile: 'public',
        privacyFriends: 'public',
        onlineStatus: true,
        friends: [],
        createdAt: serverTimestamp()
      };
      await setDoc(doc(db, 'users', cred.user.uid), userDoc);
      state.currentUser = userDoc;
      state.users.unshift(userDoc);
      state.authError = '';
      state.modal = null;
      toast('Registration successful! Welcome to TG College.', 'success');
      render();
    } catch (err) {
      state.authError = err?.message || 'Registration failed.';
      render();
    }
    return;
  }

  if (formName === 'create-post') {
    const user = state.currentUser;
    if (!user) return;
    const text = formEl.text.value.trim();
    const check = validatePostInput(text, state.pendingMedia);
    if (!check.valid) {
      toast(check.error, 'error');
      return;
    }

    try {
      const uploadedMedia = [];
      for (const item of state.pendingMedia) {
        const fileToUpload = item.type === 'image' ? await compressImageFile(item.file, 1440, 0.82) : item.file;
        const res = await uploadFileWithProgress(`posts/${user.uid}`, fileToUpload, (pct) => {
          state.uploadProgress = pct;
          render();
        });
        uploadedMedia.push({ type: item.type, url: res.url });
      }
      const newPost = {
        authorId: user.uid,
        authorName: user.fullName,
        authorPhoto: user.photoURL || '',
        authorVerified: Boolean(user.verified),
        collegeId: user.collegeId || 'dhaka-college',
        collegeName: user.collegeName || 'Bangladesh College',
        text,
        media: uploadedMedia,
        likes: [],
        likeCount: 0,
        commentCount: 0,
        shareCount: 0,
        visibility: user.privacyProfile === 'private' ? 'friends' : 'public',
        createdAt: serverTimestamp(),
        createdAtMs: Date.now()
      };
      const refDoc = await addDoc(collection(db, 'posts'), newPost);
      state.posts.unshift({ id: refDoc.id, ...newPost });
      state.pendingMedia = [];
      state.uploadProgress = 0;
      state.modal = null;
      toast('Post published!', 'success');
      render();
    } catch (err) {
      state.uploadProgress = 0;
      toast(err?.message || 'Failed to publish post.', 'error');
      render();
    }
    return;
  }

  if (formName === 'edit-post') {
    const id = formEl.dataset.id;
    const text = formEl.text.value.trim();
    const post = state.posts.find((p) => p.id === id);
    if (post) post.text = text;
    state.modal = null;
    render();
    await updateDoc(doc(db, 'posts', id), { text }).catch(() => {});
    toast('Post updated.', 'success');
    return;
  }

  if (formName === 'add-comment') {
    const user = state.currentUser;
    if (!user) {
      state.modal = { type: 'auth', payload: { mode: 'login' } };
      render();
      return;
    }
    const postId = formEl.dataset.postId;
    const text = formEl.commentText.value.trim();
    if (!text) return;
    const parentId = state.replyTarget?.postId === postId ? state.replyTarget.commentId : null;
    const payload = {
      postId,
      parentId,
      authorId: user.uid,
      authorName: user.fullName,
      authorPhoto: user.photoURL || '',
      authorVerified: Boolean(user.verified),
      text,
      createdAt: serverTimestamp(),
      createdAtMs: Date.now()
    };
    const refDoc = await addDoc(collection(db, 'comments'), payload).catch(() => ({ id: `local-${Date.now()}` }));
    state.comments.push({ id: refDoc.id, ...payload });
    const post = state.posts.find((p) => p.id === postId);
    if (post) {
      post.commentCount = (post.commentCount || 0) + 1;
      await updateDoc(doc(db, 'posts', postId), { commentCount: increment(1) }).catch(() => {});
      if (post.authorId !== user.uid) {
        await addDoc(collection(db, 'notifications'), {
          toUid: post.authorId,
          fromUid: user.uid,
          fromName: user.fullName,
          type: 'comment',
          postId,
          message: 'commented on your post.',
          read: false,
          createdAt: serverTimestamp(),
          createdAtMs: Date.now()
        }).catch(() => {});
      }
    }
    state.replyTarget = null;
    formEl.reset();
    render();
    return;
  }

  if (formName === 'edit-comment') {
    const id = formEl.dataset.id;
    const text = formEl.text.value.trim();
    const com = state.comments.find((c) => c.id === id);
    if (com) com.text = text;
    state.modal = null;
    render();
    await updateDoc(doc(db, 'comments', id), { text }).catch(() => {});
    toast('Comment updated.', 'success');
    return;
  }

  if (formName === 'edit-profile') {
    const user = state.currentUser;
    if (!user) return;
    try {
      const college = state.colleges.find((c) => c.id === formEl.collegeId.value);
      let photoURL = user.photoURL || '';
      let coverURL = user.coverURL || '';
      const photoFile = formEl.photoFile?.files?.[0];
      const coverFile = formEl.coverFile?.files?.[0];
      if (photoFile) {
        const c1 = await compressImageFile(photoFile, 640, 0.85);
        const u1 = await uploadFileWithProgress(`avatars/${user.uid}`, c1);
        photoURL = u1.url;
      }
      if (coverFile) {
        const c2 = await compressImageFile(coverFile, 1440, 0.82);
        const u2 = await uploadFileWithProgress(`covers/${user.uid}`, c2);
        coverURL = u2.url;
      }
      const patch = {
        fullName: formEl.fullName.value.trim(),
        collegeId: college?.id || user.collegeId,
        collegeName: college?.name || user.collegeName,
        department: formEl.department.value.trim(),
        academicYear: formEl.academicYear.value.trim(),
        studentId: formEl.studentId.value.trim(),
        bio: formEl.bio.value.trim(),
        photoURL,
        coverURL
      };
      await updateDoc(doc(db, 'users', user.uid), patch);
      Object.assign(state.currentUser, patch);
      state.modal = null;
      toast('Profile updated!', 'success');
      render();
    } catch (err) {
      toast(err?.message || 'Failed to update profile.', 'error');
    }
    return;
  }

  if (formName === 'save-privacy') {
    const user = state.currentUser;
    if (!user) return;
    const patch = {
      privacyProfile: formEl.privacyProfile.value,
      privacyFriends: formEl.privacyFriends.value
    };
    await updateDoc(doc(db, 'users', user.uid), patch).catch(() => {});
    Object.assign(state.currentUser, patch);
    state.modal = null;
    toast('Privacy settings saved.', 'success');
    render();
    return;
  }

  if (formName === 'confirm-delete-account') {
    const user = auth.currentUser;
    const pwd = formEl.password.value;
    if (!user || !pwd) return;
    try {
      const cred = EmailAuthProvider.credential(user.email, pwd);
      await reauthenticateWithCredential(user, cred);
      await deleteDoc(doc(db, 'users', user.uid));
      await deleteUser(user);
      state.currentUser = null;
      state.modal = null;
      toast('Your account has been permanently deleted.');
      navigate('feed');
    } catch (err) {
      toast(err?.message || 'Verification failed. Enter your exact password.', 'error');
    }
    return;
  }

  if (formName === 'send-message') {
    const convId = formEl.dataset.convId;
    const text = formEl.msgText.value.trim();
    if (!text || !convId || !state.currentUser) return;
    formEl.reset();
    try {
      await addDoc(collection(db, 'conversations', convId, 'messages'), {
        senderId: state.currentUser.uid,
        text,
        readBy: [state.currentUser.uid],
        createdAt: serverTimestamp(),
        createdAtMs: Date.now()
      });
      await updateDoc(doc(db, 'conversations', convId), {
        lastMessage: text,
        updatedAtMs: Date.now()
      });
    } catch (err) {
      toast(err?.message || 'Message failed to send.', 'error');
    }
    return;
  }

  if (formName === 'submit-report') {
    const user = state.currentUser;
    if (!user) return;
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: user.uid,
        reporterName: user.fullName,
        targetType: formEl.dataset.targetType,
        targetId: formEl.dataset.targetId,
        reason: formEl.reason.value,
        details: formEl.details.value.trim(),
        status: 'open',
        createdAt: serverTimestamp(),
        createdAtMs: Date.now()
      });
      state.modal = null;
      toast('Report submitted to moderators.', 'success');
      render();
    } catch (err) {
      toast(err?.message || 'Could not submit report.', 'error');
    }
  }
});

window.addEventListener('popstate', () => {
  state.route = isAdminPath() ? 'admin' : 'feed';
  render();
});

// ---------- Boot ----------

(function init() {
  applyTheme();
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') {
    state.welcomeDismissed = true;
  }
  if (isAdminPath()) {
    state.route = 'admin';
    state.welcomeDismissed = true;
  }
  render();
  loadInitialPublicData();
})();
