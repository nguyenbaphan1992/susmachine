import { supabase } from '../lib/supabase';
import type { AssetDocument } from '../types/database';

export const docsService = {
    async listByAsset(asset_id: string) {
        try {
            const { data, error } = await supabase
                .from('asset_documents')
                .select('*')
                .eq('asset_id', asset_id)
                .order('created_at', { ascending: false });

            if (error) throw error;
            return data as AssetDocument[];
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi tải danh sách tài liệu');
        }
    },

    async create(payload: Partial<AssetDocument>) {
        try {
            const { data, error } = await supabase
                .from('asset_documents')
                .insert(payload)
                .select()
                .single();

            if (error) throw error;
            return data as AssetDocument;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi thêm tài liệu');
        }
    },

    async delete(id: string) {
        try {
            const { error } = await supabase
                .from('asset_documents')
                .delete()
                .eq('id', id);

            if (error) throw error;
            return true;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi xóa tài liệu');
        }
    }
};
