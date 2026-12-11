import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateQrToken,
  hashPassword,
  hasPermission,
  isValidQrToken,
  mergePermissionMatrices,
  SYSTEM_ROLE_DEFINITIONS,
  verifyPassword,
} from './security';

test('scrypt password hashing and verification work securely', () => {
  const hash = hashPassword('MatKhauMoi@2026');
  assert.ok(hash.startsWith('scrypt:'));
  assert.equal(verifyPassword('MatKhauMoi@2026', hash), true);
  assert.equal(verifyPassword('sai-mat-khau', hash), false);
});

test('QR tokens contain random hex identifiers without PII and validate cleanly', () => {
  const token = generateQrToken('DH');
  assert.match(token, /^DH-[A-F0-9]{16}$/);
  assert.equal(isValidQrToken(token), true);
  assert.equal(isValidQrToken('invalid-token-with-spaces '), false);
});

test('RBAC prevents chidoitruong from individual violation records and supports multi-role merge', () => {
  const cdtRole = SYSTEM_ROLE_DEFINITIONS.find((r) => r.code === 'chidoitruong')!;
  const giamThiRole = SYSTEM_ROLE_DEFINITIONS.find((r) => r.code === 'giamthi')!;

  const cdtOnly = {
    id: 2,
    username: 'cdt6a1',
    primaryRoleCode: 'chidoitruong',
    extraRoleCodes: [],
    permissions: cdtRole.permissions,
    assignedTeamId: 1,
    assignedContestIds: [],
  };
  assert.equal(hasPermission(cdtOnly, 'emulation', 'view'), true);
  assert.equal(hasPermission(cdtOnly, 'emulation', 'edit'), false);
  assert.equal(hasPermission(cdtOnly, 'violations_individual', 'view'), false);

  const merged = mergePermissionMatrices([cdtRole.permissions, giamThiRole.permissions]);
  const dualRole = {
    ...cdtOnly,
    extraRoleCodes: ['giamthi'],
    permissions: merged,
  };
  assert.equal(hasPermission(dualRole, 'violations_individual', 'create'), true);
});
