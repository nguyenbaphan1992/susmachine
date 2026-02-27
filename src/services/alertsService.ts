import { supabase } from '../lib/supabase';
export interface AlertSetting {
    id: string;
    site_id: string;
    [key: string]: any;
}
export type AlertSettingInsert = Partial<AlertSetting>;
export type AlertSettingUpdate = Partial<AlertSetting>;

export const alertsService = {
  async getSettings(siteId: string) {
    let query = supabase.from('alert_settings').select('*').order('created_at', { ascending: false });
    
    if (siteId && siteId !== 'ALL') {
      query = query.eq('site_id', siteId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data;
  },

  async createSetting(setting: AlertSettingInsert) {
    const { data, error } = await supabase
      .from('alert_settings')
      .insert(setting)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateSetting(id: string, updates: AlertSettingUpdate) {
    const { data, error } = await supabase
      .from('alert_settings')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteSetting(id: string) {
    const { error } = await supabase
      .from('alert_settings')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  async testAlerts() {
    const { data, error } = await supabase.functions.invoke('send-due-alerts');
    if (error) throw error;
    return data;
  }
};
