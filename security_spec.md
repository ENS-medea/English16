# Security Specification & Payload TDD

## Data Invariants
1. **Admin Write Isolation**: Only verified signed-in admins (`request.auth.token.email_verified == true` and either bootstrapped owner email `clastyzoom2@gmail.com` or an existing `/admins/{uid}` document) may create, update, or delete `/slot_images/{imageId}`, update `/app_state/sync`, or modify `/admins/{userId}`.
2. **Author Identity Integrity**: Every `/slot_images/{imageId}` document must bind `authorUid == request.auth.uid`, and `/app_state/sync` must bind `updatedByUid == request.auth.uid`.
3. **Strict URL & Size Bounds**: Every `url` in `/slot_images/{imageId}` must start with `https://` (`size() <= 2048`), `caption` must be `<= 120` chars, `slotId` must be one of the 5 allowed member slot IDs, and document IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128`).
4. **Temporal Integrity**: `createdAt` on `/slot_images/{imageId}` and `/admins/{userId}`, and `updatedAt` on `/app_state/sync`, must strictly equal `request.time`.
5. **No Self-Privilege Escalation**: Non-admin signed-in users cannot create or update `/admins/{uid}` to grant themselves admin privileges.
6. **Public Read Scope**: `/slot_images` and `/app_state/sync` contain no PII (no email, phone, or address) and are readable by viewers so real-time presentation slides and images display across all connected devices.

## Dirty Dozen Rejection Scenarios
1. Unauthenticated create on `/slot_images/img1` -> PERMISSION_DENIED.
2. Signed-in non-admin create on `/slot_images/img1` -> PERMISSION_DENIED.
3. Admin with `email_verified == false` create on `/slot_images/img1` -> PERMISSION_DENIED.
4. Admin create on `/slot_images/img1` with spoofed `authorUid != request.auth.uid` -> PERMISSION_DENIED.
5. Admin create on `/slot_images/img1` with shadow extra field `isAdmin: true` -> PERMISSION_DENIED.
6. Admin create on `/slot_images/img1` with `javascript:alert(1)` URL -> PERMISSION_DENIED.
7. Admin create on `/slot_images/img1` with client-forged `createdAt` timestamp != `request.time` -> PERMISSION_DENIED.
8. Admin create on `/slot_images/img1` with invalid `slotId: "unknown"` -> PERMISSION_DENIED.
9. Signed-in non-admin create on `/admins/{ownUid}` (self-promotion) -> PERMISSION_DENIED.
10. Admin update on `/app_state/other_doc` (non-`sync` path) -> PERMISSION_DENIED.
11. Signed-in non-admin update on `/app_state/sync` -> PERMISSION_DENIED.
12. Unauthenticated or non-admin delete on `/slot_images/img1` -> PERMISSION_DENIED.
