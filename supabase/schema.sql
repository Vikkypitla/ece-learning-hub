-- Run this in Supabase SQL Editor after creating your project.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  subject_id text not null,
  kind text not null check (kind in ('notes','short')),
  file_name text not null,
  storage_path text not null,
  created_at timestamptz not null default now(),
  unique(subject_id, kind)
);
alter table public.profiles enable row level security;
alter table public.materials enable row level security;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;
create policy "Users can read own profile" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "Users can create own student profile" on public.profiles for insert to authenticated with check (id = auth.uid() and role = 'student');
create policy "Users can update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = 'student');
create policy "Authenticated users can view materials metadata" on public.materials for select to authenticated using (true);
create policy "Admins can insert materials" on public.materials for insert to authenticated with check (public.is_admin());
create policy "Admins can update materials" on public.materials for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins can delete materials" on public.materials for delete to authenticated using (public.is_admin());
-- Profile row creation after signup. Metadata is user-provided; role is always student.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$ begin
 insert into public.profiles(id, full_name, phone, role)
 values(new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone', 'student');
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();
-- Create a PRIVATE storage bucket. No public URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('study-pdfs','study-pdfs',false,52428800,array['application/pdf'])
on conflict (id) do update set public=false;
create policy "Authenticated users can read private study PDFs" on storage.objects
for select to authenticated using (bucket_id = 'study-pdfs');
create policy "Only admins can upload study PDFs" on storage.objects
for insert to authenticated with check (bucket_id = 'study-pdfs' and public.is_admin());
create policy "Only admins can update study PDFs" on storage.objects
for update to authenticated using (bucket_id = 'study-pdfs' and public.is_admin()) with check (bucket_id = 'study-pdfs' and public.is_admin());
create policy "Only admins can delete study PDFs" on storage.objects
for delete to authenticated using (bucket_id = 'study-pdfs' and public.is_admin());
-- IMPORTANT: After creating the admin user via the website, run the UPDATE below
-- with the actual auth.users UUID. Never make the role editable from the public UI.
