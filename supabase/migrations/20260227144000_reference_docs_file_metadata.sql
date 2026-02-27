-- Migration: Add file metadata to reference_docs
-- Description: Adds file_name, file_size, and mime_type columns to public.reference_docs for R5C.

ALTER TABLE public.reference_docs
ADD COLUMN file_name TEXT,
ADD COLUMN file_size BIGINT,
ADD COLUMN mime_type TEXT;
