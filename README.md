# SerbisyoGuide

SerbisyoGuide helps residents identify barangay services, review requirements, and track their preparation. This branch migrates the original prototype to Next.js App Router, React, TypeScript, Tailwind CSS, Supabase Auth, and PostgreSQL. The original browser-only prototype is available on feature/1.

## Development setup

1. Use Node.js 22 and install dependencies with `npm ci`.
2. Create or select a development Supabase project. Apply the SQL files in `supabase/migrations` in filename order through the Supabase SQL editor or your migration workflow. Run `supabase/seed.sql` to load the three demo services.
3. Copy `.env.example` to `.env.local`. Set the project URL, publishable key, and site URL. In Supabase Auth, add `http://localhost:3000/auth/callback` to the redirect allowlist for development. For a hosted instance, set SITE_URL to that instance and allow its exact /auth/callback URL.
4. Start the app with `npm run dev` and open http://localhost:3000. The service directory is public. Sign in to view requirements, application steps, and eligibility or to save checklist progress.
5. Create and confirm a staff user through Supabase Auth. A project maintainer can authorize the account by copying its user UUID from the Auth Users page, then running this in the Supabase SQL editor:

   ```sql
   insert into public.service_admins (user_id)
   values ('REPLACE_WITH_AUTH_USER_UUID'::uuid);
   ```

   The admin dashboard appears in navigation after sign-in. The application uses a publishable key and authenticated user sessions. Keep any administrative key out of the app and repository.

## Pilot and publishing

The seed data uses one placeholder Panabo City barangay and includes Barangay Clearance, Certificate of Residency, and Certificate of Indigency. All three are labeled illustrative demos. When a partner is confirmed, update the barangay name in the database and have personnel verify the description, eligibility, documents, conditional rules, and steps. Use the dashboard to save drafts or publish approved information. The verification checkbox records the administrator's confirmation and timestamp. This version uses a single administrator publishing flow.

Editing a service creates a new checklist revision. When a resident opens an updated service, they see the new requirements and can save new progress. Deleting a service removes associated requirements, steps, and saved progress. Browser data from the original prototype stays separate from account progress.

## Verification

- `npm test` runs resident rule tests and the legacy prototype suite.
- `npm run typecheck` checks TypeScript.
- `npm run build` builds the application for deployment.
- On a development database with the migration and seed applied, run `psql -v ON_ERROR_STOP=1 -f supabase/tests/catalog.sql` with your connection configuration. The test transaction rolls back its changes.
- For hosted acceptance, create two residents and one administrator. Verify registration, email confirmation, sign-in/out, checklist reload in a second browser, resident-by-resident separation, staff CRUD, and public visibility after publication.
- To verify password reset, use **Forgot password?** on the account page. Open the email in the same browser, set a new password, and sign in with it. Reset emails use the existing `/auth/callback` allowlist entry and the Supabase Reset Password template's default `{{ .ConfirmationURL }}` link. Configure custom SMTP in Supabase to deliver reset emails to users outside the project team.

## Service assistant

The bilingual Service Assistant uses the Next.js POST route at /api/service-assistant to match common English and Filipino questions against published, verified, non-demo Supabase records. It uses the signed-in user's normal Supabase permissions, including the sign-in requirement for viewing document details. Requirement names and notes display as entered by barangay staff, and the assistant translates its interface and condition labels. Kerwin can use a local language model to identify the service and classify the question. It falls back to built-in matching when the model is unavailable. Answers use verified database content, including the Eligibility field for residency questions.

To test with Supabase configured, sign in and select the circular Kerwin chat button in the bottom-right corner. Ask "What document do I need for a job?" or "Ano ang mga kailangan para sa patunay ng tirahan?" A matching verified record should appear along with its checklist link. Ask "Magkano ang barangay clearance?" or "Clearance or residency?" to check that uncertain questions refer you to barangay personnel. The initial seed records are demo entries, so the assistant will refer questions to personnel until appropriate verified services are published.

### Enable Kerwin's local AI model

1. Install Ollama for Windows from https://ollama.com/download/windows.
2. In PowerShell, download the model with `ollama pull qwen2.5:1.5b`.
3. Add `KERWIN_OLLAMA_MODEL=qwen2.5:1.5b` to the project's `.env.local` and restart the Next.js server. Ollama must be running on the same machine as Next.js at `127.0.0.1:11434`.
4. Sign in and ask Kerwin about a published and verified service. For example, ask “Ilang taon dapat nakatira sa barangay para makakuha ng Certificate of Indigency?” Enter any verified residency period in that service's Eligibility field. Use a complete statement such as “Applicants must have lived in the barangay for at least …” with the actual period confirmed by staff.

The local model receives the question and service identifiers, names, and barangay names. It returns a service ID and question type. Kerwin renders official text from Supabase. A standard hosted Vercel deployment uses the built-in fallback because it cannot reach the Ollama service on your PC.
