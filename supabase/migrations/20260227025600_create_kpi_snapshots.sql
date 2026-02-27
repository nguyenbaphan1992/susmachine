-- Tạo bảng kpi_snapshots
CREATE TABLE IF NOT EXISTS public.kpi_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id TEXT NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
    period_type TEXT NOT NULL CHECK (period_type IN ('month', 'year')),
    period_value TEXT NOT NULL,
    total INT NOT NULL,
    ok_count INT NOT NULL,
    due_soon_count INT NOT NULL,
    overdue_count INT NOT NULL,
    declared_count INT NOT NULL,
    not_declared_count INT NOT NULL,
    locked_count INT NOT NULL,
    due_soon_days INT NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(site_id, period_type, period_value)
);

-- Kích hoạt RLS
ALTER TABLE public.kpi_snapshots ENABLE ROW LEVEL SECURITY;

-- Policy: Mọi người có thể SELECT (nếu có quyền trên site thông qua user_has_site)
CREATE POLICY "Cho phép tài khoản xem snapshot theo site được phân quyền" ON public.kpi_snapshots
    FOR SELECT TO authenticated
    USING (
         public.user_has_site(site_id)
    );

-- Policy: Admin/HSE có thể INSERT (nếu có quyền trên site)
CREATE POLICY "Chỉ Admin/HSE mới có quyền ghi đè và tạo snapshot theo site hỗ trợ" ON public.kpi_snapshots
    FOR INSERT TO authenticated
    WITH CHECK (
        public.get_user_role() IN ('admin', 'hse') AND public.user_has_site(site_id)
    );

-- Policy: Admin/HSE có thể UPDATE (nếu có quyền trên site)
CREATE POLICY "Chỉ Admin/HSE mới có quyền update snapshot" ON public.kpi_snapshots
    FOR UPDATE TO authenticated
    USING (
        public.get_user_role() IN ('admin', 'hse') AND public.user_has_site(site_id)
    );
