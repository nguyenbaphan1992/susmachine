import { supabase } from '../lib/supabase';
import type { Asset } from '../types/database';

interface AssetListFilter {
    search?: string;
    location?: string;
    equipment_type?: string;
    status?: string;
    due_status?: 'ok' | 'due_soon' | 'overdue';
}

export const assetsService = {
    async list({ search, location, equipment_type, status, due_status }: AssetListFilter = {}) {
        try {
            let query = supabase.from('assets').select('*').order('created_at', { ascending: false });

            if (location) query = query.eq('location', location);
            if (equipment_type) query = query.eq('equipment_type', equipment_type);
            if (status) query = query.eq('status', status);

            if (search) {
                query = query.or(`asset_code.ilike.%${search}%,model.ilike.%${search}%,serial.ilike.%${search}%`);
            }

            if (due_status) {
                const today = new Date().toISOString().split('T')[0];
                const thirtyDaysFuture = new Date();
                thirtyDaysFuture.setDate(thirtyDaysFuture.getDate() + 30);
                const thirtyDaysStr = thirtyDaysFuture.toISOString().split('T')[0];

                if (due_status === 'overdue') {
                    query = query.lt('next_due_date', today);
                } else if (due_status === 'due_soon') {
                    query = query.gte('next_due_date', today).lte('next_due_date', thirtyDaysStr);
                } else if (due_status === 'ok') {
                    query = query.gt('next_due_date', thirtyDaysStr);
                }
            }

            const { data, error } = await query;
            if (error) throw error;
            return data as Asset[];
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi tải danh sách thiết bị');
        }
    },

    async getById(id: string) {
        try {
            const { data, error } = await supabase.from('assets').select('*').eq('id', id).single();
            if (error) throw error;
            return data as Asset;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi tải thông tin thiết bị');
        }
    },

    async create(payload: Partial<Asset>) {
        try {
            const { data, error } = await supabase.from('assets').insert(payload).select().single();
            if (error) throw error;
            return data as Asset;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi tạo thiết bị mới');
        }
    },

    async update(id: string, payload: Partial<Asset>) {
        try {
            const { data, error } = await supabase.from('assets').update(payload).eq('id', id).select().single();
            if (error) throw error;
            return data as Asset;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi cập nhật thiết bị');
        }
    },

    async upsertByAssetCode(payload: Partial<Asset>) {
        try {
            if (!payload.asset_code) throw new Error('Mã thiết bị là bắt buộc');

            const { data, error } = await supabase
                .from('assets')
                .upsert(payload, { onConflict: 'asset_code' })
                .select()
                .single();

            if (error) throw error;
            return data as Asset;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi cập nhật/thêm mới thiết bị từ dữ liệu import');
        }
    },

    computeDueStatus(next_due_date: string | null): 'ok' | 'due_soon' | 'overdue' {
        if (!next_due_date) return 'ok';
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const dueDate = new Date(next_due_date);
        dueDate.setHours(0, 0, 0, 0);

        const diffTime = dueDate.getTime() - now.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays < 0) return 'overdue';
        if (diffDays <= 30) return 'due_soon';
        return 'ok';
    }
};
