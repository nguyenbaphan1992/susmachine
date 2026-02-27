-- 1. Create site_settings table
CREATE TABLE IF NOT EXISTS public.site_settings (
    site_id text PRIMARY KEY REFERENCES public.sites(id) ON DELETE CASCADE,
    due_soon_days int NOT NULL DEFAULT 30,
    overdue_lock_enabled boolean NOT NULL DEFAULT false,
    updated_at timestamptz DEFAULT now()
);

-- 2. Enable RLS
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies
-- Mọi user đăng nhập đều có thể xem cấu hình (để hiển thị cảnh báo, vv)
CREATE POLICY "Cho phép tất cả authenticated user xem site_settings"
    ON public.site_settings
    FOR SELECT
    TO authenticated
    USING (true);

-- Chỉ admin/hse mới được cập nhật, và chỉ cập nhật cho site họ được phân quyền
CREATE POLICY "Cho phép admin và hse cập nhật site_settings của nhà máy được phân quyền"
    ON public.site_settings
    FOR UPDATE
    TO authenticated
    USING (
        (auth.jwt() -> 'user_metadata' ->> 'role' IN ('admin', 'hse'))
        AND
        public.user_has_site(site_id)
    )
    WITH CHECK (
        (auth.jwt() -> 'user_metadata' ->> 'role' IN ('admin', 'hse'))
        AND
        public.user_has_site(site_id)
    );

-- 4. Seed 5 nhà máy (RG1, RG2, RG3, RG5, CSVL)
INSERT INTO public.site_settings (site_id, due_soon_days, overdue_lock_enabled)
VALUES 
    ('RG1', 30, false),
    ('RG2', 30, false),
    ('RG3', 30, false),
    ('RG5', 30, false),
    ('CSVL', 30, false)
ON CONFLICT (site_id) DO NOTHING;
