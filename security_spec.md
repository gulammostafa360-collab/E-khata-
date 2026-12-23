# Tally Khata Security Specification

## 1. Data Invariants
1. Every document lives strictly under `/users/{userId}/...` where `userId == request.auth.uid`.
2. Write operations require a signed-in user with a verified Google/Gmail email (`request.auth.token.email_verified == true`).
3. No document may carry shadow/extra keys beyond the strict allowlist.
4. `ownerId`, `createdAt`, and `contactId` (for transactions) are immutable once created.
5. `createdAt` and `updatedAt` must equal `request.time` (server timestamp).
6. Creating a transaction requires the referenced contact document under the same user's `/contacts/{contactId}` to exist.
7. Every string field enforces strict `.size()` bounds; numeric amounts enforce `>= 0 && <= 1000000000`.
8. Document IDs must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
9. `allow list` queries strictly validate `resource.data.ownerId == request.auth.uid` and path ownership.

## 2. Dirty Dozen Malicious Payloads
1. Unauthenticated read/write to `/users/u1/contacts/c1`.
2. Cross-user read: user `u2` reading `/users/u1/contacts/c1`.
3. Identity spoofing: user `u1` creating a contact with `ownerId: "u2"`.
4. Unverified email write: user `u1` with `email_verified: false` creating a transaction.
5. Shadow field injection: creating a contact with extra key `isAdmin: true`.
6. Oversized string DoS: contact `name` longer than 120 characters.
7. Negative amount injection: transaction with `given: -500`.
8. Orphaned transaction: creating transaction with non-existent `contactId`.
9. Client timestamp forgery: creating contact with `createdAt: "2020-01-01T00:00:00Z"`.
10. Immutable owner hijack: updating `ownerId` on an existing contact.
11. ID poisoning: creating document with 200-char or special-char document ID.
12. Invalid enum value: creating contact with `type: "admin"`.
