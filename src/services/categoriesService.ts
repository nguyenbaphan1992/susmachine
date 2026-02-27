import { supabase } from '../lib/supabase';
import type { EquipmentCategory } from '../types/database';

export const categoriesService = {
    async list() {
        try {
            const { data, error } = await supabase
                .from('equipment_categories')
                .select('*')
                .order('sort_order', { ascending: true });
            
            if (error) throw error;
            return data as EquipmentCategory[];
        } catch (error: any) {
            console.error(error);
            throw new Error(error.message || 'Lỗi khi tải danh mục thiết bị');
        }
    }
};
