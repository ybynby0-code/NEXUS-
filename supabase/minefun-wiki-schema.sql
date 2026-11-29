-- MineFun Wiki schema for the existing Ghgg Supabase project.
-- Public users can read published pages; signed-in users can create and edit pages.
-- The browser must only use the publishable key, never a service-role key.

create table public.wiki_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 120),
  category text not null check (category in ('초보자 가이드','아이템 도감','명령어','API / 개발','스크립트','업데이트','버그 제보')),
  summary text not null default '',
  content text not null default '',
  published boolean not null default true,
  views integer not null default 0 check (views >= 0),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index wiki_pages_category_updated_idx on public.wiki_pages(category, updated_at desc);
create index wiki_pages_updated_idx on public.wiki_pages(updated_at desc);

create table public.wiki_page_revisions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.wiki_pages(id) on delete cascade,
  title text not null,
  content text not null,
  category text not null,
  summary text not null default '',
  edited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index wiki_revisions_page_created_idx on public.wiki_page_revisions(page_id, created_at desc);

alter table public.wiki_pages enable row level security;
alter table public.wiki_page_revisions enable row level security;

grant select on public.wiki_pages to anon, authenticated;
grant insert, update, delete on public.wiki_pages to authenticated;
grant select on public.wiki_page_revisions to anon, authenticated;
grant insert on public.wiki_page_revisions to authenticated;

create policy "Wiki pages are readable by everyone"
on public.wiki_pages for select to anon, authenticated
using (published = true);

create policy "Signed-in users can create wiki pages"
on public.wiki_pages for insert to authenticated
with check ((select auth.uid()) = created_by and (select auth.uid()) = updated_by);

create policy "Signed-in users can edit wiki pages"
on public.wiki_pages for update to authenticated
using (true)
with check ((select auth.uid()) = updated_by);

create policy "Signed-in users can delete wiki pages"
on public.wiki_pages for delete to authenticated
using (true);

create policy "Wiki revision history is public"
on public.wiki_page_revisions for select to anon, authenticated
using (true);

create policy "Authenticated users can add revision snapshots"
on public.wiki_page_revisions for insert to authenticated
with check ((select auth.uid()) = edited_by);

create function public.capture_wiki_page_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.wiki_page_revisions(page_id, title, content, category, summary, edited_by)
  values (old.id, old.title, old.content, old.category, old.summary, auth.uid());
  return new;
end;
$$;

create trigger wiki_page_revision_before_update
before update on public.wiki_pages
for each row
when (old.title is distinct from new.title
  or old.content is distinct from new.content
  or old.category is distinct from new.category
  or old.summary is distinct from new.summary)
execute function public.capture_wiki_page_revision();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wiki-images', 'wiki-images', true, 8388608, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 8388608,
  allowed_mime_types = array['image/png','image/jpeg','image/webp','image/gif'];

create policy "Wiki images are publicly readable"
on storage.objects for select to anon, authenticated
using (bucket_id = 'wiki-images');

create policy "Signed-in users can upload wiki images"
on storage.objects for insert to authenticated
with check (bucket_id = 'wiki-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
