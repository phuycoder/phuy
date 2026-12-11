# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Core Data & Access Invariants
1. **Master Admin Bootstrap**: Only the verified runtime owner email (`huyne1819@gmail.com`) and database-verified active `admin` accounts in `users_by_email` possess full RBAC control.
2. **Locked Account Instant Revocation**: Any account with `isLocked == true` in `users_by_email` is synchronously denied all staff reads and writes in Firestore rules.
3. **Chi đội trưởng Individual Violation Isolation**: Users with `primaryRoleCode == 'chidoitruong'` (unless explicitly holding `admin` or `giamthi` in `extraRoles`) can ONLY read `violations` where `scope == 'Tập thể'` and `teamId == assignedTeamId`.
4. **Student PII & Candidate Isolation**: `members`, `contest_candidates`, `congress_delegates`, `users`, `users_by_email`, `online_tests` (plaintext answers), `finance_entries`, and `audit_logs` are strictly blocked from unauthenticated reads and list scraping.
5. **Strict Contest Lookup & Certificate Verification**: Public users can only `get` a specific document in `contest_lookup/{contestId_SBD_code}` or `certificates/{verifyCode}` — never `list` all candidates.
6. **Public Intake Schema & Initial State Integrity**: Public writes (`suggestions`, `congress_wishes`, `form_responses`, `test_attempts`, `contest_registrations`, `event_participants`) enforce `hasAll` + `hasOnly` key allowlists, string length bounds, and forced initial pending statuses (`'Chờ duyệt'`, `'Mới tiếp nhận'`, `'Đã ghi nhận'`), forbidding ghost fields or pre-approved spoofing.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read of `/users/1` or `/users_by_email/huyne1819@gmail.com` -> `PERMISSION_DENIED`.
2. Unauthenticated list of `/violations` or `/members` -> `PERMISSION_DENIED`.
3. `chidoitruong` querying `/violations` with `scope: 'Cá nhân'` -> `PERMISSION_DENIED`.
4. Self-privilege escalation: non-admin updating `/users_by_email/{ownEmail}` with `primaryRoleCode: 'admin'` -> `PERMISSION_DENIED`.
5. Unverified email claim (`email_verified: false`) attempting staff write -> `PERMISSION_DENIED`.
6. Public user listing `/contest_candidates` to harvest student names -> `PERMISSION_DENIED`.
7. Shadow field injection on `/suggestions`: `{ ..., isApproved: true, adminNote: 'hacked' }` -> `PERMISSION_DENIED`.
8. State shortcutting on `/congress_wishes`: public user submitting `status: 'Đã duyệt'` directly -> `PERMISSION_DENIED`.
9. Resource exhaustion / Value poisoning on `/suggestions`: 10KB `content` string or 500-char `docId` -> `PERMISSION_DENIED`.
10. Public user reading `/online_tests` to steal plaintext answer keys -> `PERMISSION_DENIED`.
11. Public user updating or deleting existing `/posts/{id}` or `/emulation_publications/{id}` -> `PERMISSION_DENIED`.
12. Locked user (`isLocked: true`) attempting to create a violation or read `/teams` -> `PERMISSION_DENIED`.
