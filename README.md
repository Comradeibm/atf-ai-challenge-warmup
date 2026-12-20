# TaskFlow — ATF AI Challenge Warmup

A responsive task manager with user accounts, custom lists, editable tasks, and cloud database persistence.

## Features
- Email/password registration, login, and logout using Supabase Auth.
- Per-user task data protected by PostgreSQL Row Level Security (RLS).
- Create, rename, and delete custom task lists.
- Add, edit, complete, search, and delete tasks.
- Task notes, due dates, priorities, and dashboard statistics.
- Persistent cloud storage across browsers and devices.
- Responsive desktop and mobile layout.

## Stack
Next.js 14, React, TypeScript, Tailwind-free custom CSS, Lucide React, Supabase Auth, and Supabase PostgreSQL.

## Environment variables
Create `.env.local` in the project root:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

The publishable key is designed for browser use. Database access is protected by Row Level Security. Never expose a Supabase secret/service-role key in client-side code.

#Live Demo

Visit the live application: https://atf-ai-challenge-warmup.vercel.app


## Run locally
Requires Node.js 18.17+ and npm.

```bash
npm install
npm run dev
```

Visit http://localhost:3000.

## Database
The Supabase project requires the `public.task_lists` and `public.tasks` tables. Both tables have RLS enabled and policies that restrict each authenticated user to their own records. See the SQL migration applied to the linked Supabase project.

## Email confirmation
If email confirmation is enabled in Supabase Auth, new users must confirm their email before logging in. Configure the Supabase Auth Site URL and redirect URLs to include the production Vercel domain and local development URL.

## Deployment
Connect this repository to Vercel and add the two environment variables above to Production, Preview, and Development. Pushes to the production branch trigger a Vercel deployment.

Repository: https://github.com/Comradeibm/atf-ai-challenge-warmup
