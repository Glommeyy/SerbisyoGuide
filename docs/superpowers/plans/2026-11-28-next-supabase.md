# SerbisyoGuide Next.js and Supabase Implementation Plan

**Goal:** Deliver scope steps 1?6 on a dedicated migration branch.

**Architecture:** Next.js App Router renders the resident catalog and authentication/admin pages. Supabase owns data, authentication, role checks and checklist persistence. The static prototype remains available on feature/1.

**Tech Stack:** Next.js, TypeScript, Tailwind CSS, Supabase Auth and PostgreSQL.
**Spec:** Approved six-step migration in the project chat.

- [x] Define a configurable Panabo City pilot barangay and three demo records.
- [x] Scaffold Next.js and reuse prototype styling and checklist behavior.
- [x] Create checked-in migrations, demo seeding, and database permission tests.
- [x] Add resident accounts and protect admin operations at both server and database boundaries.
- [x] Connect keyword search, service information, ordered guides, and saved checklist progress.
- [x] Add atomic catalog create/edit, draft visibility, verification confirmation, publication and deletion.
- [x] Verify local build and tests, and document configuration and the pending barangay sign-off.
