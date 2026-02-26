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
    event_id: string | null;
    doc_type: string | null;
    doc_no: string | null;
    issue_date: string | null;
    expiry_date: string | null;
    file_path: string;
    uploaded_by: string | null;
    created_at: string;
}
