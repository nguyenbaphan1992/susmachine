import { supabase } from '../lib/supabase';
import type { Asset } from '../types/database';

interface AssetListFilter {
    search?: string;
    location?: string;
    equipment_type?: string;
    status?: string;
    due_status?: 'ok' | 'due_soon' | 'overdue';
    siteId?: string;
    equipment_category?: string;
    is_declared?: 'yes' | 'no';
}

export const assetsService = {
    async list({ search, location, equipment_type, equipment_category, is_declared, status, due_status, siteId }: AssetListFilter = {}) {
        try {
            // Join category_details and get the latest event for agency fallback
            let query = supabase.from('assets').select('*, category_details:equipment_categories(id, code, label_short, label_full), events:asset_events(agency, performed_date)').order('created_at', { ascending: false });

            if (siteId && siteId !== 'ALL') query = query.eq('site_id', siteId);
            if (location) query = query.eq('location', location);
            if (equipment_type) query = query.eq('equipment_type', equipment_type);
            if (equipment_category) query = query.eq('equipment_category', equipment_category);
            if (status) query = query.eq('status', status);

            if (is_declared === 'yes') {
                query = query.or('declared_status.not.is.null,declaration_doc_no.not.is.null');
            } else if (is_declared === 'no') {
                query = query.is('declared_status', null).is('declaration_doc_no', null);
            }

            if (search) {
                query = query.or(`asset_code.ilike.%${search}%,model.ilike.%${search}%,serial.ilike.%${search}%,serial_or_model.ilike.%${search}%,equipment_name.ilike.%${search}%`);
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
            const { data, error } = await supabase.from('assets').select('*, category_details:equipment_categories(id, code, label_short, label_full)').eq('id', id).single();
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

    async generateAssetCode(siteId: string, categoryCode: string): Promise<string> {
        try {
            const prefix = `${siteId}-${categoryCode}-`;
            
            // Query for all assets starting with this prefix to find the max running number
            const { data, error } = await supabase
                .from('assets')
                .select('asset_code')
                .ilike('asset_code', `${prefix}%`);

            if (error) throw error;

            let maxRunningNumber = 0;

            if (data && data.length > 0) {
                for (const row of data) {
                    if (row.asset_code) {
                        const parts = row.asset_code.split('-');
                        if (parts.length >= 3) {
                            const lastPart = parts[parts.length - 1];
                            const num = parseInt(lastPart, 10);
                            if (!isNaN(num) && num > maxRunningNumber) {
                                maxRunningNumber = num;
                            }
                        }
                    }
                }
            }

            const nextNumber = maxRunningNumber + 1;
            const paddedNumber = nextNumber.toString().padStart(3, '0');
            return `${prefix}${paddedNumber}`;
        } catch (error: any) {
            console.error("Lỗi khi tạo mã thiết bị tự động:", error);
            // Fallback to timestamp if something goes wrong
            return `${siteId}-${categoryCode}-${Date.now().toString().slice(-4)}`;
        }
    },

    computeDueStatus(next_due_date: string | null, thresholdDays: number = 30): 'ok' | 'due_soon' | 'overdue' {
        if (!next_due_date) return 'ok';
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const dueDate = new Date(next_due_date);
        dueDate.setHours(0, 0, 0, 0);

        const diffTime = dueDate.getTime() - now.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays < 0) return 'overdue';
        if (diffDays <= thresholdDays) return 'due_soon';
        return 'ok';
    },

    async delete(id: string): Promise<void> {
        try {
            const { error } = await supabase
                .from('assets')
                .delete()
                .eq('id', id);
            if (error) throw error;
        } catch (error: any) {
            console.error('Lỗi khi xóa thiết bị:', error);
            throw new Error(error.message || 'Lỗi khi xóa thiết bị');
        }
    },

    // Exact asset_code lookup — replaces list+find to prevent ilike false-positives
    async findExactByAssetCode(assetCode: string): Promise<Asset | null> {
        try {
            const { data, error } = await supabase
                .from('assets')
                .select('id, asset_code, site_id, equipment_name, equipment_category')
                .eq('asset_code', assetCode)
                .maybeSingle();
            if (error) throw error;
            return data as Asset | null;
        } catch (error: any) {
            console.error('Lỗi khi tìm kiếm thiết bị theo mã:', error);
            return null;
        }
    },

    // Content-based duplicate check: same name + site + category → likely same equipment
    async findDuplicateByContent(siteId: string, equipmentName: string, equipmentCategory: string): Promise<Asset | null> {
        try {
            const { data, error } = await supabase
                .from('assets')
                .select('id, asset_code, site_id, equipment_name, equipment_category')
                .eq('site_id', siteId)
                .eq('equipment_name', equipmentName)
                .eq('equipment_category', equipmentCategory)
                .limit(1)
                .maybeSingle();
            if (error) throw error;
            return data as Asset | null;
        } catch (error: any) {
            console.error('Lỗi khi tìm kiếm trùng lặp nội dung:', error);
            return null;
        }
    }
};
