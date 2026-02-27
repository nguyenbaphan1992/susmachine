CREATE TABLE IF NOT EXISTS public.alert_settings (
    id uuid primary key default gen_random_uuid(),
    site_id text not null default 'RG1',
    recipient_email text not null,
    days_before int not null default 15,
    enabled boolean default true,
    created_at timestamptz default now()
);

CREATE TABLE IF NOT EXISTS public.alert_logs (
    id uuid primary key default gen_random_uuid(),
    asset_id uuid references public.assets(id) on delete cascade,
    due_date date not null,
    recipient_email text not null,
    sent_at timestamptz default now(),
    unique(asset_id, due_date, recipient_email)
);

ALTER TABLE public.alert_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alert_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow admin/hse select alert_settings" ON public.alert_settings
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'hse'))
  );

CREATE POLICY "Allow admin/hse insert alert_settings" ON public.alert_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'hse'))
  );

CREATE POLICY "Allow admin/hse update alert_settings" ON public.alert_settings
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'hse'))
  );

CREATE POLICY "Allow admin/hse delete alert_settings" ON public.alert_settings
  FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'hse'))
  );

CREATE POLICY "Allow admin/hse select alert_logs" ON public.alert_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND (profiles.role = 'admin' OR profiles.role = 'hse'))
  );
