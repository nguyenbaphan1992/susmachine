import type { ColumnMapping } from '../../services/importService';

interface ColumnMappingProps {
    mapping: ColumnMapping[];
    headers: string[];
    onChange: (field: string, newHeader: string | null) => void;
    onAutoDetect: () => void;
}

const FIELD_LABELS: Record<string, string> = {
    site_id: 'Vị trí sử dụng',
    equipment_category: 'Loại thiết bị',
    equipment_name: 'Tên thiết bị',
    serial_or_model: 'Số serial/Mã hiệu',
    description: 'Miêu tả',
    interval_text: 'Thời hạn kiểm định',
    last_inspection_date: 'Ngày kiểm định gần nhất',
    next_due_date: 'Hạn kiểm định tiếp theo',
    stamp_no: 'Tem kiểm định số',
    inspection_agency: 'Đơn vị kiểm định',
    declared_status: 'Đã được khai báo',
    declaration_doc_no: 'Số CV xác nhận khai báo',
    asset_code: 'Mã thiết bị'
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
                            <label className="text-sm font-medium text-slate-700 flex items-center gap-1">
                                {FIELD_LABELS[m.field] || m.field}
                                {m.required && <span className="text-red-500 ml-1">*</span>}
                            </label>
                            <select
                                className={`block w-full rounded-lg border-slate-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm
                           ${(m.required || m.field === 'asset_code') && !m.header ? 'border-red-300 bg-red-50 ring-1 ring-red-300' : ''}`}
                                value={m.header || ''}
                                onChange={(e) => onChange(m.field, e.target.value || null)}
                            >
                                <option value="">-- Bỏ qua --</option>
                                {headers.map(h => (
                                    <option key={h} value={h}>{h}</option>
                                ))}
                            </select>
                            {m.field === 'asset_code' && (
                                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                                    ⚠️ <strong>Bắt buộc chọn</strong> — nên chọn <em>Số serial/Mã hiệu</em>. Nếu để trống hoặc chọn sai cột, dữ liệu nhập 2 lần có thể bị coi là trùng lặp và gây xung đột.
                                </p>
                            )}
                        </div>
                    ))}
                </div>

                <div className="mt-6 p-4 bg-amber-50 rounded-lg border border-amber-200 text-sm xl:max-w-3xl">
                    <p className="text-amber-800 font-medium mb-1">Hướng dẫn:</p>
                    <ul className="list-disc list-inside text-amber-700 space-y-1">
                        <li>Các trường có dấu <span className="text-red-500 font-bold">*</span> là bắt buộc để hệ thống tạo tài sản.</li>
                        <li>Trường <strong>Mã thiết bị</strong> dùng làm khóa duy nhất — hãy luôn chọn cột <strong>Số serial/Mã hiệu</strong> để tránh trùng lặp khi nhập nhiều lần.</li>
                        <li>Nếu <strong>Mã thiết bị</strong> để trống, hệ thống tự tạo mã dạng <code className="bg-amber-100 px-1 rounded">SITE-ABBR-001</code> — nhưng có thể bị trùng nếu nhập lại.</li>
                    </ul>
                </div>
            </div>
        </div>
    );
};
