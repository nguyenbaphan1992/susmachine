-- Migration: Multi-site RLS updates

-- 1) Helper functions
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_user_default_site()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT site_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.user_has_site(check_site text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  has_site boolean;
  has_any_site boolean;
  default_site text;
BEGIN
  SELECT EXISTS (SELECT 1 FROM public.profile_sites WHERE profile_id = auth.uid()) INTO has_any_site;
  IF has_any_site THEN
    SELECT EXISTS (
      SELECT 1 FROM public.profile_sites WHERE profile_id = auth.uid() AND site_id = check_site
    ) INTO has_site;
    RETURN has_site;
  ELSE
    SELECT site_id INTO default_site FROM public.profiles WHERE id = auth.uid();
    RETURN default_site = check_site;
  END IF;
END;
$$;

-- Drop existing policies to cleanly recreate
DROP POLICY IF EXISTS "Anyone can view sites" ON public.sites;

DROP POLICY IF EXISTS "Users can view their own profile_sites" ON public.profile_sites;
DROP POLICY IF EXISTS "Admin and HSE can insert profile_sites" ON public.profile_sites;
DROP POLICY IF EXISTS "Admin and HSE can update profile_sites" ON public.profile_sites;
DROP POLICY IF EXISTS "Admin and HSE can delete profile_sites" ON public.profile_sites;
DROP POLICY IF EXISTS "Admins can delete profile_sites" ON public.profile_sites;
DROP POLICY IF EXISTS "Admins can insert profile_sites" ON public.profile_sites;
DROP POLICY IF EXISTS "Admins can update profile_sites" ON public.profile_sites;

DROP POLICY IF EXISTS "Users can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admin can delete profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admin can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;

DROP POLICY IF EXISTS "Users can view assets" ON public.assets;
DROP POLICY IF EXISTS "Users can insert assets" ON public.assets;
DROP POLICY IF EXISTS "Users can update assets" ON public.assets;
DROP POLICY IF EXISTS "Users can delete assets" ON public.assets;
DROP POLICY IF EXISTS "Users can view assets in their site" ON public.assets;
DROP POLICY IF EXISTS "Engineering/HSE/Admin can insert assets" ON public.assets;
DROP POLICY IF EXISTS "Engineering/HSE/Admin can update assets" ON public.assets;
DROP POLICY IF EXISTS "Admin can delete assets" ON public.assets;

DROP POLICY IF EXISTS "Users can view asset events" ON public.asset_events;
DROP POLICY IF EXISTS "Users can insert asset events" ON public.asset_events;
DROP POLICY IF EXISTS "Users can update asset events" ON public.asset_events;
DROP POLICY IF EXISTS "Users can delete asset events" ON public.asset_events;
DROP POLICY IF EXISTS "Users can view events in their site" ON public.asset_events;
DROP POLICY IF EXISTS "Engineering/HSE/Admin can insert events" ON public.asset_events;
DROP POLICY IF EXISTS "Engineering/HSE/Admin can update events" ON public.asset_events;
DROP POLICY IF EXISTS "Admin can delete events" ON public.asset_events;

DROP POLICY IF EXISTS "Users can view asset documents" ON public.asset_documents;
DROP POLICY IF EXISTS "Users can insert asset documents" ON public.asset_documents;
DROP POLICY IF EXISTS "Users can update asset documents" ON public.asset_documents;
DROP POLICY IF EXISTS "Users can delete asset documents" ON public.asset_documents;
DROP POLICY IF EXISTS "Users can view documents in their site" ON public.asset_documents;
DROP POLICY IF EXISTS "Engineering/HSE/Admin can insert documents" ON public.asset_documents;
DROP POLICY IF EXISTS "Engineering/HSE/Admin can update documents" ON public.asset_documents;
DROP POLICY IF EXISTS "HSE/Admin can delete documents" ON public.asset_documents;


-- 2) Profiles, Profile_sites, Sites
-- sites: a đăng nhập cũng SELECT được
CREATE POLICY "Anyone can select sites" ON public.sites FOR SELECT USING (true);

-- profile_sites: user SELECT được site của mình; role hse/admin được CRUD
CREATE POLICY "User can view own profile sites" ON public.profile_sites FOR SELECT USING (
  profile_id = auth.uid() OR public.get_user_role() IN ('admin', 'hse')
);
CREATE POLICY "Admin HSE insert profile sites" ON public.profile_sites FOR INSERT WITH CHECK (
  public.get_user_role() IN ('admin', 'hse')
);
CREATE POLICY "Admin HSE update profile sites" ON public.profile_sites FOR UPDATE USING (
  public.get_user_role() IN ('admin', 'hse')
);
CREATE POLICY "Admin HSE delete profile sites" ON public.profile_sites FOR DELETE USING (
  public.get_user_role() IN ('admin', 'hse')
);

-- profiles: user SELECT own; hse/admin SELECT all
CREATE POLICY "User view own profile or Admin HSE view all" ON public.profiles FOR SELECT USING (
  id = auth.uid() OR public.get_user_role() IN ('admin', 'hse')
);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (
  id = auth.uid() OR public.get_user_role() = 'admin'
);


-- 3) Assets
CREATE POLICY "Users view assets by site" ON public.assets FOR SELECT USING (
  user_has_site(site_id)
);

CREATE POLICY "Users insert assets by site" ON public.assets FOR INSERT WITH CHECK (
  (public.get_user_role() IN ('hse', 'admin') AND user_has_site(site_id)) OR
  (public.get_user_role() = 'engineering' AND user_has_site(site_id) AND status NOT IN ('locked', 'scrapped'))
);

CREATE POLICY "Users update assets by site" ON public.assets FOR UPDATE USING (
  (public.get_user_role() IN ('hse', 'admin') AND user_has_site(site_id)) OR
  (public.get_user_role() = 'engineering' AND user_has_site(site_id))
) WITH CHECK (
  (public.get_user_role() IN ('hse', 'admin') AND user_has_site(site_id)) OR
  (public.get_user_role() = 'engineering' AND user_has_site(site_id) AND status NOT IN ('locked', 'scrapped'))
);

CREATE POLICY "Users delete assets by site" ON public.assets FOR DELETE USING (
  (public.get_user_role() IN ('hse', 'admin') AND user_has_site(site_id)) OR
  (public.get_user_role() = 'engineering' AND user_has_site(site_id))
);


-- 4) Asset Events & Documents
CREATE POLICY "Users view asset events" ON public.asset_events FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.assets a WHERE a.id = asset_id AND user_has_site(a.site_id))
);
CREATE POLICY "Users insert asset events" ON public.asset_events FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.assets a WHERE a.id = asset_id AND user_has_site(a.site_id) AND public.get_user_role() IN ('admin', 'hse', 'engineering'))
);
CREATE POLICY "Users update asset events" ON public.asset_events FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.assets a WHERE a.id = asset_id AND user_has_site(a.site_id) AND public.get_user_role() IN ('admin', 'hse', 'engineering'))
);
CREATE POLICY "Users delete asset events" ON public.asset_events FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.assets a WHERE a.id = asset_id AND user_has_site(a.site_id) AND public.get_user_role() IN ('admin', 'hse', 'engineering'))
);

CREATE POLICY "Users view asset documents" ON public.asset_documents FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.assets a WHERE a.id = asset_id AND user_has_site(a.site_id))
);
CREATE POLICY "Users insert asset documents" ON public.asset_documents FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.assets a WHERE a.id = asset_id AND user_has_site(a.site_id) AND public.get_user_role() IN ('admin', 'hse', 'engineering'))
);
CREATE POLICY "Users update asset documents" ON public.asset_documents FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.assets a WHERE a.id = asset_id AND user_has_site(a.site_id) AND public.get_user_role() IN ('admin', 'hse', 'engineering'))
);
CREATE POLICY "Users delete asset documents" ON public.asset_documents FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.assets a WHERE a.id = asset_id AND user_has_site(a.site_id) AND public.get_user_role() IN ('admin', 'hse', 'engineering'))
);
