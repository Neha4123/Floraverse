# Floraverse Security Specification

## 1. Data Invariants
1. Public catalog entries in `/flowers/{flowerId}` are readable by anyone, and writable strictly by verified administrators (`isAdmin()`).
2. Community submissions in `/submissions/{submissionId}` can only be created by signed-in, email-verified users with `status == 'pending'`, `submittedBy == request.auth.uid`, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
3. Non-admin users may only list or read their own submissions (`resource.data.submittedBy == request.auth.uid`); administrators may list, read, and moderate all submissions.
4. Once a submission reaches a terminal state (`approved` or `rejected`), only an administrator may modify it.
5. User profiles in `/users/{userId}` isolate PII (`email`) to the account owner or an admin. Users cannot self-assign `role: 'admin'`.
6. The `/admins/{userId}` collection is strictly read-only for clients.
7. Every write enforces strict schema keys (`hasAll` + `hasOnly`), string `.size()` limits, URL scheme validation (`https://`), enum allowlists, and path ID validation (`isValidId()`).

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Submission**: Create `/submissions/s1` with `submittedBy: "other-uid"`.
2. **Status Shortcutting on Create**: Create `/submissions/s2` with `status: "approved"`.
3. **Self-Assigned Admin Role**: Create `/users/u1` with `role: "admin"`.
4. **Shadow Field Injection**: Create `/submissions/s3` with extra ghost field `isVerified: true`.
5. **Client Timestamp Forgery**: Create `/submissions/s4` with `createdAt: "2020-01-01T00:00:00Z"`.
6. **XSS URL Scheme**: Create `/submissions/s5` with `imageUrl: "javascript:alert(1)"`.
7. **ID Poisoning**: Create `/submissions/` with a 200-char ID or invalid characters (`$bad!`).
8. **Oversized Description**: Create `/submissions/s6` with a 5,000-character `description`.
9. **Unauthorized Moderation**: Non-admin user updates `/submissions/s1` setting `status: "approved"`.
10. **PII Read Leak**: User A reads `/users/userB`.
11. **Admin Registry Write**: Regular user writes `/admins/userA` with `{ active: true }`.
12. **Blanket Submission List**: Non-admin user lists `/submissions` without `where('submittedBy', '==', uid)`.
