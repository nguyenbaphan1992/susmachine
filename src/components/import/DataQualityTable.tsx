import { AlertCircle, AlertTriangle, Info, Download, Check } from 'lucide-react';
import type { ValidatedRow } from '../../services/importService';

interface DataQualityTableProps {
    data: ValidatedRow[];
    onDownloadErrors: () => void;
    dbExistsSet?: Set<string>; // asset_codes already in DB
    isCheckingDB?: boolean;
}

export const DataQualityTable = ({ data, onDownloadErrors, dbExistsSet, isCheckingDB }: DataQualityTableProps) => {

    const errorCount = data.filter(d => d._hasError).length;
    const warningCount = data.reduce((acc, row) => acc + row._issues.filter(i => i.severity === 'warning').length, 0);

    const displayData = data.slice(0, 100);

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex flex-wrap gap-2">
                    <div className="flex items-center space-x-2 bg-red-50 text-red-700 px-3 py-1.5 rounded-lg border border-red-200">
                        <AlertCircle className="w-4 h-4" />
                        <span className="font-semibold">{errorCount} dòng lỗi</span>
                    </div>
                    <div className="flex items-center space-x-2 bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-200">
                        <AlertTriangle className="w-4 h-4" />
                        <span className="font-semibold">{warningCount} cảnh báo</span>
                    </div>
                    {isCheckingDB && (
                        <div className="flex items-center space-x-2 bg-slate-50 text-slate-500 px-3 py-1.5 rounded-lg border border-slate-200 text-xs">
                            ⏳ Đang kiểm tra CSDL...
                        </div>
                    )}
                    {dbExistsSet && !isCheckingDB && (
                        <>
                            <div className="flex items-center space-x-1.5 bg-orange-50 text-orange-700 px-3 py-1.5 rounded-lg border border-orange-200">
                                <span className="font-semibold">{Array.from(dbExistsSet).filter(c => data.some(d => d.asset_code === c)).length} sẽ cập nhật</span>
                            </div>
                            <div className="flex items-center space-x-1.5 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg border border-emerald-200">
                                <span className="font-semibold">{data.filter(d => !d._hasError && !dbExistsSet.has(d.asset_code)).length} thêm mới</span>
                            </div>
                        </>
                    )}
                </div>

                {errorCount > 0 && (
                    <button
                        onClick={onDownloadErrors}
                        className="flex items-center space-x-2 text-sm font-medium text-slate-700 hover:text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 px-3 py-1.5 rounded-lg transition-colors shadow-sm"
                    >
                        <Download className="w-4 h-4" />
                        <span>Tải báo cáo lỗi (CSV)</span>
                    </button>
                )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Dòng</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Mã TB</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Vị trí</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Loại thiết bị (Rút gọn)</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Tên thiết bị</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Serial/Model</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Ngày KĐ</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Hạn KĐ</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider min-w-[250px]">Vấn đề phát hiện</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {displayData.map((row, idx) => (
                                <tr key={idx} className={`hover:bg-slate-50 transition-colors ${row._hasError ? 'bg-red-50/30' : ''}`}>
                                    <td className="px-6 py-4 font-medium text-slate-500 text-sm">{row._originalFileRowIndex + 1}</td>
                                    <td className="px-4 py-3 font-medium text-slate-900 text-sm">
                                        <div className="flex items-center gap-1.5">
                                            <span>{row.asset_code || '-'}</span>
                                            {dbExistsSet && row.asset_code && (
                                                dbExistsSet.has(row.asset_code)
                                                    ? <span className="text-xs bg-orange-100 text-orange-700 border border-orange-300 px-1.5 py-0.5 rounded font-semibold shrink-0">SẼ UPDATE</span>
                                                    : <span className="text-xs bg-emerald-100 text-emerald-700 border border-emerald-300 px-1.5 py-0.5 rounded font-semibold shrink-0">MỚI</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-slate-600 text-sm">{row.site_id || '-'}</td>
                                    <td className="px-4 py-3 text-slate-600 text-sm truncate max-w-[150px]" title={row._category_details?.label_full || row.equipment_category || ''}>{row._category_details?.label_short || row.equipment_category || '-'}</td>
                                    <td className="px-4 py-3 text-slate-600 text-sm truncate max-w-[150px]" title={row.equipment_name || ''}>{row.equipment_name || '-'}</td>
                                    <td className="px-4 py-3 text-slate-600 text-sm">{row.serial_or_model || '-'}</td>
                                    <td className="px-4 py-3 text-slate-600 text-sm">{row.last_inspection_date || '-'}</td>
                                    <td className="px-4 py-3 text-slate-600 text-sm">
                                        <span className={!row.next_due_date ? 'text-red-500 font-medium' : ''}>
                                            {row.next_due_date || 'Thiếu'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-col gap-1.5">
                                            {row._issues.length === 0 ? (
                                                <span className="text-emerald-600 flex items-center text-xs font-medium">
                                                    <Check className="w-3.5 h-3.5 mr-1 shrink-0" /> Hợp lệ
                                                </span>
                                            ) : (
                                                <ul className="space-y-1">
                                                    {row._issues.map((iss, i) => (
                                                        <li key={i} className={`flex items-start text-xs ${iss.severity === 'error' ? 'text-red-600 font-medium' : iss.severity === 'warning' ? 'text-amber-600' : 'text-blue-600'}`}>
                                                            <span className="mr-1.5 mt-0.5 shrink-0">
                                                                {iss.severity === 'error' ? <AlertCircle className="w-3.5 h-3.5" /> : iss.severity === 'warning' ? <AlertTriangle className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />}
                                                            </span>
                                                            <span>{iss.message}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {data.length > 100 && (
                    <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 text-center text-sm text-slate-500">
                        Chỉ hiển thị 100 dòng đầu tiên. Vui lòng tải báo cáo lỗi để xem toàn bộ.
                    </div>
                )}
            </div>
        </div>
    );
};
