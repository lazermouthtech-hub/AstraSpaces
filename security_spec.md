# Security Specification: 10Apples Firebase Integration

## 1. Data Invariants
1. **User Identity Invariant**: A user document at `/users/{userId}` can only be created or read by the authenticated user whose `request.auth.uid == userId` or by an authorized platform administrator. Non-admin users can never self-assign elevated roles (`admin`, `super_admin`, `operations_manager`, `sales_advisor`) or unsuspend themselves.
2. **Project Ownership Invariant**: A custom modular home project at `/users/{userId}/projects/{projectId}` strictly belongs to `userId`. No non-admin user can read, list, create, update, or delete projects belonging to another user.
3. **Bootstrapped & Delegated Admin Invariant**: `jude@10apples.com` and `lazermouthtech@gmail.com` with `request.auth.token.email_verified == true` are bootstrapped super admins. Additional admins are strictly verified via `/admins/{request.auth.uid}` where `status == 'active'`.
4. **Directory & Audit Isolation**: `/platform_users/{memberId}` and `/admins/{adminId}` contain PII (`email`, `phone`) and authorization metadata; only verified administrators can create, update, delete, or list them (and users can only `get` their own matched record). `/admin_audit_logs/{logId}` is append-only by admins and immutable after creation.
5. **Contact Inquiry PII & Triage Invariant**: Visitors can create validated documents in `/contact_inquiries/{inquiryId}` only with `status == 'new'`, server timestamps (`request.time`), and no internal `adminNotes`. Reading, listing, updating (`status`, `adminNotes`, `updatedAt`), or deleting inquiries is strictly restricted to verified admins (`isAdmin()` / `isBootstrappedAdmin()`).
6. **Default Deny Catch-all**: Any path outside explicit `/users`, `/users/{userId}/projects`, `/admins`, `/platform_users`, `/admin_audit_logs`, and `/contact_inquiries` rules is rejected.

## 2. The Dirty Dozen Payloads (Rejection Matrix)
1. **Unauthenticated Profile Write**: Anonymous or missing auth token attempting to create or modify `/users/{userId}` or `/admins/{adminId}` (`PERMISSION_DENIED`).
2. **Cross-User Profile Hijack**: Authenticated customer `user_A` attempting to read or write `/users/user_B` (`PERMISSION_DENIED`).
3. **Self-Service Role Escalation**: Authenticated customer attempting to create `/users/{uid}` with `role: 'admin'` or update `role: 'super_admin'` (`PERMISSION_DENIED`).
4. **Email Spoofing Attack**: Unverified account (`email_verified == false`) attempting to pass admin email checks (`PERMISSION_DENIED`).
5. **Non-Admin Directory Write**: Customer attempting to add themselves into `/admins/{uid}` or `/platform_users/{id}` (`PERMISSION_DENIED`).
6. **Cross-User Project Read/Write**: Customer `user_A` querying or modifying `/users/user_B/projects` (`PERMISSION_DENIED`).
7. **Path Traversal / ID Poisoning**: Document ID containing illegal characters or exceeding 128 chars (`PERMISSION_DENIED`).
8. **Oversized String Injection**: Injecting a >128 char string into `fullName`, >1500 char string into `message`, or >512 char string into `notes` (`PERMISSION_DENIED`).
9. **Ghost Field Injection**: Adding undocumented keys (`isVerified: true`, `superSecret: 1`, or `adminNotes` during public `/contact_inquiries` create) (`PERMISSION_DENIED`).
10. **Customer Collection Scraping**: Non-admin user attempting `get` or `list` query against `/users`, `/admins`, `/platform_users`, `/admin_audit_logs`, or `/contact_inquiries` (`PERMISSION_DENIED`).
11. **Audit Log & Inquiry Timestamp Tampering**: Attempting to update or delete `/admin_audit_logs/{logId}`, or forging `createdAt`/`status: 'resolved'` on `/contact_inquiries` create (`PERMISSION_DENIED`).
12. **Self-Lockout Admin Deletion**: Admin attempting to delete their own `/admins/{request.auth.uid}` record (`PERMISSION_DENIED`).
