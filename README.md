# FormRadar India

Next.js (App Router) + Tailwind CSS + Supabase.

```bash
npm install
npm run dev     # http://localhost:3000
```

Supabase URL and publishable key are read from `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`) and fall back to the project's values in `lib/supabase.ts`.

## Supabase setup (run once in the SQL editor)

```sql
-- Anyone can read opportunities
alter table opportunities enable row level security;
create policy "public read opportunities" on opportunities for select using (true);

-- Each signed-in user manages only their own profile
alter table student_profiles enable row level security;
create policy "own profile read"   on student_profiles for select using (auth.uid() = user_id);
create policy "own profile insert" on student_profiles for insert with check (auth.uid() = user_id);
create policy "own profile update" on student_profiles for update using (auth.uid() = user_id);

-- Needed for the upsert on user_id
alter table student_profiles add constraint student_profiles_user_id_key unique (user_id);
```
(Skip the last line if `user_id` is already the primary key or unique.)

## Layout
- `lib/eligibility.ts`: the TypeScript eligibility engine
- `components/ProfileForm.tsx`, `components/Dashboard.tsx`, `components/AuthPanel.tsx`
- `app/page.tsx`: view switching, Guest Mode (localStorage) and Supabase sync
