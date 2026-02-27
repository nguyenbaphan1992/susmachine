-- Migration: Create reference_docs table
-- Description: Table for storing reference documents like legal, guidelines, etc.

CREATE TABLE public.reference_docs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    doc_type TEXT NOT NULL DEFAULT 'legal', -- 'legal' | 'guideline' | 'other'
    summary TEXT,
    link_url TEXT,
    file_path TEXT,
    site_id TEXT, -- null = all sites, or specific site id
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX reference_docs_site_id_idx ON public.reference_docs (site_id);
CREATE INDEX reference_docs_doc_type_idx ON public.reference_docs (doc_type);
CREATE INDEX reference_docs_created_at_idx ON public.reference_docs (created_at DESC);

-- Enable RLS
ALTER TABLE public.reference_docs ENABLE ROW LEVEL SECURITY;

-- Policies

-- SELECT: Authenticated users can read all global docs (site_id is null) or docs for their allowed sites
CREATE POLICY "Cho phép xem reference_docs theo phân quyền"
    ON public.reference_docs
    FOR SELECT
    TO authenticated
    USING (
        site_id IS NULL OR user_has_site(site_id) = true
    );

-- INSERT: Only Admins can insert
CREATE POLICY "Cho phép admin tạo reference_docs"
    ON public.reference_docs
    FOR INSERT
    TO authenticated
    WITH CHECK (
        get_user_role() = 'admin'
    );

-- UPDATE: Only Admins can update
CREATE POLICY "Cho phép admin cập nhật reference_docs"
    ON public.reference_docs
    FOR UPDATE
    TO authenticated
    USING (
        get_user_role() = 'admin'
    );

-- DELETE: Only Admins can delete
CREATE POLICY "Cho phép admin xóa reference_docs"
    ON public.reference_docs
    FOR DELETE
    TO authenticated
    USING (
        get_user_role() = 'admin'
    );

-- Trigger to automatically set updated_at
CREATE TRIGGER set_reference_docs_updated_at
    BEFORE UPDATE ON public.reference_docs
    FOR EACH ROW
    EXECUTE FUNCTION handle_updated_at();
