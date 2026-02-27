import { supabase } from '../lib/supabase';
import type { KpiSnapshot } from '../types/database';

export const kpiSnapshotService = {
    async getSnapshot(siteId: string, periodType: 'month' | 'year', periodValue: string): Promise<KpiSnapshot[] | null> {
        try {
            let query = supabase
                .from('kpi_snapshots')
                .select('*')
                .eq('period_type', periodType)
                .eq('period_value', periodValue);

            if (siteId !== 'ALL') {
                query = query.eq('site_id', siteId);
            }

            const { data, error } = await query;
            if (error) throw error;
            
            return data as KpiSnapshot[];
        } catch (error: any) {
            console.error('Error fetching snapshot:', error);
            throw new Error(error.message || 'Lỗi khi tải dữ liệu báo cáo đã chốt');
        }
    },

    async saveSnapshot(payload: Partial<KpiSnapshot>) {
        try {
            const { data, error } = await supabase
                .from('kpi_snapshots')
                .upsert(payload, { onConflict: 'site_id,period_type,period_value' })
                .select()
                .single();

            if (error) throw error;
            return data as KpiSnapshot;
        } catch (error: any) {
            console.error('Error saving snapshot:', error);
            throw new Error(error.message || 'Lỗi khi lưu chốt báo cáo');
        }
    }
};
