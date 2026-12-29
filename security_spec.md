# Security Specification — Future Leaders CBT App

## 1. Data Invariants
1. A user profile at `/users/{userId}` can only be created with `uid == request.auth.uid`, verified email matching token, and `subscriptionStatus == 'unpaid'`.
2. A student cannot self-approve `subscriptionStatus` to `'active'` or create arbitrary admin flags.
3. A payment submission at `/payments/{paymentId}` must have `amount == 3000`, `paymentMethod == 'OPay'`, `status == 'pending'`, and `userId == request.auth.uid` on creation.
4. Only the verified app owner/admin (`jacknicolas293@gmail.com` with `email_verified == true` or `/admins/{uid}`) may transition a payment from `'pending'` to `'approved'` or `'rejected'`, and `'approved'` is a terminal state.
5. Exam results at `/users/{userId}/examResults/{resultId}` are strictly owned by `userId`, bounded to `<= 180` questions and `0–400` JAMB score, and immutable after creation.
6. Flashcards at `/users/{userId}/flashcards/{cardId}` are strictly readable, writable, and deletable by the owning `userId` only.
7. All `list` rules enforce `resource.data.userId == request.auth.uid` (or `isAdmin()` for payments/users) without relying on client filters.

## 2. Dirty Dozen Attack Payloads (All Rejected with PERMISSION_DENIED)
1. **Self-Activation on Signup**: `POST /users/u1` with `{ subscriptionStatus: "active" }`.
2. **Role Injection**: `POST /users/u1` with extra shadow field `{ role: "admin" }`.
3. **Payment Amount Tampering**: `POST /payments/p1` with `{ amount: 1 }`.
4. **Payment Auto-Approval**: `POST /payments/p1` with `{ status: "approved" }`.
5. **Non-Admin Payment Approval**: `PATCH /payments/p1` by student setting `{ status: "approved" }`.
6. **Approved Payment Reversal**: `PATCH /payments/p1` changing `status` from `'approved'` to `'rejected'`.
7. **Cross-User Profile Read**: `GET /users/victim` by attacker.
8. **Cross-User Payment List**: `LIST /payments` without matching `userId` by non-admin.
9. **Spoofed Admin Email (Unverified)**: `PATCH /payments/p1` with `email: "jacknicolas293@gmail.com"` and `email_verified: false`.
10. **Exam Score Tampering**: `PATCH /users/u1/examResults/r1` setting `{ jambScore: 400 }`.
11. **ID Poisoning**: `POST /users/u1/flashcards/<150-char invalid id>` with spaces or slashes.
12. **Client Timestamp Forgery**: `POST /users/u1/flashcards/c1` with past `createdAt` not equal to `request.time`.
