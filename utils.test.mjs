import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANGLADESH_COLLEGES,
  filterColleges,
  validateRegistration,
  validateMediaMetadata,
  validatePostInput,
  buildConversationId,
  buildFriendRequestId,
  canModerate,
  isSuperAdminRole,
  canEditResource,
  paginateItems,
  formatRelativeTime,
  escapeHtml,
  sanitizeUrl,
  sortPostsTrending
} from './utils.js';

test('filterColleges finds colleges by name, division, or short code', () => {
  const dhaka = filterColleges(BANGLADESH_COLLEGES, 'dhaka');
  assert.ok(dhaka.length >= 4);
  const ndc = filterColleges(BANGLADESH_COLLEGES, 'NDC');
  assert.equal(ndc.length, 1);
  assert.equal(ndc[0].id, 'notre-dame-college');
  assert.equal(filterColleges(BANGLADESH_COLLEGES, '').length, BANGLADESH_COLLEGES.length);
});

test('validateRegistration rejects invalid fields and accepts valid student payload', () => {
  const bad = validateRegistration({
    fullName: 'A',
    email: 'invalid-email',
    password: '123',
    collegeName: '',
    department: '',
    academicYear: ''
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.fullName);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.password);
  assert.ok(bad.errors.collegeName);

  const good = validateRegistration({
    fullName: 'Arifur Rahman',
    email: 'arif@example.com',
    password: 'strongPassword1',
    collegeName: 'Dhaka College',
    department: 'Science',
    academicYear: 'HSC 2nd Year'
  });
  assert.equal(good.valid, true);
  assert.deepEqual(good.errors, {});
});

test('validateMediaMetadata enforces image/video types and byte caps', () => {
  assert.equal(validateMediaMetadata({ type: 'image/jpeg', size: 2 * 1024 * 1024 }, 'post').valid, true);
  assert.equal(validateMediaMetadata({ type: 'image/png', size: 12 * 1024 * 1024 }, 'post').valid, false);
  assert.equal(validateMediaMetadata({ type: 'video/mp4', size: 25 * 1024 * 1024 }, 'post').valid, true);
  assert.equal(validateMediaMetadata({ type: 'video/mp4', size: 65 * 1024 * 1024 }, 'post').valid, false);
  assert.equal(validateMediaMetadata({ type: 'application/pdf', size: 1024 }, 'post').valid, false);
});

test('validatePostInput requires text or media and caps attachments', () => {
  assert.equal(validatePostInput('', []).valid, false);
  assert.equal(validatePostInput('Hello Dhaka College!', []).valid, true);
  assert.equal(validatePostInput('', [{ type: 'image', url: 'x' }]).valid, true);
  assert.equal(validatePostInput('', new Array(7).fill({ type: 'image' })).valid, false);
});

test('conversation and friend request IDs are deterministic and prevent self-targeting', () => {
  assert.equal(buildConversationId('u2', 'u1'), 'u1__u2');
  assert.equal(buildConversationId('u1', 'u2'), 'u1__u2');
  assert.equal(buildConversationId('u1', 'u1'), '');
  assert.equal(buildFriendRequestId('u1', 'u2'), 'u1_u2');
  assert.equal(buildFriendRequestId('u1', 'u1'), '');
});

test('RBAC role helpers strictly enforce permissions', () => {
  assert.equal(canModerate('super_admin'), true);
  assert.equal(canModerate('moderator'), true);
  assert.equal(canModerate('student'), false);
  assert.equal(isSuperAdminRole('super_admin'), true);
  assert.equal(isSuperAdminRole('moderator'), false);
  assert.equal(canEditResource({ uid: 'u1', role: 'student' }, 'u1'), true);
  assert.equal(canEditResource({ uid: 'u2', role: 'student' }, 'u1'), false);
  assert.equal(canEditResource({ uid: 'm1', role: 'moderator' }, 'u1'), true);
});

test('escapeHtml and sanitizeUrl block XSS vectors', () => {
  assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('https://dhakacollege.edu.bd'), 'https://dhakacollege.edu.bd/');
  assert.equal(sanitizeUrl('/admin'), '/admin');
});

test('paginateItems, formatRelativeTime, and sortPostsTrending behave deterministically', () => {
  const page0 = paginateItems([1, 2, 3, 4, 5], 2, 0);
  assert.deepEqual(page0.items, [1, 2]);
  assert.equal(page0.hasMore, true);

  const page2 = paginateItems([1, 2, 3, 4, 5], 2, 2);
  assert.deepEqual(page2.items, [1, 2, 3, 4, 5]);
  assert.equal(page2.hasMore, false);

  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTime(now - 30_000, now), 'Just now');
  assert.equal(formatRelativeTime(now - 120_000, now), '2m');
  assert.equal(formatRelativeTime(now - 7_200_000, now), '2h');

  const sorted = sortPostsTrending([
    { id: 'a', likeCount: 1, commentCount: 0, shareCount: 0, createdAtMs: 10 },
    { id: 'b', likeCount: 10, commentCount: 2, shareCount: 1, createdAtMs: 5 }
  ]);
  assert.equal(sorted[0].id, 'b');
});
