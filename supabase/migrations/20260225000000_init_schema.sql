-- Create custom types
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('admin', 'hse', 'engineering', 'viewer');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE event_status AS ENUM ('planned', 'done', 'verified');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  role user_role NOT NULL DEFAULT 'viewer',
  site_id text NOT NULL DEFAULT 'RG1',
  created_at timestamptz DEFAULT now()
);

-- Assets
CREATE TABLE IF NOT EXISTS public.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_code text NOT NULL,
  equipment_type text,
  location text,
  model text,
  serial text,
  year_made integer,
  manufacturer text,
  working_pressure text,
  capacity_or_rating text,
  is_strict_required boolean DEFAULT false,
  status text, 
  last_inspection_date date,
  next_due_date date,
  created_by uuid REFERENCES public.profiles(id),
  site_id text NOT NULL DEFAULT 'RG1',
  created_at timestamptz DEFAULT now(),
  UNIQUE (asset_code)
);

-- Asset Events
CREATE TABLE IF NOT EXISTS public.asset_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  event_type text,
  interval_months integer,
  planned_date date,
  performed_date date,
  result text,
  stamp_no text,
  agency text,
  notes text,
  next_due_date date,
  status event_status NOT NULL DEFAULT 'planned',
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now()
);

-- Asset Documents
CREATE TABLE IF NOT EXISTS public.asset_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  event_id uuid REFERENCES public.asset_events(id) ON DELETE SET NULL,
  doc_type text,
  doc_no text,
  issue_date date,
  expiry_date date,
  file_path text NOT NULL,
  uploaded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_site_id ON public.profiles(site_id);
CREATE INDEX IF NOT EXISTS idx_assets_site_id ON public.assets(site_id);
CREATE INDEX IF NOT EXISTS idx_assets_next_due_date ON public.assets(next_due_date);
CREATE INDEX IF NOT EXISTS idx_assets_asset_code ON public.assets(asset_code);
CREATE INDEX IF NOT EXISTS idx_assets_status ON public.assets(status);
CREATE INDEX IF NOT EXISTS idx_assets_equipment_type ON public.assets(equipment_type);
CREATE INDEX IF NOT EXISTS idx_asset_events_asset_id ON public.asset_events(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_events_performed_date ON public.asset_events(performed_date);

-- Functions for RLS
CREATE OR REPLACE FUNCTION get_current_user_site_id()
RETURNS text AS $$
  SELECT site_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_current_user_role()
RETURNS user_role AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_documents ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Users can view profiles from their own site" ON public.profiles;
CREATE POLICY "Users can view profiles from their own site"
  ON public.profiles FOR SELECT
  USING (site_id = get_current_user_site_id());

DROP POLICY IF EXISTS "Users can edit their own profile" ON public.profiles;
CREATE POLICY "Users can edit their own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

-- Assets Policies
DROP POLICY IF EXISTS "Users can view assets from their own site" ON public.assets;
CREATE POLICY "Users can view assets from their own site"
  ON public.assets FOR SELECT
  USING (site_id = get_current_user_site_id());

DROP POLICY IF EXISTS "Engineering, HSE, Admin can insert assets" ON public.assets;
CREATE POLICY "Engineering, HSE, Admin can insert assets"
  ON public.assets FOR INSERT
  WITH CHECK (
    site_id = get_current_user_site_id() AND 
    get_current_user_role() IN ('engineering', 'hse', 'admin')
  );

DROP POLICY IF EXISTS "Engineering, HSE, Admin can update assets" ON public.assets;
CREATE POLICY "Engineering, HSE, Admin can update assets"
  ON public.assets FOR UPDATE
  USING (
    site_id = get_current_user_site_id() AND 
    get_current_user_role() IN ('engineering', 'hse', 'admin')
  );

DROP POLICY IF EXISTS "Engineering, HSE, Admin can delete assets" ON public.assets;
CREATE POLICY "Engineering, HSE, Admin can delete assets"
  ON public.assets FOR DELETE
  USING (
    site_id = get_current_user_site_id() AND 
    get_current_user_role() IN ('engineering', 'hse', 'admin')
  );

-- Asset Events Policies
DROP POLICY IF EXISTS "Users can view events for their site's assets" ON public.asset_events;
CREATE POLICY "Users can view events for their site's assets"
  ON public.asset_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.assets a 
      WHERE a.id = asset_events.asset_id 
      AND a.site_id = get_current_user_site_id()
    )
  );

DROP POLICY IF EXISTS "Engineering can create planned/done events" ON public.asset_events;
CREATE POLICY "Engineering can create planned/done events"
  ON public.asset_events FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assets a 
      WHERE a.id = asset_events.asset_id 
      AND a.site_id = get_current_user_site_id()
    ) AND
    get_current_user_role() = 'engineering' AND 
    status IN ('planned', 'done')
  );

DROP POLICY IF EXISTS "HSE/Admin can create any events" ON public.asset_events;
CREATE POLICY "HSE/Admin can create any events"
  ON public.asset_events FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assets a 
      WHERE a.id = asset_events.asset_id 
      AND a.site_id = get_current_user_site_id()
    ) AND
    get_current_user_role() IN ('hse', 'admin')
  );

DROP POLICY IF EXISTS "Engineering can update to planned/done events" ON public.asset_events;
CREATE POLICY "Engineering can update to planned/done events"
  ON public.asset_events FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.assets a 
      WHERE a.id = asset_events.asset_id 
      AND a.site_id = get_current_user_site_id()
    ) AND
    get_current_user_role() = 'engineering' AND 
    status IN ('planned', 'done')
  );

DROP POLICY IF EXISTS "HSE/Admin can update any events (verify, lock/unlock)" ON public.asset_events;
CREATE POLICY "HSE/Admin can update any events (verify, lock/unlock)"
  ON public.asset_events FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.assets a 
      WHERE a.id = asset_events.asset_id 
      AND a.site_id = get_current_user_site_id()
    ) AND
    get_current_user_role() IN ('hse', 'admin')
  );

DROP POLICY IF EXISTS "Engineering, HSE, Admin can delete events" ON public.asset_events;
CREATE POLICY "Engineering, HSE, Admin can delete events"
  ON public.asset_events FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.assets a 
      WHERE a.id = asset_events.asset_id 
      AND a.site_id = get_current_user_site_id()
    ) AND
    get_current_user_role() IN ('engineering', 'hse', 'admin')
  );

-- Asset Documents Policies
DROP POLICY IF EXISTS "Users can view docs for their site's assets" ON public.asset_documents;
CREATE POLICY "Users can view docs for their site's assets"
  ON public.asset_documents FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.assets a 
      WHERE a.id = asset_documents.asset_id 
      AND a.site_id = get_current_user_site_id()
    )
  );

DROP POLICY IF EXISTS "Engineering, HSE, Admin can insert/update/delete docs" ON public.asset_documents;
CREATE POLICY "Engineering, HSE, Admin can insert/update/delete docs"
  ON public.asset_documents FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.assets a 
      WHERE a.id = asset_documents.asset_id 
      AND a.site_id = get_current_user_site_id()
    ) AND
    get_current_user_role() IN ('engineering', 'hse', 'admin')
  );
