import { AlertCircle, AlertTriangle, Info, Download } from 'lucide-react';
import type { ValidatedRow } from '../../services/importService';

interface DataQualityTableProps {
    data: ValidatedRow[];
    onDownloadErrors: () => void;
}

export const DataQualityTable = ({ data, onDownloadErrors }: DataQualityTableProps) => {

    const errorCount = data.filter(d => d._hasError).length;
    const warningCount = data.reduce((acc, row) => acc + row._issues.filter(i => i.severity === 'warning').length, 0);

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex space-x-4">
                    <div className="flex items-center space-x-2 bg-red-50 text-red-700 px-3 py-1.5 rounded-lg border border-red-200">
                        <AlertCircle className="w-4 h-4" />
                        <span className="font-semibold">{errorCount} dòng lỗi</span>
                    </div>
                    <div className="flex items-center space-x-2 bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-200">
                        <AlertTriangle className="w-4 h-4" />
                        <span className="font-semibold">{warningCount} cảnh báo</span>
                    </div>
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
                        <thead className="bg-slate-50">
                            <tr>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider w-16">Dòng</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Mã Thiết Bị</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Loại</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Vị trí</th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider w-1/3">Vấn Đề (Issues)</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                            {data.slice(0, 100).map((row, idx) => ( // Chi hien thi max 100 dong cho do lag ui
                                <tr key={idx} className={row._hasError ? 'bg-red-50/50' : 'hover:bg-slate-50'}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                        {row._originalFileRowIndex}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">
                                        {row.asset_code || <span className="text-slate-400 italic">Trống</span>}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                        {row.equipment_type || '-'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                        {row.department || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-slate-500">
                                        {row._issues.length === 0 ? (
                                            <span className="text-emerald-600 flex items-center"><Check className="w-4 h-4 mr-1" /> Hợp lệ</span>
                                        ) : (
                                            <ul className="space-y-1">
                                                {row._issues.map((iss, i) => (
                                                    <li key={i} className={`flex items-start text-xs
                            ${iss.severity === 'error' ? 'text-red-600 font-medium' :
                                                            iss.severity === 'warning' ? 'text-amber-600' : 'text-blue-600'}`}
                                                    >
                                                        <span className="mr-1.5 mt-0.5 shrink-0">
                                                            {iss.severity === 'error' ? <AlertCircle className="w-3.5 h-3.5" /> :
                                                                iss.severity === 'warning' ? <AlertTriangle className="w-3.5 h-3.5" /> :
                                                                    <Info className="w-3.5 h-3.5" />}
                                                        </span>
                                                        <span>{iss.message}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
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

// Check import missing in the code above:
import { Check } from 'lucide-react';
