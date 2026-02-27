import { supabase } from '../lib/supabase';

import { format } from 'date-fns';

export interface ReferenceFileMetadata {
    file_path: string;
    file_name: string;
    file_size: number;
    mime_type: string;
}

const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'];
const MAX_SIZE_MB = 25;

export const uploadReferenceFile = async (
    file: File,
    site_id: string | null
): Promise<ReferenceFileMetadata> => {
    try {
        // Validate user auth
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData?.user) {
            throw new Error('Chưa đăng nhập');
        }

        // Validate type
        if (!ALLOWED_TYPES.includes(file.type)) {
            throw new Error('Định dạng tệp không được hỗ trợ');
        }

        // Validate size
        if (file.size > MAX_SIZE_MB * 1024 * 1024) {
            throw new Error(`Kích thước tệp vượt quá ${MAX_SIZE_MB}MB`);
        }

        const scope = site_id ?? 'ALL';
        const dateStr = format(new Date(), 'yyyy-MM-dd');
        const safeFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const uuid = crypto.randomUUID();
        
        const path = `reference/${scope}/${dateStr}/${uuid}_${safeFileName}`;

        const { error: uploadError } = await supabase.storage
            .from('reference-docs')
            .upload(path, file, {
                cacheControl: '3600',
                upsert: false,
                contentType: file.type
            });

        if (uploadError) {
            console.error('Storage upload error:', uploadError);
            throw new Error('Lỗi khi tải tệp lên máy chủ');
        }

        return {
            file_path: path,
            file_name: file.name,
            file_size: file.size,
            mime_type: file.type,
        };

    } catch (error: any) {
        console.error('Lỗi upload tệp tham khảo:', error);
        throw error;
    }
};

export const getReferenceSignedUrl = async (file_path: string): Promise<string> => {
    try {
        const { data, error } = await supabase.storage
            .from('reference-docs')
            .createSignedUrl(file_path, 600); // 10 mins

        if (error || !data?.signedUrl) {
            throw new Error('Không thể tạo link tải tệp, vui lòng thử lại');
        }

        return data.signedUrl;
    } catch (error) {
        console.error('Lỗi lấy URL tệp:', error);
        throw error;
    }
};

export const deleteReferenceFile = async (file_path: string): Promise<void> => {
    try {
        const { error } = await supabase.storage
            .from('reference-docs')
            .remove([file_path]);

        if (error) {
            throw new Error('Không thể xóa tệp trên máy chủ');
        }
    } catch (error) {
        console.error('Lỗi xóa tệp tham khảo:', error);
        throw error;
    }
};
