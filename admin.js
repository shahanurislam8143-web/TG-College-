// admin.js — Separate TG College Admin Dashboard (/admin) with 24 sections & RBAC

import {
  db,
  auth,
  signInWithEmailAndPassword,
  signOut,
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  compressImageFile,
  uploadFileWithProgress,
  logAdminActivity
} from './firebase.js';
import {
  escapeHtml,
  sanitizeUrl,
  formatRelativeTime,
  canModerate,
  isSuperAdminRole,
  validateMediaMetadata
} from './utils.js';

export const ADMIN_SECTIONS = [
  { id: 'overview', label: '1. Dashboard Overview', superOnly: false },
  { id: 'total-students', label: '2. Total Registered Students', superOnly: false },
  { id: 'total-colleges', label: '3. Total Colleges', superOnly: false },
  { id: 'manage-students', label: '4. Manage Students', superOnly: false },
  { id: 'verify-students', label: '5. Verify Students', superOnly: false },
  { id: 'ban-suspend', label: '6. Ban and Suspend Users', superOnly: false },
  { id: 'unblock-users', label: '7. Unblock Users', superOnly: false },
  { id: 'manage-posts', label: '8. Manage Posts', superOnly: false },
  { id: 'manage-comments', label: '9. Manage Comments', superOnly: false },
  { id: 'manage-media', label: '10. Manage Photos and Videos', superOnly: false },
  { id: 'manage-colleges', label: '11. Manage Colleges', superOnly: false },
  { id: 'manage-teachers', label: '12. Manage Teachers', superOnly: false },
  { id: 'manage-notices', label: '13. Manage Notices', superOnly: false },
  { id: 'manage-class-routines', label: '14. Manage Class Routines', superOnly: false },
  { id: 'manage-exam-routines', label: '15. Manage Exam Routines', superOnly: false },
  { id: 'manage-reports', label: '16. Manage Reports', superOnly: false },
  { id: 'manage-moderators', label: '17. Manage Moderators', superOnly: true },
  { id: 'website-branding', label: '18. Website Branding', superOnly: true },
  { id: 'welcome-editor', label: '19. Welcome Screen Editor', superOnly: true },
  { id: 'admin-profile-editor', label: '20. Admin Profile Editor', superOnly: true },
  { id: 'admin-facebook-editor', label: '21. Admin Facebook Link Editor', superOnly: true },
  { id: 'logo-management', label: '22. Logo Management', superOnly: true },
  { id: 'website-settings', label: '23. Website Settings', superOnly: true },
  { id: 'activity-logs', label: '24. Activity Logs', superOnly: false }
];

export function renderAdminView(ctx) {
  const { state, actions } = ctx;
  const user = state.currentUser;
  const hasAdminAccess = user && canModerate(user.role);

  if (!hasAdminAccess) {
    return renderAdminLoginGate(state, user);
  }

  const isSuper = isSuperAdminRole(user.role);
  const activeSec = ADMIN_SECTIONS.find((s) => s.id === state.adminSection) || ADMIN_SECTIONS[0];
  const lockedForModerator = activeSec.superOnly && !isSuper;

  return `
    <div class="admin-shell" data-testid="admin-dashboard">
      <aside class="admin-sidebar" aria-label="Admin sections">
        <div class="row-between">
          <div>
            <strong style="font-family:var(--font-display);font-size:16px;color:var(--accent)">TG College Admin</strong>
            <div class="muted-meta" style="font-size:12px">
              <span>${escapeHtml(user.fullName)}</span>
              <span aria-hidden="true">·</span>
              <span>${isSuper ? 'Super Admin' : 'Moderator'}</span>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="exit-admin">Public Site</button>
        </div>
        <hr class="divider" style="margin:6px 0" />
        <nav class="admin-nav-scroll" aria-label="Admin navigation">
          ${ADMIN_SECTIONS.map((sec) => {
            const disabled = sec.superOnly && !isSuper;
            return `
              <button
                type="button"
                class="admin-nav-item ${state.adminSection === sec.id ? 'is-active' : ''}"
                data-action="admin-section"
                data-section="${sec.id}"
                ${disabled ? 'title="Super Admin access required"' : ''}
              >
                <span>${escapeHtml(sec.label)}</span>
                ${sec.superOnly ? '<span style="font-size:11px;opacity:0.7">SA</span>' : ''}
              </button>
            `;
          }).join('')}
        </nav>
        <hr class="divider" style="margin:6px 0" />
        <button type="button" class="btn btn-ghost btn-sm" data-action="logout">Sign Out</button>
      </aside>

      <main class="admin-main">
        <div class="row-between">
          <div>
            <h1 class="section-title" style="font-size:22px">${escapeHtml(activeSec.label)}</h1>
            <div class="muted-meta">
              <span>Role: ${isSuper ? 'Super Admin (Full Control)' : 'Moderator (Content & Verification)'}</span>
              <span aria-hidden="true">·</span>
              <span>Project: tgcollege-a2e93</span>
            </div>
          </div>
          <div class="row-gap">
            <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-theme">
              ${state.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
            <button type="button" class="btn btn-primary btn-sm" data-action="admin-refresh">Refresh Data</button>
          </div>
        </div>

        ${
          lockedForModerator
            ? `<div class="card">
                <h2 class="section-title">Super Admin Permission Required</h2>
                <p class="muted-meta" style="margin-top:8px">
                  Moderators can manage students, posts, comments, colleges, teachers, notices, routines, and reports. Website branding, welcome screen, moderator permissions, and global settings require a Super Admin account.
                </p>
              </div>`
            : renderAdminSectionBody(activeSec.id, state, isSuper, actions)
        }
      </main>
    </div>
  `;
}

function renderAdminLoginGate(state, currentUser) {
  return `
    <div class="welcome-overlay" data-testid="admin-auth-gate">
      <div class="card" style="width:100%;max-width:540px;padding:24px">
        <div class="row-between" style="margin-bottom:14px">
          <div>
            <h1 class="section-title" style="font-size:21px">TG College Admin Portal</h1>
            <p class="muted-meta">Authorized Super Admins and Moderators only</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="exit-admin">Back to Site</button>
        </div>

        ${
          currentUser
            ? `<div class="notice-banner" style="margin-bottom:16px">
                <span>Signed in as <strong>${escapeHtml(currentUser.email)}</strong> (Role: ${escapeHtml(currentUser.role || 'student')}). This account does not have admin privileges.</span>
                <button type="button" class="btn btn-secondary btn-sm" data-action="logout">Switch Account</button>
              </div>`
            : `<form data-form="admin-login" novalidate>
                <div class="field">
                  <label for="admin-login-email">Admin Email</label>
                  <input id="admin-login-email" name="email" type="email" class="input" required placeholder="admin@tgcollege.edu.bd" />
                </div>
                <div class="field">
                  <label for="admin-login-password">Password</label>
                  <input id="admin-login-password" name="password" type="password" class="input" required placeholder="Enter admin password" />
                </div>
                ${state.authError ? `<p class="field-error" style="margin-bottom:12px">${escapeHtml(state.authError)}</p>` : ''}
                <button type="submit" class="btn btn-primary" style="width:100%">Sign In to Admin Panel</button>
              </form>`
        }

        <hr class="divider" />
        <details>
          <summary style="cursor:pointer;font-weight:600;font-size:13px;color:var(--text-secondary)">
            First-Time Super Admin Setup (Server-Trusted Initialization)
          </summary>
          <div style="margin-top:10px;font-size:13px;color:var(--text-secondary);line-height:1.6">
            <p style="margin:0 0 8px">
              Public registration never grants admin roles. To initialize your first Super Admin securely:
            </p>
            <ol style="margin:0;padding-left:18px">
              <li>Create your user account in Firebase Authentication (or register normally as a student).</li>
              <li>Run the one-time Firebase Admin SDK script below from a trusted computer or Cloud Shell, OR update that single user document's <code>role</code> field to <code>"super_admin"</code> inside the Firebase Console Firestore viewer.</li>
            </ol>
            <pre style="margin-top:10px;padding:10px;border-radius:8px;background:var(--bg-subtle);overflow-x:auto;font-family:var(--font-mono);font-size:11px">const admin = require('firebase-admin');
admin.initializeApp();
async function grantSuperAdmin(uid) {
  await admin.auth().setCustomUserClaims(uid, { role: 'super_admin' });
  await admin.firestore().doc('users/' + uid).set({
    role: 'super_admin',
    verified: true,
    status: 'active'
  }, { merge: true });
}
grantSuperAdmin('YOUR_ADMIN_UID');</pre>
          </div>
        </details>
      </div>
    </div>
  `;
}

function renderAdminSectionBody(sectionId, state, isSuper) {
  const users = state.users || [];
  const colleges = state.colleges || [];
  const posts = state.posts || [];
  const comments = state.comments || [];
  const teachers = state.teachers || [];
  const notices = state.notices || [];
  const classRoutines = state.classRoutines || [];
  const examRoutines = state.examRoutines || [];
  const reports = state.reports || [];
  const logs = state.activityLogs || [];
  const verifiedCount = users.filter((u) => u.verified).length;
  const suspendedOrBanned = users.filter((u) => u.status === 'banned' || u.status === 'suspended');
  const openReports = reports.filter((r) => r.status === 'open');
  const mediaPosts = posts.filter((p) => Array.isArray(p.media) && p.media.length > 0);
  const queryText = (state.adminSearch || '').trim().toLowerCase();

  const filterUsers = (list) =>
    !queryText
      ? list
      : list.filter((u) =>
          `${u.fullName || ''} ${u.email || ''} ${u.collegeName || ''} ${u.studentId || ''}`
            .toLowerCase()
            .includes(queryText)
        );

  switch (sectionId) {
    case 'overview':
      return `
        <div class="kpi-grid">
          <div class="kpi-card"><p class="kpi-label">Registered Students</p><p class="kpi-value tabular-nums">${users.length}</p></div>
          <div class="kpi-card"><p class="kpi-label">Verified Badges</p><p class="kpi-value tabular-nums">${verifiedCount}</p></div>
          <div class="kpi-card"><p class="kpi-label">Colleges Directory</p><p class="kpi-value tabular-nums">${colleges.length}</p></div>
          <div class="kpi-card"><p class="kpi-label">Total Posts</p><p class="kpi-value tabular-nums">${posts.length}</p></div>
          <div class="kpi-card"><p class="kpi-label">Open Reports</p><p class="kpi-value tabular-nums">${openReports.length}</p></div>
          <div class="kpi-card"><p class="kpi-label">Restricted Accounts</p><p class="kpi-value tabular-nums">${suspendedOrBanned.length}</p></div>
        </div>
        <div class="card">
          <h2 class="section-title" style="margin-bottom:10px">Recent Moderation & Admin Activity</h2>
          ${
            logs.length === 0
              ? '<p class="muted-meta">No admin activity logged yet.</p>'
              : `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Admin</th><th>Action</th><th>Target</th><th>Time</th></tr></thead><tbody>
                  ${logs
                    .slice(0, 8)
                    .map(
                      (l) => `<tr>
                        <td>${escapeHtml(l.actorName || 'Admin')}</td>
                        <td>${escapeHtml(l.action)}</td>
                        <td>${escapeHtml(l.targetInfo || '—')}</td>
                        <td class="tabular-nums">${formatRelativeTime(l.createdAtMs)}</td>
                      </tr>`
                    )
                    .join('')}
                </tbody></table></div>`
          }
        </div>
      `;

    case 'total-students': {
      const byCollege = {};
      users.forEach((u) => {
        const key = u.collegeName || 'Unassigned';
        byCollege[key] = (byCollege[key] || 0) + 1;
      });
      return `
        <div class="kpi-grid">
          <div class="kpi-card"><p class="kpi-label">Total Registered Students</p><p class="kpi-value tabular-nums">${users.length}</p></div>
          <div class="kpi-card"><p class="kpi-label">Verified Students</p><p class="kpi-value tabular-nums">${verifiedCount}</p></div>
          <div class="kpi-card"><p class="kpi-label">Active Accounts</p><p class="kpi-value tabular-nums">${users.filter((u) => (u.status || 'active') === 'active').length}</p></div>
        </div>
        <div class="card">
          <h2 class="section-title" style="margin-bottom:10px">Students by College</h2>
          <div class="data-table-wrap"><table class="data-table"><thead><tr><th>College</th><th>Students</th></tr></thead><tbody>
            ${Object.entries(byCollege)
              .map(([name, cnt]) => `<tr><td>${escapeHtml(name)}</td><td class="tabular-nums">${cnt}</td></tr>`)
              .join('')}
          </tbody></table></div>
        </div>
      `;
    }

    case 'total-colleges': {
      const byDiv = {};
      colleges.forEach((c) => {
        const div = c.division || 'Other';
        byDiv[div] = (byDiv[div] || 0) + 1;
      });
      return `
        <div class="kpi-grid">
          <div class="kpi-card"><p class="kpi-label">Total Colleges</p><p class="kpi-value tabular-nums">${colleges.length}</p></div>
          <div class="kpi-card"><p class="kpi-label">Faculty Profiles</p><p class="kpi-value tabular-nums">${teachers.length}</p></div>
          <div class="kpi-card"><p class="kpi-label">Published Notices</p><p class="kpi-value tabular-nums">${notices.length}</p></div>
        </div>
        <div class="card">
          <h2 class="section-title" style="margin-bottom:10px">Colleges by Division</h2>
          <div class="data-table-wrap"><table class="data-table"><thead><tr><th>Division</th><th>Colleges Count</th></tr></thead><tbody>
            ${Object.entries(byDiv)
              .map(([div, cnt]) => `<tr><td>${escapeHtml(div)}</td><td class="tabular-nums">${cnt}</td></tr>`)
              .join('')}
          </tbody></table></div>
        </div>
      `;
    }

    case 'manage-students': {
      const filtered = filterUsers(users);
      return `
        <div class="card">
          <div class="row-between" style="margin-bottom:12px">
            <input type="search" class="input" style="max-width:320px" placeholder="Search name, email, college..." value="${escapeHtml(state.adminSearch || '')}" data-input="admin-search" />
            <span class="muted-meta tabular-nums">${filtered.length} students</span>
          </div>
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>Student</th><th>College & Dept</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${filtered
                .map(
                  (u) => `<tr>
                    <td><strong>${escapeHtml(u.fullName)}</strong><br><span class="muted-meta">${escapeHtml(u.email)}</span></td>
                    <td>${escapeHtml(u.collegeName)}<br><span class="muted-meta">${escapeHtml(u.department || '')} · ${escapeHtml(u.academicYear || '')}</span></td>
                    <td>${escapeHtml(u.role || 'student')}</td>
                    <td><span class="${u.status === 'banned' ? 'status-text-danger' : u.status === 'suspended' ? 'status-text-warning' : 'status-text-success'}">${escapeHtml(u.status || 'active')}</span></td>
                    <td>
                      <div class="row-gap">
                        <button type="button" class="btn btn-secondary btn-sm" data-action="admin-toggle-verify" data-uid="${escapeHtml(u.uid)}">${u.verified ? 'Unverify' : 'Verify'}</button>
                        ${u.role !== 'super_admin' ? `<button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-user" data-uid="${escapeHtml(u.uid)}">Delete</button>` : ''}
                      </div>
                    </td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;
    }

    case 'verify-students': {
      const filtered = filterUsers(users);
      return `
        <div class="card">
          <div class="row-between" style="margin-bottom:12px">
            <input type="search" class="input" style="max-width:320px" placeholder="Filter students..." value="${escapeHtml(state.adminSearch || '')}" data-input="admin-search" />
          </div>
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>Name</th><th>College</th><th>Student ID</th><th>Verification</th><th>Action</th></tr></thead>
            <tbody>
              ${filtered
                .map(
                  (u) => `<tr>
                    <td>${escapeHtml(u.fullName)}</td>
                    <td>${escapeHtml(u.collegeName)}</td>
                    <td class="tabular-nums">${escapeHtml(u.studentId || '—')}</td>
                    <td>${u.verified ? '<span class="status-text-success">Verified</span>' : '<span class="muted-meta">Unverified</span>'}</td>
                    <td><button type="button" class="btn btn-primary btn-sm" data-action="admin-toggle-verify" data-uid="${escapeHtml(u.uid)}">${u.verified ? 'Revoke Badge' : 'Approve Verify'}</button></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;
    }

    case 'ban-suspend': {
      const activeUsers = filterUsers(users.filter((u) => u.role !== 'super_admin' && (u.status || 'active') === 'active'));
      return `
        <div class="card">
          <div class="row-between" style="margin-bottom:12px">
            <input type="search" class="input" style="max-width:320px" placeholder="Search active users..." value="${escapeHtml(state.adminSearch || '')}" data-input="admin-search" />
          </div>
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>User</th><th>College</th><th>Moderation</th></tr></thead>
            <tbody>
              ${activeUsers
                .map(
                  (u) => `<tr>
                    <td><strong>${escapeHtml(u.fullName)}</strong><br><span class="muted-meta">${escapeHtml(u.email)}</span></td>
                    <td>${escapeHtml(u.collegeName)}</td>
                    <td>
                      <div class="row-gap">
                        <button type="button" class="btn btn-secondary btn-sm" data-action="admin-suspend-user" data-uid="${escapeHtml(u.uid)}">Suspend (7d)</button>
                        <button type="button" class="btn btn-danger btn-sm" data-action="admin-ban-user" data-uid="${escapeHtml(u.uid)}">Ban Permanently</button>
                      </div>
                    </td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;
    }

    case 'unblock-users':
      return `
        <div class="card">
          ${
            suspendedOrBanned.length === 0
              ? '<div class="empty-state">No banned or suspended users right now.</div>'
              : `<div class="data-table-wrap"><table class="data-table">
                  <thead><tr><th>User</th><th>Status</th><th>Reason</th><th>Action</th></tr></thead>
                  <tbody>
                    ${suspendedOrBanned
                      .map(
                        (u) => `<tr>
                          <td><strong>${escapeHtml(u.fullName)}</strong><br><span class="muted-meta">${escapeHtml(u.email)}</span></td>
                          <td><span class="status-text-danger">${escapeHtml(u.status)}</span></td>
                          <td>${escapeHtml(u.banReason || 'Policy violation')}</td>
                          <td><button type="button" class="btn btn-primary btn-sm" data-action="admin-unblock-user" data-uid="${escapeHtml(u.uid)}">Unblock / Restore</button></td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table></div>`
          }
        </div>
      `;

    case 'manage-posts':
      return `
        <div class="card">
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>Author</th><th>Content</th><th>College</th><th>Posted</th><th>Action</th></tr></thead>
            <tbody>
              ${posts
                .map(
                  (p) => `<tr>
                    <td>${escapeHtml(p.authorName)}</td>
                    <td style="max-width:360px">${escapeHtml((p.text || '').slice(0, 140))}${p.media?.length ? ` (${p.media.length} media)` : ''}</td>
                    <td>${escapeHtml(p.collegeName)}</td>
                    <td class="tabular-nums">${formatRelativeTime(p.createdAtMs)}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-post" data-id="${escapeHtml(p.id)}">Remove</button></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;

    case 'manage-comments':
      return `
        <div class="card">
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>Author</th><th>Comment</th><th>Post ID</th><th>Time</th><th>Action</th></tr></thead>
            <tbody>
              ${comments
                .map(
                  (c) => `<tr>
                    <td>${escapeHtml(c.authorName)}</td>
                    <td>${escapeHtml(c.text)}</td>
                    <td class="tabular-nums">${escapeHtml((c.postId || '').slice(0, 10))}</td>
                    <td class="tabular-nums">${formatRelativeTime(c.createdAtMs)}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-comment" data-id="${escapeHtml(c.id)}" data-post-id="${escapeHtml(c.postId)}">Delete</button></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;

    case 'manage-media':
      return `
        <div class="card">
          ${
            mediaPosts.length === 0
              ? '<div class="empty-state">No photos or videos uploaded yet.</div>'
              : `<div class="photo-grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
                  ${mediaPosts
                    .map((p) => {
                      const first = p.media[0];
                      return `<div class="card" style="padding:10px">
                        ${
                          first.type === 'video'
                            ? `<video src="${escapeHtml(sanitizeUrl(first.url))}" controls style="width:100%;height:160px;object-fit:cover;border-radius:8px"></video>`
                            : `<img src="${escapeHtml(sanitizeUrl(first.url))}" alt="Post media" style="width:100%;height:160px;object-fit:cover;border-radius:8px" referrerpolicy="no-referrer" />`
                        }
                        <div class="row-between" style="margin-top:8px">
                          <span class="muted-meta" style="font-size:12px">${escapeHtml(p.authorName)}</span>
                          <button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-post" data-id="${escapeHtml(p.id)}">Remove</button>
                        </div>
                      </div>`;
                    })
                    .join('')}
                </div>`
          }
        </div>
      `;

    case 'manage-colleges':
      return `
        <div class="card">
          <h2 class="section-title" style="margin-bottom:12px">Add or Update College</h2>
          <form data-form="admin-save-college">
            <div class="form-grid-2">
              <div class="field"><label>College Name</label><input name="name" class="input" required placeholder="e.g. Bogura Govt. College" /></div>
              <div class="field"><label>Short Code</label><input name="shortName" class="input" required placeholder="e.g. BGC" /></div>
              <div class="field"><label>Division</label>
                <select name="division" class="select">
                  <option>Dhaka</option><option>Chattogram</option><option>Rajshahi</option><option>Sylhet</option>
                  <option>Khulna</option><option>Barishal</option><option>Rangpur</option><option>Mymensingh</option>
                </select>
              </div>
              <div class="field"><label>Website URL</label><input name="website" class="input" placeholder="https://..." /></div>
              <div class="field"><label>Address</label><input name="address" class="input" required placeholder="Street, District" /></div>
              <div class="field"><label>College Logo (Optional)</label><input name="logoFile" type="file" accept="image/*" class="input" /></div>
            </div>
            <div class="field"><label>College Description</label><textarea name="description" class="textarea" required></textarea></div>
            <div class="field"><label>Admission Information</label><textarea name="admissionInfo" class="textarea"></textarea></div>
            <button type="submit" class="btn btn-primary">Save College</button>
          </form>
        </div>
        <div class="card">
          <h2 class="section-title" style="margin-bottom:10px">All Colleges (${colleges.length})</h2>
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>Name</th><th>Division</th><th>Address</th><th>Action</th></tr></thead>
            <tbody>
              ${colleges
                .map(
                  (c) => `<tr>
                    <td><strong>${escapeHtml(c.name)}</strong></td>
                    <td>${escapeHtml(c.division || '')}</td>
                    <td>${escapeHtml(c.address || '')}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-doc" data-col="colleges" data-id="${escapeHtml(c.id)}">Delete</button></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;

    case 'manage-teachers':
      return `
        <div class="card">
          <h2 class="section-title" style="margin-bottom:12px">Add Teacher Profile</h2>
          <form data-form="admin-save-teacher">
            <div class="form-grid-2">
              <div class="field"><label>College</label>
                <select name="collegeId" class="select" required>
                  ${colleges.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label>Teacher Name</label><input name="name" class="input" required placeholder="Prof. ..." /></div>
              <div class="field"><label>Designation</label><input name="designation" class="input" required placeholder="Associate Professor" /></div>
              <div class="field"><label>Department</label><input name="department" class="input" required placeholder="Physics" /></div>
              <div class="field"><label>Educational Qualifications</label><input name="qualification" class="input" required placeholder="MSc, PhD" /></div>
              <div class="field"><label>Contact (Optional)</label><input name="contact" class="input" placeholder="email@college.edu.bd" /></div>
              <div class="field"><label>Teacher Photo (Optional)</label><input name="photoFile" type="file" accept="image/*" class="input" /></div>
            </div>
            <div class="field"><label>Short Biography</label><textarea name="bio" class="textarea" required></textarea></div>
            <button type="submit" class="btn btn-primary">Add Teacher</button>
          </form>
        </div>
        <div class="card">
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>Name</th><th>College</th><th>Department</th><th>Action</th></tr></thead>
            <tbody>
              ${teachers
                .map((t) => {
                  const col = colleges.find((c) => c.id === t.collegeId);
                  return `<tr>
                    <td><strong>${escapeHtml(t.name)}</strong><br><span class="muted-meta">${escapeHtml(t.designation)}</span></td>
                    <td>${escapeHtml(col?.name || t.collegeId)}</td>
                    <td>${escapeHtml(t.department)}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-doc" data-col="teachers" data-id="${escapeHtml(t.id)}">Delete</button></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;

    case 'manage-notices':
      return `
        <div class="card">
          <h2 class="section-title" style="margin-bottom:12px">Publish College Notice</h2>
          <form data-form="admin-save-notice">
            <div class="form-grid-2">
              <div class="field"><label>College</label>
                <select name="collegeId" class="select" required>
                  ${colleges.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label>Notice Title</label><input name="title" class="input" required /></div>
              <div class="field"><label>Category</label><input name="category" class="input" value="Academic" required /></div>
              <div class="field"><label>Date</label><input name="date" type="date" class="input" required /></div>
            </div>
            <div class="field"><label>Notice Details</label><textarea name="body" class="textarea" required></textarea></div>
            <button type="submit" class="btn btn-primary">Publish Notice</button>
          </form>
        </div>
        <div class="card">
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>Title</th><th>College</th><th>Date</th><th>Action</th></tr></thead>
            <tbody>
              ${notices
                .map((n) => {
                  const col = colleges.find((c) => c.id === n.collegeId);
                  return `<tr>
                    <td>${escapeHtml(n.title)}</td>
                    <td>${escapeHtml(col?.name || n.collegeId)}</td>
                    <td class="tabular-nums">${escapeHtml(n.date || '')}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-doc" data-col="notices" data-id="${escapeHtml(n.id)}">Delete</button></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;

    case 'manage-class-routines':
      return `
        <div class="card">
          <h2 class="section-title" style="margin-bottom:12px">Add Class Routine Entry</h2>
          <form data-form="admin-save-class-routine">
            <div class="form-grid-2">
              <div class="field"><label>College</label>
                <select name="collegeId" class="select" required>
                  ${colleges.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label>Department</label><input name="department" class="input" value="Science" required /></div>
              <div class="field"><label>Academic Year</label><input name="academicYear" class="input" value="HSC 1st Year" required /></div>
              <div class="field"><label>Day</label>
                <select name="day" class="select">
                  <option>Sunday</option><option>Monday</option><option>Tuesday</option><option>Wednesday</option><option>Thursday</option>
                </select>
              </div>
              <div class="field"><label>Time Slot</label><input name="timeSlot" class="input" placeholder="09:00 AM - 09:50 AM" required /></div>
              <div class="field"><label>Subject</label><input name="subject" class="input" required /></div>
              <div class="field"><label>Room</label><input name="room" class="input" required /></div>
              <div class="field"><label>Teacher</label><input name="teacherName" class="input" required /></div>
            </div>
            <button type="submit" class="btn btn-primary">Add Class Slot</button>
          </form>
        </div>
        <div class="card">
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>College</th><th>Day & Time</th><th>Subject</th><th>Room</th><th>Action</th></tr></thead>
            <tbody>
              ${classRoutines
                .map((r) => {
                  const col = colleges.find((c) => c.id === r.collegeId);
                  return `<tr>
                    <td>${escapeHtml(col?.shortName || r.collegeId)}</td>
                    <td>${escapeHtml(r.day)} · <span class="tabular-nums">${escapeHtml(r.timeSlot)}</span></td>
                    <td>${escapeHtml(r.subject)}</td>
                    <td>${escapeHtml(r.room)}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-doc" data-col="classRoutines" data-id="${escapeHtml(r.id)}">Delete</button></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;

    case 'manage-exam-routines':
      return `
        <div class="card">
          <h2 class="section-title" style="margin-bottom:12px">Add Exam Routine Entry</h2>
          <form data-form="admin-save-exam-routine">
            <div class="form-grid-2">
              <div class="field"><label>College</label>
                <select name="collegeId" class="select" required>
                  ${colleges.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label>Exam Title</label><input name="examTitle" class="input" value="HSC Test Examination 2026" required /></div>
              <div class="field"><label>Department</label><input name="department" class="input" value="Science" required /></div>
              <div class="field"><label>Date</label><input name="date" type="date" class="input" required /></div>
              <div class="field"><label>Time Slot</label><input name="timeSlot" class="input" placeholder="10:00 AM - 01:00 PM" required /></div>
              <div class="field"><label>Subject</label><input name="subject" class="input" required /></div>
              <div class="field"><label>Exam Hall</label><input name="hall" class="input" required /></div>
            </div>
            <button type="submit" class="btn btn-primary">Add Exam Slot</button>
          </form>
        </div>
        <div class="card">
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>College</th><th>Exam</th><th>Date</th><th>Subject</th><th>Action</th></tr></thead>
            <tbody>
              ${examRoutines
                .map((e) => {
                  const col = colleges.find((c) => c.id === e.collegeId);
                  return `<tr>
                    <td>${escapeHtml(col?.shortName || e.collegeId)}</td>
                    <td>${escapeHtml(e.examTitle)}</td>
                    <td class="tabular-nums">${escapeHtml(e.date)}</td>
                    <td>${escapeHtml(e.subject)}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-doc" data-col="examRoutines" data-id="${escapeHtml(e.id)}">Delete</button></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;

    case 'manage-reports':
      return `
        <div class="card">
          ${
            reports.length === 0
              ? '<div class="empty-state">No student reports submitted yet.</div>'
              : `<div class="data-table-wrap"><table class="data-table">
                  <thead><tr><th>Type</th><th>Reason</th><th>Reporter</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${reports
                      .map(
                        (r) => `<tr>
                          <td>${escapeHtml(r.targetType)}</td>
                          <td>${escapeHtml(r.reason)}</td>
                          <td>${escapeHtml(r.reporterName || r.reporterId)}</td>
                          <td>${escapeHtml(r.status)}</td>
                          <td>
                            <div class="row-gap">
                              <button type="button" class="btn btn-secondary btn-sm" data-action="admin-resolve-report" data-id="${escapeHtml(r.id)}" data-status="dismissed">Dismiss</button>
                              <button type="button" class="btn btn-danger btn-sm" data-action="admin-action-report" data-id="${escapeHtml(r.id)}">Remove & Resolve</button>
                            </div>
                          </td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table></div>`
          }
        </div>
      `;

    case 'manage-moderators':
      return `
        <div class="card">
          <p class="muted-meta" style="margin-bottom:12px">Only Super Admin can assign or revoke Moderator permissions.</p>
          <div class="data-table-wrap"><table class="data-table">
            <thead><tr><th>User</th><th>Email</th><th>Current Role</th><th>Permission Control</th></tr></thead>
            <tbody>
              ${users
                .filter((u) => u.role !== 'super_admin')
                .map(
                  (u) => `<tr>
                    <td>${escapeHtml(u.fullName)}</td>
                    <td>${escapeHtml(u.email)}</td>
                    <td><strong>${escapeHtml(u.role || 'student')}</strong></td>
                    <td>
                      ${
                        u.role === 'moderator'
                          ? `<button type="button" class="btn btn-secondary btn-sm" data-action="admin-set-role" data-uid="${escapeHtml(u.uid)}" data-role="student">Demote to Student</button>`
                          : `<button type="button" class="btn btn-primary btn-sm" data-action="admin-set-role" data-uid="${escapeHtml(u.uid)}" data-role="moderator">Promote to Moderator</button>`
                      }
                    </td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table></div>
        </div>
      `;

    case 'website-branding':
      return `
        <div class="card">
          <form data-form="admin-save-branding">
            <div class="field"><label>Website Name</label><input name="siteName" class="input" value="${escapeHtml(state.branding.siteName)}" required /></div>
            <div class="field"><label>Tagline</label><input name="tagline" class="input" value="${escapeHtml(state.branding.tagline)}" required /></div>
            <div class="field"><label>Primary Accent Color</label><input name="primaryColor" type="color" class="input" style="max-width:120px" value="${escapeHtml(state.branding.primaryColor || '#1877F2')}" /></div>
            <button type="submit" class="btn btn-primary">Save Website Branding</button>
          </form>
        </div>
      `;

    case 'welcome-editor':
      return `
        <div class="card">
          <form data-form="admin-save-welcome">
            <div class="field">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                <input type="checkbox" name="enabled" ${state.welcome.enabled ? 'checked' : ''} />
                <span>Show Welcome Screen when visitors open the website</span>
              </label>
            </div>
            <div class="field"><label>Welcome Message</label><textarea name="welcomeMessage" class="textarea" required>${escapeHtml(state.welcome.welcomeMessage)}</textarea></div>
            <button type="submit" class="btn btn-primary">Save Welcome Screen Settings</button>
          </form>
        </div>
      `;

    case 'admin-profile-editor':
      return `
        <div class="card">
          <form data-form="admin-save-profile">
            <div class="field"><label>Admin Display Name</label><input name="adminName" class="input" value="${escapeHtml(state.welcome.adminName)}" required /></div>
            <div class="field"><label>Admin Introduction</label><textarea name="adminIntro" class="textarea" required>${escapeHtml(state.welcome.adminIntro)}</textarea></div>
            <div class="field"><label>Upload New Admin Photo (Optional)</label><input name="adminPhotoFile" type="file" accept="image/*" class="input" /></div>
            <button type="submit" class="btn btn-primary">Update Admin Profile</button>
          </form>
        </div>
      `;

    case 'admin-facebook-editor':
      return `
        <div class="card">
          <form data-form="admin-save-facebook">
            <div class="field"><label>Admin Facebook Profile URL</label><input name="facebookUrl" type="url" class="input" value="${escapeHtml(state.welcome.facebookUrl)}" required placeholder="https://www.facebook.com/username" /></div>
            <button type="submit" class="btn btn-primary">Save Facebook Link</button>
          </form>
        </div>
      `;

    case 'logo-management':
      return `
        <div class="card">
          <div class="row-gap" style="margin-bottom:14px">
            <img src="${escapeHtml(sanitizeUrl(state.branding.logoUrl))}" alt="Current site logo" class="brand-logo-img" style="width:64px;height:64px" />
            <div class="muted-meta">Current TG College Logo</div>
          </div>
          <form data-form="admin-save-logo">
            <div class="field"><label>Upload New Website Logo (PNG/JPG)</label><input name="logoFile" type="file" accept="image/*" class="input" required /></div>
            <button type="submit" class="btn btn-primary">Upload & Activate Logo</button>
          </form>
        </div>
      `;

    case 'website-settings':
      return `
        <div class="card">
          <form data-form="admin-save-settings">
            <div class="field">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                <input type="checkbox" name="allowPublicRegistration" ${state.branding.allowPublicRegistration !== false ? 'checked' : ''} />
                <span>Allow Public Student Registration</span>
              </label>
            </div>
            <div class="field">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                <input type="checkbox" name="allowVideoUploads" ${state.branding.allowVideoUploads !== false ? 'checked' : ''} />
                <span>Allow Video Uploads in News Feed</span>
              </label>
            </div>
            <div class="field">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                <input type="checkbox" name="maintenanceMode" ${state.branding.maintenanceMode ? 'checked' : ''} />
                <span>Enable Maintenance Banner</span>
              </label>
            </div>
            <div class="field"><label>Global Announcement Banner</label><input name="announcementBanner" class="input" value="${escapeHtml(state.branding.announcementBanner || '')}" placeholder="Optional announcement shown to all students" /></div>
            <button type="submit" class="btn btn-primary">Save Global Settings</button>
          </form>
          <hr class="divider" />
          <h3 class="section-title" style="margin-bottom:8px">Send Admin Notification Announcement</h3>
          <form data-form="admin-broadcast-announcement" class="row-gap">
            <input name="message" class="input" style="flex:1;min-width:220px" placeholder="Write an announcement for all registered students..." required />
            <button type="submit" class="btn btn-secondary">Broadcast Notification</button>
          </form>
        </div>
      `;

    case 'activity-logs':
      return `
        <div class="card">
          ${
            logs.length === 0
              ? '<div class="empty-state">No admin actions recorded yet.</div>'
              : `<div class="data-table-wrap"><table class="data-table">
                  <thead><tr><th>Actor</th><th>Action</th><th>Details</th><th>Time</th></tr></thead>
                  <tbody>
                    ${logs
                      .map(
                        (l) => `<tr>
                          <td>${escapeHtml(l.actorName)}</td>
                          <td>${escapeHtml(l.action)}</td>
                          <td>${escapeHtml(l.targetInfo || '—')}</td>
                          <td class="tabular-nums">${formatRelativeTime(l.createdAtMs)}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table></div>`
          }
        </div>
      `;

    default:
      return `<div class="card">Select an admin section.</div>`;
  }
}

export async function handleAdminFormSubmit(formName, formEl, ctx) {
  const { state, actions } = ctx;
  const actor = state.currentUser;

  if (formName === 'admin-login') {
    const email = formEl.email.value.trim();
    const password = formEl.password.value;
    if (!email || !password) {
      actions.setAuthError('Enter both email and password.');
      return;
    }
    try {
      await signInWithEmailAndPassword(auth, email, password);
      actions.setAuthError('');
      actions.toast('Signed in. Verifying admin role...', 'success');
    } catch (err) {
      actions.setAuthError(err?.message || 'Admin sign-in failed.');
    }
    return;
  }

  if (!actor || !canModerate(actor.role)) {
    actions.toast('Admin permission required.', 'error');
    return;
  }

  try {
    if (formName === 'admin-save-college') {
      const name = formEl.name.value.trim();
      const shortName = formEl.shortName.value.trim();
      const division = formEl.division.value;
      const website = formEl.website.value.trim();
      const address = formEl.address.value.trim();
      const description = formEl.description.value.trim();
      const admissionInfo = formEl.admissionInfo.value.trim();
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `college-${Date.now()}`;
      let logo = '';
      const logoFile = formEl.logoFile?.files?.[0];
      if (logoFile) {
        const check = validateMediaMetadata(logoFile, 'admin-image');
        if (!check.valid) throw new Error(check.error);
        const compressed = await compressImageFile(logoFile, 512, 0.85);
        const uploaded = await uploadFileWithProgress('admin/colleges', compressed);
        logo = uploaded.url;
      }
      const payload = { id, name, shortName, division, website, address, description, admissionInfo, logo, updatedAt: serverTimestamp() };
      await setDoc(doc(db, 'colleges', id), payload, { merge: true });
      await logAdminActivity(actor.uid, actor.fullName, 'Saved college', name);
      actions.upsertLocal('colleges', payload);
      formEl.reset();
      actions.toast('College saved.', 'success');
    }

    if (formName === 'admin-save-teacher') {
      let photoURL = '';
      const file = formEl.photoFile?.files?.[0];
      if (file) {
        const check = validateMediaMetadata(file, 'admin-image');
        if (!check.valid) throw new Error(check.error);
        const compressed = await compressImageFile(file, 600, 0.84);
        const uploaded = await uploadFileWithProgress('admin/teachers', compressed);
        photoURL = uploaded.url;
      }
      const payload = {
        collegeId: formEl.collegeId.value,
        name: formEl.name.value.trim(),
        designation: formEl.designation.value.trim(),
        department: formEl.department.value.trim(),
        qualification: formEl.qualification.value.trim(),
        contact: formEl.contact.value.trim(),
        bio: formEl.bio.value.trim(),
        photoURL,
        createdAt: serverTimestamp()
      };
      const refDoc = await addDoc(collection(db, 'teachers'), payload);
      await logAdminActivity(actor.uid, actor.fullName, 'Added teacher', payload.name);
      actions.upsertLocal('teachers', { id: refDoc.id, ...payload });
      formEl.reset();
      actions.toast('Teacher profile added.', 'success');
    }

    if (formName === 'admin-save-notice') {
      const payload = {
        collegeId: formEl.collegeId.value,
        title: formEl.title.value.trim(),
        category: formEl.category.value.trim(),
        date: formEl.date.value,
        body: formEl.body.value.trim(),
        createdAt: serverTimestamp()
      };
      const refDoc = await addDoc(collection(db, 'notices'), payload);
      await logAdminActivity(actor.uid, actor.fullName, 'Published notice', payload.title);
      actions.upsertLocal('notices', { id: refDoc.id, ...payload });
      formEl.reset();
      actions.toast('Notice published.', 'success');
    }

    if (formName === 'admin-save-class-routine') {
      const payload = {
        collegeId: formEl.collegeId.value,
        department: formEl.department.value.trim(),
        academicYear: formEl.academicYear.value.trim(),
        day: formEl.day.value,
        timeSlot: formEl.timeSlot.value.trim(),
        subject: formEl.subject.value.trim(),
        room: formEl.room.value.trim(),
        teacherName: formEl.teacherName.value.trim(),
        createdAt: serverTimestamp()
      };
      const refDoc = await addDoc(collection(db, 'classRoutines'), payload);
      await logAdminActivity(actor.uid, actor.fullName, 'Added class routine', `${payload.subject} (${payload.day})`);
      actions.upsertLocal('classRoutines', { id: refDoc.id, ...payload });
      formEl.reset();
      actions.toast('Class routine slot added.', 'success');
    }

    if (formName === 'admin-save-exam-routine') {
      const payload = {
        collegeId: formEl.collegeId.value,
        examTitle: formEl.examTitle.value.trim(),
        department: formEl.department.value.trim(),
        date: formEl.date.value,
        timeSlot: formEl.timeSlot.value.trim(),
        subject: formEl.subject.value.trim(),
        hall: formEl.hall.value.trim(),
        createdAt: serverTimestamp()
      };
      const refDoc = await addDoc(collection(db, 'examRoutines'), payload);
      await logAdminActivity(actor.uid, actor.fullName, 'Added exam routine', payload.subject);
      actions.upsertLocal('examRoutines', { id: refDoc.id, ...payload });
      formEl.reset();
      actions.toast('Exam routine slot added.', 'success');
    }

    if (!isSuperAdminRole(actor.role) && ['admin-save-branding', 'admin-save-welcome', 'admin-save-profile', 'admin-save-facebook', 'admin-save-logo', 'admin-save-settings', 'admin-broadcast-announcement'].includes(formName)) {
      actions.toast('Only Super Admin can change website settings.', 'error');
      return;
    }

    if (formName === 'admin-save-branding') {
      const next = {
        ...state.branding,
        siteName: formEl.siteName.value.trim(),
        tagline: formEl.tagline.value.trim(),
        primaryColor: formEl.primaryColor.value
      };
      await setDoc(doc(db, 'settings', 'branding'), next, { merge: true });
      await logAdminActivity(actor.uid, actor.fullName, 'Updated website branding', next.siteName);
      actions.updateState({ branding: next });
      actions.applyBranding();
      actions.toast('Website branding updated.', 'success');
    }

    if (formName === 'admin-save-welcome') {
      const next = {
        ...state.welcome,
        enabled: formEl.enabled.checked,
        welcomeMessage: formEl.welcomeMessage.value.trim()
      };
      await setDoc(doc(db, 'settings', 'welcome_screen'), next, { merge: true });
      await logAdminActivity(actor.uid, actor.fullName, 'Updated welcome screen', next.enabled ? 'Enabled' : 'Disabled');
      actions.updateState({ welcome: next });
      actions.toast('Welcome screen settings saved.', 'success');
    }

    if (formName === 'admin-save-profile') {
      let adminPhoto = state.welcome.adminPhoto;
      const file = formEl.adminPhotoFile?.files?.[0];
      if (file) {
        const check = validateMediaMetadata(file, 'admin-image');
        if (!check.valid) throw new Error(check.error);
        const compressed = await compressImageFile(file, 640, 0.85);
        const uploaded = await uploadFileWithProgress('admin/branding', compressed);
        adminPhoto = uploaded.url;
      }
      const next = {
        ...state.welcome,
        adminName: formEl.adminName.value.trim(),
        adminIntro: formEl.adminIntro.value.trim(),
        adminPhoto
      };
      await setDoc(doc(db, 'settings', 'welcome_screen'), next, { merge: true });
      await logAdminActivity(actor.uid, actor.fullName, 'Updated admin profile', next.adminName);
      actions.updateState({ welcome: next });
      actions.toast('Admin profile updated.', 'success');
    }

    if (formName === 'admin-save-facebook') {
      const next = { ...state.welcome, facebookUrl: formEl.facebookUrl.value.trim() };
      await setDoc(doc(db, 'settings', 'welcome_screen'), next, { merge: true });
      await logAdminActivity(actor.uid, actor.fullName, 'Updated admin Facebook URL', next.facebookUrl);
      actions.updateState({ welcome: next });
      actions.toast('Admin Facebook link updated.', 'success');
    }

    if (formName === 'admin-save-logo') {
      const file = formEl.logoFile?.files?.[0];
      const check = validateMediaMetadata(file, 'admin-image');
      if (!check.valid) throw new Error(check.error);
      const compressed = await compressImageFile(file, 512, 0.9);
      const uploaded = await uploadFileWithProgress('admin/branding', compressed);
      const next = { ...state.branding, logoUrl: uploaded.url };
      await setDoc(doc(db, 'settings', 'branding'), next, { merge: true });
      await logAdminActivity(actor.uid, actor.fullName, 'Updated site logo', uploaded.path);
      actions.updateState({ branding: next });
      actions.toast('Logo updated.', 'success');
    }

    if (formName === 'admin-save-settings') {
      const next = {
        ...state.branding,
        allowPublicRegistration: formEl.allowPublicRegistration.checked,
        allowVideoUploads: formEl.allowVideoUploads.checked,
        maintenanceMode: formEl.maintenanceMode.checked,
        announcementBanner: formEl.announcementBanner.value.trim()
      };
      await setDoc(doc(db, 'settings', 'branding'), next, { merge: true });
      await logAdminActivity(actor.uid, actor.fullName, 'Updated website settings', 'Global flags');
      actions.updateState({ branding: next });
      actions.toast('Global website settings saved.', 'success');
    }

    if (formName === 'admin-broadcast-announcement') {
      const message = formEl.message.value.trim();
      if (!message) return;
      const targets = (state.users || []).slice(0, 100);
      await Promise.all(
        targets.map((u) =>
          addDoc(collection(db, 'notifications'), {
            toUid: u.uid,
            fromUid: actor.uid,
            fromName: actor.fullName,
            type: 'admin_announcement',
            message,
            read: false,
            createdAt: serverTimestamp(),
            createdAtMs: Date.now()
          })
        )
      );
      await logAdminActivity(actor.uid, actor.fullName, 'Broadcast announcement', message);
      formEl.reset();
      actions.toast(`Announcement sent to ${targets.length} students.`, 'success');
    }
  } catch (err) {
    actions.toast(err?.message || 'Admin action failed.', 'error');
  }
}

export async function handleAdminAction(action, dataset, ctx) {
  const { state, actions } = ctx;
  const actor = state.currentUser;
  if (!actor || !canModerate(actor.role)) return false;

  try {
    if (action === 'admin-section') {
      actions.updateState({ adminSection: dataset.section });
      return true;
    }

    if (action === 'admin-refresh') {
      await actions.loadAdminCollections();
      actions.toast('Admin data refreshed.', 'success');
      return true;
    }

    if (action === 'admin-toggle-verify') {
      const target = state.users.find((u) => u.uid === dataset.uid);
      if (!target) return true;
      const nextVerified = !target.verified;
      await updateDoc(doc(db, 'users', target.uid), { verified: nextVerified });
      await logAdminActivity(actor.uid, actor.fullName, nextVerified ? 'Verified student' : 'Revoked verification', target.fullName);
      target.verified = nextVerified;
      actions.render();
      actions.toast(`${target.fullName} ${nextVerified ? 'verified' : 'unverified'}.`, 'success');
      return true;
    }

    if (action === 'admin-suspend-user') {
      const target = state.users.find((u) => u.uid === dataset.uid);
      if (!target || target.role === 'super_admin') return true;
      const until = Date.now() + 7 * 24 * 60 * 60 * 1000;
      await updateDoc(doc(db, 'users', target.uid), { status: 'suspended', suspendedUntil: until, banReason: '7-day moderator suspension' });
      await logAdminActivity(actor.uid, actor.fullName, 'Suspended user (7d)', target.fullName);
      target.status = 'suspended';
      target.banReason = '7-day moderator suspension';
      actions.render();
      actions.toast(`${target.fullName} suspended for 7 days.`, 'success');
      return true;
    }

    if (action === 'admin-ban-user') {
      const target = state.users.find((u) => u.uid === dataset.uid);
      if (!target || target.role === 'super_admin') return true;
      await updateDoc(doc(db, 'users', target.uid), { status: 'banned', banReason: 'Permanent ban by admin' });
      await logAdminActivity(actor.uid, actor.fullName, 'Banned user', target.fullName);
      target.status = 'banned';
      target.banReason = 'Permanent ban by admin';
      actions.render();
      actions.toast(`${target.fullName} banned.`, 'success');
      return true;
    }

    if (action === 'admin-unblock-user') {
      const target = state.users.find((u) => u.uid === dataset.uid);
      if (!target) return true;
      await updateDoc(doc(db, 'users', target.uid), { status: 'active', banReason: '', suspendedUntil: null });
      await logAdminActivity(actor.uid, actor.fullName, 'Unblocked user', target.fullName);
      target.status = 'active';
      target.banReason = '';
      actions.render();
      actions.toast(`${target.fullName} restored.`, 'success');
      return true;
    }

    if (action === 'admin-delete-user') {
      if (!isSuperAdminRole(actor.role)) {
        actions.toast('Only Super Admin can delete user profiles.', 'error');
        return true;
      }
      await deleteDoc(doc(db, 'users', dataset.uid));
      await logAdminActivity(actor.uid, actor.fullName, 'Deleted user document', dataset.uid);
      actions.updateState({ users: state.users.filter((u) => u.uid !== dataset.uid) });
      actions.toast('Student profile deleted.', 'success');
      return true;
    }

    if (action === 'admin-set-role') {
      if (!isSuperAdminRole(actor.role)) {
        actions.toast('Only Super Admin can assign moderators.', 'error');
        return true;
      }
      await updateDoc(doc(db, 'users', dataset.uid), { role: dataset.role });
      await logAdminActivity(actor.uid, actor.fullName, `Set role to ${dataset.role}`, dataset.uid);
      const target = state.users.find((u) => u.uid === dataset.uid);
      if (target) target.role = dataset.role;
      actions.render();
      actions.toast(`Role updated to ${dataset.role}.`, 'success');
      return true;
    }

    if (action === 'admin-delete-post') {
      await deleteDoc(doc(db, 'posts', dataset.id));
      await logAdminActivity(actor.uid, actor.fullName, 'Removed post', dataset.id);
      actions.updateState({ posts: state.posts.filter((p) => p.id !== dataset.id) });
      actions.toast('Post removed.', 'success');
      return true;
    }

    if (action === 'admin-delete-comment') {
      await deleteDoc(doc(db, 'comments', dataset.id));
      await logAdminActivity(actor.uid, actor.fullName, 'Deleted comment', dataset.id);
      actions.updateState({ comments: state.comments.filter((c) => c.id !== dataset.id) });
      actions.toast('Comment deleted.', 'success');
      return true;
    }

    if (action === 'admin-delete-doc') {
      const { col, id } = dataset;
      await deleteDoc(doc(db, col, id));
      await logAdminActivity(actor.uid, actor.fullName, `Deleted from ${col}`, id);
      actions.updateState({ [col]: (state[col] || []).filter((item) => item.id !== id) });
      actions.toast('Record deleted.', 'success');
      return true;
    }

    if (action === 'admin-resolve-report' || action === 'admin-action-report') {
      const rep = state.reports.find((r) => r.id === dataset.id);
      if (!rep) return true;
      if (action === 'admin-action-report' && rep.targetType === 'post' && rep.targetId) {
        await deleteDoc(doc(db, 'posts', rep.targetId)).catch(() => {});
        actions.updateState({ posts: state.posts.filter((p) => p.id !== rep.targetId) });
      }
      if (action === 'admin-action-report' && rep.targetType === 'comment' && rep.targetId) {
        await deleteDoc(doc(db, 'comments', rep.targetId)).catch(() => {});
        actions.updateState({ comments: state.comments.filter((c) => c.id !== rep.targetId) });
      }
      const status = dataset.status || 'resolved';
      await updateDoc(doc(db, 'reports', rep.id), { status, reviewedBy: actor.uid });
      await logAdminActivity(actor.uid, actor.fullName, `Report ${status}`, `${rep.targetType}:${rep.targetId}`);
      rep.status = status;
      actions.render();
      actions.toast(`Report marked ${status}.`, 'success');
      return true;
    }
  } catch (err) {
    actions.toast(err?.message || 'Admin action failed.', 'error');
    return true;
  }

  return false;
}

export async function fetchActivityLogs() {
  const snap = await getDocs(query(collection(db, 'activityLogs'), orderBy('createdAtMs', 'desc'), limit(50)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
