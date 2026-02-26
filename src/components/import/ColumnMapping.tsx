import type { ColumnMapping } from '../../services/importService';

interface ColumnMappingProps {
    mapping: ColumnMapping[];
    headers: string[];
    onChange: (field: string, newHeader: string | null) => void;
    onAutoDetect: () => void;
}

const FIELD_LABELS: Record<string, string> = {
    department: 'Vị trí (Department)',
    equipment_type: 'Loại Thiết bị (Equipment)',
    description: 'Mô tả/Model (Description)',
    interval: 'Chu kỳ kiểm định',
    calibration_date: 'Ngày kiểm định (Calibration Date)',
    next_due_date: 'Hạn kiểm định (Next Due Date)',
    stamp_no: 'Mã tem (Stamp No)',
    agency: 'Đơn vị kiểm định (Agency)',
    remark: 'Ghi chú (Remark)',
    legal_doc_no: 'Số CV xác nhận',
    asset_code: 'Mã thiết bị (Asset Code)'
};

export const ColumnMappingUI = ({ mapping, headers, onChange, onAutoDetect }: ColumnMappingProps) => {
    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                <h3 className="font-semibold text-slate-900">Ánh xạ cột dữ liệu</h3>
                <button
                    onClick={onAutoDetect}
                    className="text-sm font-medium text-primary-600 hover:text-primary-700 bg-primary-50 px-3 py-1.5 rounded-lg transition-colors"
                >
                    Tự nhận diện lại
                </button>
            </div>

            <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    {mapping.map((m) => (
                        <div key={m.field} className="flex flex-col space-y-1">
                            <label className="text-sm font-medium text-slate-700 flex items-center">
                                {FIELD_LABELS[m.field] || m.field}
                                {m.required && <span className="text-red-500 ml-1">*</span>}
                            </label>
                            <select
                                className={`block w-full rounded-lg border-slate-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm
                           ${m.required && !m.header ? 'border-red-300 bg-red-50 ring-1 ring-red-300' : ''}`}
                                value={m.header || ''}
                                onChange={(e) => onChange(m.field, e.target.value || null)}
                            >
                                <option value="">-- Bỏ qua --</option>
                                {headers.map(h => (
                                    <option key={h} value={h}>{h}</option>
                                ))}
                            </select>
                        </div>
                    ))}
                </div>

                <div className="mt-6 p-4 bg-amber-50 rounded-lg border border-amber-200 text-sm xl:max-w-3xl">
                    <p className="text-amber-800 font-medium mb-1">Hướng dẫn:</p>
                    <ul className="list-disc list-inside text-amber-700 space-y-1">
                        <li>Các trường có dấu <span className="text-red-500 font-bold">*</span> là bắt buộc để hệ thống tạo tài sản.</li>
                        <li>Trường hợp <strong>Mã thiết bị</strong> để trống, hệ thống sẽ tự động tạo mã dạng <code className="bg-amber-100 px-1 rounded">SITE-ABBR-001</code>.</li>
                        <li>Hệ thống tự động trích xuất các thông tin chi tiết (Model, Số chế tạo, Năm chế tạo...) từ trường Mô tả.</li>
                    </ul>
                </div>
            </div>
        </div>
    );
};
