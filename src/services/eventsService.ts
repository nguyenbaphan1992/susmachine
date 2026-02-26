import { supabase } from '../lib/supabase';
import type { AssetEvent } from '../types/database';

export const eventsService = {
    async listByAsset(asset_id: string) {
        try {
            const { data, error } = await supabase
                .from('asset_events')
                .select('*')
                .eq('asset_id', asset_id)
                .order('created_at', { ascending: false });

            if (error) throw error;
            return data as AssetEvent[];
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi tải lịch sử kiểm định');
        }
    },

    async createPlanned(asset_id: string, planned_date: string, interval_months: number) {
        try {
            const { data, error } = await supabase
                .from('asset_events')
                .insert({
                    asset_id,
                    planned_date,
                    interval_months,
                    status: 'planned'
                })
                .select()
                .single();

            if (error) throw error;
            return data as AssetEvent;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi tạo kế hoạch kiểm định');
        }
    },

    async markDone(event_id: string, payload: {
        performed_date: string;
        result: string;
        next_due_date: string;
        stamp_no?: string;
        agency?: string;
        notes?: string;
    }) {
        try {
            const { data, error } = await supabase
                .from('asset_events')
                .update({
                    ...payload,
                    status: 'done'
                })
                .eq('id', event_id)
                .select()
                .single();

            if (error) throw error;

            if (data) {
                // Cập nhật ngày kiểm toán kế tiếp và lần cuối lên bảng thiết bị
                const { error: assetError } = await supabase
                    .from('assets')
                    .update({
                        last_inspection_date: payload.performed_date,
                        next_due_date: payload.next_due_date
                    })
                    .eq('id', data.asset_id);

                if (assetError) {
                    console.warn('Lỗi khi cập nhật ngày cho thiết bị:', assetError);
                }
            }

            return data as AssetEvent;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi cập nhật kết quả kiểm định');
        }
    },

    async verify(event_id: string) {
        try {
            const { data, error } = await supabase
                .from('asset_events')
                .update({ status: 'verified' })
                .eq('id', event_id)
                .select()
                .single();

            if (error) throw error;
            return data as AssetEvent;
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi xác nhận kiểm định');
        }
    }
};
