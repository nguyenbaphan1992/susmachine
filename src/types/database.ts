export type UserRole = 'admin' | 'hse' | 'engineering' | 'viewer';
export type EventStatus = 'planned' | 'done' | 'verified';

export interface Profile {
    id: string;
    full_name: string | null;
    role: UserRole;
    site_id: string;
    created_at: string;
}

export interface Asset {
    id: string;
    asset_code: string;
    equipment_type: string | null;
    equipment_category?: string | null;
    equipment_name?: string | null;
    serial_or_model?: string | null;
    description_raw?: string | null;
    interval_text?: string | null;
    stamp_no?: string | null;
    inspection_agency?: string | null;
    declared_status?: string | null;
    declaration_doc_no?: string | null;
    location: string | null;
    model: string | null;
    serial: string | null;
    year_made: number | null;
    manufacturer: string | null;
    working_pressure: string | null;
    capacity_or_rating: string | null;
    is_strict_required: boolean;
    status: string | null;
    last_inspection_date: string | null;
    next_due_date: string | null;
    created_by: string | null;
    site_id: string;
    created_at: string;
    category_details?: EquipmentCategory | null;
    events?: { agency: string | null; performed_date: string | null }[] | null;
}

export interface AssetEvent {
    id: string;
    asset_id: string;
    event_type: string | null;
    interval_months: number | null;
    planned_date: string | null;
    performed_date: string | null;
    result: string | null;
    stamp_no: string | null;
    agency: string | null;
    notes: string | null;
    next_due_date: string | null;
    status: EventStatus;
    created_by: string | null;
    created_at: string;
}

export interface AssetDocument {
    id: string;
    asset_id: string;
    event_id?: string | null;
    doc_type: string;
    doc_no?: string | null;
    issue_date?: string | null;
    expiry_date?: string | null;
    notes?: string | null;
    file_path: string;
    file_name: string;
    file_size: number;
    mime_type: string;
    site_id?: string | null;
    created_by: string;
    created_at: string;
}

export interface ReferenceDoc {
    id: string;
    title: string;
    doc_type: string;
    summary?: string | null;
    link_url?: string | null;
    file_path?: string | null;
    file_name?: string | null;
    file_size?: number | null;
    mime_type?: string | null;
    site_id?: string | null;
    created_by: string;
    created_at: string;
    updated_at: string;
}

export interface EquipmentCategory {
  id: string; // e.g. "Máy nén khí", "Cột chống sét" (Primary Key)
  code?: string | null;
  label_short: string;
  label_full: string;
  aliases?: string[] | null; // Common synonyms for fuzzy matching
  sort_order: number;
  created_at?: string;
}

export interface KpiSnapshot {
    id: string;
    site_id: string;
    period_type: 'month' | 'year';
    period_value: string;
    total: number;
    ok_count: number;
    due_soon_count: number;
    overdue_count: number;
    declared_count: number;
    not_declared_count: number;
    locked_count: number;
    due_soon_days: number;
    generated_at: string;
}
