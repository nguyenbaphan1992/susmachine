import { supabase } from '../lib/supabase';
import { assetsService } from './assetsService';

export interface SiteSetting {
    site_id: string;
    due_soon_days: number;
    overdue_lock_enabled: boolean;
    updated_at: string;
}

export const dashboardService = {
    async getSiteSettings(siteId: string): Promise<SiteSetting[]> {
        try {
            let query = supabase.from('site_settings').select('*');
            
            if (siteId && siteId !== 'ALL') {
                query = query.eq('site_id', siteId);
            }
            
            const { data, error } = await query;
            if (error) throw error;
            
            return data as SiteSetting[];
        } catch (error: any) {
            console.error('Lỗi khi tải cấu hình nhà máy:', error);
            throw new Error(error.message || 'Không thể tải cấu hình nhà máy');
        }
    },

    async getChartData(siteId: string) {
        try {
            // Fetch assets
            let assetsQuery = supabase
                .from('assets')
                .select('site_id, next_due_date, declared_status, declaration_doc_no, status')
                .neq('status', 'scrapped');

            if (siteId && siteId !== 'ALL') {
                assetsQuery = assetsQuery.eq('site_id', siteId);
            }
            const { data: assets, error: assetsError } = await assetsQuery;
            if (assetsError) throw assetsError;

            // Fetch site settings
            const settings = await this.getSiteSettings('ALL');
            const settingsMap: Record<string, number> = {};
            settings.forEach(s => settingsMap[s.site_id] = s.due_soon_days);

            // Structure preparation
            let rawData: Record<string, any> = {};

            assets?.forEach(asset => {
                const sId = asset.site_id || 'Unknown';
                if (!rawData[sId]) {
                    rawData[sId] = {
                        name: sId,
                        ok: 0,
                        due_soon: 0,
                        overdue: 0,
                        declared: 0,
                        undeclared: 0
                    };
                }

                // Due logic
                const threshold = settingsMap[sId] || 30;
                const dueStatus = assetsService.computeDueStatus(asset.next_due_date, threshold);
                rawData[sId][dueStatus] += 1;

                // Declared logic
                const isDeclaredOk = asset.declared_status && asset.declared_status.includes('OK');
                const hasDoc = !!asset.declaration_doc_no && asset.declaration_doc_no.trim() !== '';
                if (isDeclaredOk && hasDoc) {
                    rawData[sId].declared += 1;
                } else {
                    rawData[sId].undeclared += 1;
                }
            });

            if (siteId === 'ALL') {
                // Return array for Stacked BarChart
                const result = Object.values(rawData);
                console.log('[dashboard] chartData ALL:', result);
                return {
                    type: 'ALL',
                    data: result
                };
            } else {
                // Return PieChart data format
                const singleSiteData = rawData[siteId] || { ok: 0, due_soon: 0, overdue: 0, declared: 0, undeclared: 0 };
                
                const dueData = [
                    { name: 'Bình thường', value: singleSiteData.ok, color: '#10b981' }, // emerald-500
                    { name: 'Sắp đến hạn', value: singleSiteData.due_soon, color: '#f59e0b' }, // amber-500
                    { name: 'Quá hạn', value: singleSiteData.overdue, color: '#ef4444' } // red-500
                ];

                const declaredData = [
                    { name: 'Đã khai báo', value: singleSiteData.declared, color: '#3b82f6' }, // blue-500
                    { name: 'Chưa khai báo', value: singleSiteData.undeclared, color: '#94a3b8' } // slate-400
                ];
                
                const result = { type: 'SINGLE', dueData, declaredData };
                console.log('[dashboard] chartData Single:', result);
                return result;
            }

        } catch (error: any) {
             console.error('Lỗi khi tải dữ liệu biểu đồ:', error);
             throw new Error(error.message || 'Không thể tải dữ liệu biểu đồ');
        }
    }
};
