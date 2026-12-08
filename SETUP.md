# ECE Learning Hub — Setup & Deployment

This is a functional React + Vite + Supabase starter. It includes the 11 ECE subjects, student signup/login, authenticated PDF viewing, and an administrator dashboard. You must connect your own Supabase project before the backend features work.

## 1. Requirements
- Node.js 20+
- A Supabase project (free tier is enough to start)
- A hosting provider such as Vercel, Netlify, or Cloudflare Pages

## 2. Configure Supabase
1. Create a project at https://supabase.com.
2. Open **SQL Editor** and run all of `supabase/schema.sql`.
3. In **Authentication → URL Configuration**, set your local URL (for development, `http://localhost:5173`) and your deployed website URL.
4. In **Project Settings → API**, copy the Project URL and anon/public key.
5. Copy `.env.example` to `.env` and fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Restart the dev server after changing `.env`.

Do not put a Supabase service-role key in any `VITE_` variable or frontend file.

## 3. Create the administrator
1. Start the app and register the administrator account using the admin email address you control.
2. In Supabase **Authentication → Users**, find that user's UUID.
3. In SQL Editor run this, replacing the UUID:
   ```sql
   update public.profiles
   set role = 'admin'
   where id = 'PASTE-AUTH-USER-UUID-HERE';
   ```
4. Sign out and sign back in. The Admin Dashboard should now appear.
5. Do not share the administrator password with students or put it in source code. Use a unique password and enable email confirmation / MFA where available.

The website intentionally does not hardcode the admin password. The administrator email alone does not grant admin permissions; the role must be assigned securely in Supabase.

## 4. Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (normally http://localhost:5173).

## 5. Upload materials
1. Log in with the administrator account.
2. Open **Admin Dashboard**.
3. Select subject and material type (Subject Notes or Short Notes).
4. Select a PDF and upload it.
5. Uploading another PDF for the same subject and type replaces the previous entry.

PDF files are stored in a private Supabase Storage bucket. Authenticated users can read materials; only users whose profile role is `admin` can upload, replace, or delete them.

## 6. Deploy
1. Push this folder to a private GitHub repository.
2. Import the repository into Vercel or Netlify.
3. Set the build command to `npm run build` and output directory to `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the hosting provider's environment variables.
5. Add the deployed domain to Supabase Auth URL Configuration.
6. Redeploy.

## Security notes and current limitations
- Supabase Row Level Security and Storage policies enforce administrator-only write/delete access.
- The app uses short-lived signed URLs (2 minutes) for PDF viewing. A signed URL can still be copied while valid; use an authenticated server-side streaming endpoint if you require stronger control.
- Hiding PDF viewer toolbar buttons is only a convenience. Browsers cannot reliably prevent screenshots, screen recording, printing through other means, or all forms of saving.
- The starter includes a simple email/password authentication flow. Configure email confirmation, password reset redirect URLs, rate limits, and MFA in Supabase before public launch.
- For production, consider moving PDF signing to a server endpoint that checks the user's session and material permissions, and add audit logs, upload size limits, and malware scanning.
- Do not expose the Supabase service-role key in frontend code.
