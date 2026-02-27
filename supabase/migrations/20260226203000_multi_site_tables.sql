-- Migration: Multi-site tables setup
-- 1) Create public.sites
CREATE TABLE IF NOT EXISTS public.sites (
    id text primary key,
    name text not null,
    created_at timestamptz default now()
);

-- Insert seed data
INSERT INTO public.sites (id, name) VALUES 
('RG1', 'Nhà máy Tinh Lợi 1'),
('RG2', 'Nhà máy Tinh Lợi 2'),
('RG3', 'Nhà máy Tinh Lợi 3'),
('RG5', 'Nhà máy Tinh Lợi 5'),
('CSVL', 'Nhà máy CSVL')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;

-- 2) Create public.profile_sites
CREATE TABLE IF NOT EXISTS public.profile_sites (
    id uuid primary key default gen_random_uuid(),
    profile_id uuid references public.profiles(id) on delete cascade,
    site_id text references public.sites(id) on delete cascade,
    is_default boolean default false,
    unique(profile_id, site_id)
);

ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_sites ENABLE ROW LEVEL SECURITY;
