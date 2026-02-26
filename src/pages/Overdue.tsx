import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, AlertTriangle, ChevronRight, Clock, CheckCircle2 } from 'lucide-react';
import { assetsService } from '../services/assetsService';
import { formatDate, formatStatus } from '../utils/format';
import type { Asset } from '../types/database';

export const Overdue = () => {
    const [overdueAssets, setOverdueAssets] = useState<Asset[]>([]);
    const [dueSoonAssets, setDueSoonAssets] = useState<Asset[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        const fetchAssets = async () => {
            try {
                setIsLoading(true);
                const [overdue, dueSoon] = await Promise.all([
                    assetsService.list({ due_status: 'overdue' }),
                    assetsService.list({ due_status: 'due_soon' })
                ]);

                setOverdueAssets(overdue);
                setDueSoonAssets(dueSoon);
            } catch (err: any) {
                setError(err.message || 'Không thể tải danh sách thiết bị quá hạn');
            } finally {
                setIsLoading(false);
            }
        };

        fetchAssets();
    }, []);

    const filterList = (list: Asset[]) => {
        if (!search) return list;
        const searchLower = search.toLowerCase();
        return list.filter(asset =>
            (asset.asset_code?.toLowerCase().includes(searchLower)) ||
            (asset.equipment_type?.toLowerCase().includes(searchLower)) ||
            (asset.location?.toLowerCase().includes(searchLower))
        );
    };

    const overdueFiltered = filterList(overdueAssets);
    const dueSoonFiltered = filterList(dueSoonAssets);

    const renderTable = (assetsList: Asset[], type: 'overdue' | 'dueSoon') => {
        if (assetsList.length === 0) {
            return (
                <div className="py-12 flex flex-col items-center justify-center text-center">
                    <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mb-3">
                        <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                    </div>
                    <p className="text-slate-600 font-medium">Tuyệt vời! Không có thiết bị nào {type === 'overdue' ? 'quá hạn' : 'sắp đến hạn'}.</p>
                </div>
            );
        }

        return (
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Mã TB</th>
                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Loại</th>
                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Vị trí</th>
                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Trạng thái</th>
                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Hạn tiếp theo</th>
                            <th scope="col" className="px-6 py-4 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider"></th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {assetsList.map((asset) => {
                            const statusInfo = formatStatus(asset.status);
                            const dueStatus = type;

                            let dateColor = "text-slate-900";
                            if (dueStatus === 'overdue') dateColor = "text-red-600 font-medium";
                            else if (dueStatus === 'dueSoon') dateColor = "text-orange-600 font-medium";

                            return (
                                <tr
                                    key={asset.id}
                                    className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                                    onClick={() => navigate(`/thiet-bi/${asset.id}`)}
                                >
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm font-medium text-slate-900 group-hover:text-primary-600 transition-colors">{asset.asset_code}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm text-slate-600">{asset.equipment_type || '-'}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm text-slate-600">{asset.location || '-'}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${statusInfo.color}`}>
                                            {statusInfo.label}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className={`text-sm ${dateColor} flex items-center gap-2`}>
                                            <Clock className="w-4 h-4" />
                                            {formatDate(asset.next_due_date)}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-primary-600 inline-block transition-colors" />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Thiết bị quá hạn</h1>
                    <p className="text-sm text-slate-500 mt-1">Danh sách thiết bị cần đặc biệt lưu ý kiểm định ngay.</p>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full sm:w-96">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                            <Search className="h-4 w-4" />
                        </div>
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Tìm kiếm theo mã, loại, vị trí..."
                            className="block w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl bg-white text-sm text-slate-900 focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-colors"
                        />
                    </div>
                </div>

                <div className="flex-1 min-h-[400px]">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center h-full py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                            <p className="text-slate-500">Đang kiểm tra danh sách quá hạn...</p>
                        </div>
                    ) : error ? (
                        <div className="flex flex-col items-center justify-center h-full py-20 text-center px-4">
                            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mb-4">
                                <AlertTriangle className="w-8 h-8" />
                            </div>
                            <p className="text-slate-900 font-medium mb-1">Lỗi tải dữ liệu</p>
                            <p className="text-slate-500 text-sm">{error}</p>
                        </div>
                    ) : (
                        <div className="flex flex-col divide-y divide-slate-100">
                            <div className="p-0">
                                <div className="p-6 bg-red-50/30">
                                    <h3 className="text-lg font-bold text-red-700 flex items-center gap-2 mb-2">
                                        <AlertTriangle className="w-5 h-5" />
                                        Đã quá hạn kiểm định ({overdueFiltered.length})
                                    </h3>
                                    <p className="text-sm text-red-600/80 mb-4">Thiết bị không được phép sử dụng cho đến khi kiểm định xong.</p>
                                </div>
                                {renderTable(overdueFiltered, 'overdue')}
                            </div>

                            <div className="p-0 border-t-8 border-slate-50">
                                <div className="p-6 bg-orange-50/30">
                                    <h3 className="text-lg font-bold text-orange-700 flex items-center gap-2 mb-2">
                                        <Clock className="w-5 h-5" />
                                        Sắp đến hạn trong 30 ngày ({dueSoonFiltered.length})
                                    </h3>
                                    <p className="text-sm text-orange-600/80 mb-4">Lên kế hoạch gọi đơn vị kiểm định cho các thiết bị này.</p>
                                </div>
                                {renderTable(dueSoonFiltered, 'dueSoon')}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
