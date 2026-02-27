import { supabase } from '../lib/supabase';
import type { ReferenceDoc } from '../types/database';
import { deleteReferenceFile } from './referenceFilesService';

export const listReferenceDocs = async (selectedSite: string): Promise<ReferenceDoc[]> => {
    try {
        let query = supabase
            .from('reference_docs')
            .select('*')
            .order('created_at', { ascending: false });

        if (selectedSite !== 'ALL') {
            query = query.or(`site_id.is.null,site_id.eq.${selectedSite}`);
        }

        const { data, error } = await query;
        if (error) throw error;
        return data as ReferenceDoc[];
    } catch (error) {
        console.error('Lỗi khi lấy danh sách tài liệu tham khảo:', error);
        throw error;
    }
};

export const createReferenceDoc = async (doc: Partial<ReferenceDoc>): Promise<ReferenceDoc> => {
    try {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData?.user) {
            throw new Error('Chưa đăng nhập');
        }

        const { data, error } = await supabase
            .from('reference_docs')
            .insert([{ ...doc, created_by: userData.user.id }])
            .select()
            .single();

        if (error) throw error;
        return data as ReferenceDoc;
    } catch (error) {
        console.error('Lỗi khi thêm tài liệu tham khảo:', error);
        throw error;
    }
};

export const updateReferenceDoc = async (id: string, doc: Partial<ReferenceDoc>): Promise<ReferenceDoc> => {
    try {
        const { data, error } = await supabase
            .from('reference_docs')
            .update(doc)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        return data as ReferenceDoc;
    } catch (error) {
        console.error('Lỗi khi cập nhật tài liệu tham khảo:', error);
        throw error;
    }
};

export const deleteReferenceDoc = async (id: string, filePath?: string | null): Promise<void> => {
    try {
        // Delete file first if it exists
        if (filePath) {
            await deleteReferenceFile(filePath);
        }

        const { error } = await supabase
            .from('reference_docs')
            .delete()
            .eq('id', id);

        if (error) throw error;
    } catch (error) {
        console.error('Lỗi khi xóa tài liệu tham khảo:', error);
        throw error;
    }
};
