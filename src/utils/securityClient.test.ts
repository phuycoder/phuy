import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateQrToken,
  hashAnswerAsync,
  hasPermission,
  mergePermissionMatrices,
  SYSTEM_ROLE_DEFINITIONS,
} from './securityClient';

test('Chi đội trưởng cannot access individual student violations without giamthi or admin extra role', () => {
  const cdt = {
    id: 10,
    username: 'cdt6a1',
    primaryRoleCode: 'chidoitruong',
    extraRoleCodes: [],
    permissions: { emulation: ['view'], violations_individual: ['view'] } as Record<string, ('view' | 'create')[]>,
    assignedTeamId: 1,
    assignedContestIds: [],
  };
  assert.equal(hasPermission(cdt, 'violations_individual', 'view'), false);
  assert.equal(hasPermission(cdt, 'emulation', 'view'), true);

  const promoted = { ...cdt, extraRoleCodes: ['giamthi'] };
  assert.equal(hasPermission(promoted, 'violations_individual', 'view'), true);
});

test('mergePermissionMatrices combines role permissions cleanly', () => {
  const bgh = SYSTEM_ROLE_DEFINITIONS.find((r) => r.code === 'bgh')!.permissions;
  const giamthi = SYSTEM_ROLE_DEFINITIONS.find((r) => r.code === 'giamthi')!.permissions;
  const merged = mergePermissionMatrices([bgh, giamthi]);
  assert.equal(merged.emulation?.includes('view'), true);
  assert.equal(merged.violations?.includes('create'), true);
});

test('hashAnswerAsync is deterministic and case/whitespace normalized on answer boundaries', async () => {
  const h1 = await hashAnswerAsync('KT-DOI-2026', 'q1', '15/05/1941');
  const h2 = await hashAnswerAsync('kt-doi-2026', 'q1', ' 15/05/1941 ');
  const h3 = await hashAnswerAsync('KT-DOI-2026', 'q1', '26/03/1931');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.match(generateQrToken('DV'), /^DV-[A-F0-9]{16}$/);
});
