-- Migration: Setup reference-docs bucket and policies
-- Description: Creates the private bucket and configures RLS for reading, uploading, and deleting based on user roles and site scopes.

-- 1. Create the bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('reference-docs', 'reference-docs', false)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS on storage.objects (Skipped to avoid ownership errors, RLS is default)

-- 2. Drop existing policies if any (to allow re-running)
DROP POLICY IF EXISTS "Cho phép xem reference-docs theo phân quyền" ON storage.objects;
DROP POLICY IF EXISTS "Cho phép admin upload reference-docs" ON storage.objects;
DROP POLICY IF EXISTS "Cho phép admin xóa reference-docs" ON storage.objects;

-- 3. Policies for storage.objects

-- SELECT/READ: Authenticated users can read if they are admin OR have the site scope.
-- The path format is: reference/<scope>/<yyyy-mm-dd>/<uuid>_<filename>
-- where <scope> is either 'ALL' or a site_id.
CREATE POLICY "Cho phép xem reference-docs theo phân quyền"
    ON storage.objects
    FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'reference-docs' AND
        (
            get_user_role() = 'admin' OR 
            (storage.foldername(name))[2] = 'ALL' OR 
            user_has_site((storage.foldername(name))[2]) = true
        )
    );

-- INSERT/UPLOAD: Only Admins can upload
CREATE POLICY "Cho phép admin upload reference-docs"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'reference-docs' AND
        get_user_role() = 'admin'
    );

-- DELETE: Only Admins can delete
CREATE POLICY "Cho phép admin xóa reference-docs"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'reference-docs' AND
        get_user_role() = 'admin'
    );

-- UPDATE: Only Admins can update (if needed for replacing files)
CREATE POLICY "Cho phép admin update reference-docs"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'reference-docs' AND
        get_user_role() = 'admin'
    );
