import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Filter, Loader2, AlertTriangle, ChevronRight, Download } from 'lucide-react';
import { assetsService } from '../services/assetsService';
import { formatDate, formatStatus } from '../utils/format';
import type { Asset } from '../types/database';

export const Equipment = () => {
    const [assets, setAssets] = useState<Asset[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        const fetchAssets = async () => {
            try {
                setIsLoading(true);
                const data = await assetsService.list();
                setAssets(data);
            } catch (err: any) {
                setError(err.message || 'Không thể tải danh sách thiết bị');
            } finally {
                setIsLoading(false);
            }
        };

        fetchAssets();
    }, []);

    const filteredAssets = assets.filter(asset => {
        if (!search) return true;
        const searchLower = search.toLowerCase();
        return (
            (asset.asset_code?.toLowerCase().includes(searchLower)) ||
            (asset.equipment_type?.toLowerCase().includes(searchLower)) ||
            (asset.location?.toLowerCase().includes(searchLower))
        );
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Quản lý Thiết bị</h1>
                    <p className="text-sm text-slate-500 mt-1">Danh sách tất cả thiết bị và lịch sử kiểm định.</p>
                </div>

                <div className="flex items-center gap-3">
                    <button className="inline-flex items-center justify-center px-4 py-2 border border-slate-200 text-sm font-medium rounded-xl text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-sm">
                        <Download className="w-4 h-4 mr-2" />
                        Xuất Excel
                    </button>
                    <button
                        onClick={() => navigate('/nhap-du-lieu')}
                        className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-xl text-white bg-primary-600 hover:bg-primary-700 transition-colors shadow-sm"
                    >
                        + Thêm mới / Import
                    </button>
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
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button className="inline-flex items-center justify-center px-3 py-2 border border-slate-200 text-sm font-medium rounded-xl text-slate-700 bg-white hover:bg-slate-50 transition-colors w-full sm:w-auto">
                            <Filter className="w-4 h-4 mr-2" />
                            Bộ lọc
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-x-auto min-h-[400px]">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center h-full py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                            <p className="text-slate-500">Đang tải biểu mẫu...</p>
                        </div>
                    ) : error ? (
                        <div className="flex flex-col items-center justify-center h-full py-20 text-center px-4">
                            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mb-4">
                                <AlertTriangle className="w-8 h-8" />
                            </div>
                            <p className="text-slate-900 font-medium mb-1">Lỗi tải dữ liệu</p>
                            <p className="text-slate-500 text-sm">{error}</p>
                        </div>
                    ) : filteredAssets.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full py-20 text-center px-4">
                            <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-4">
                                <Search className="w-8 h-8" />
                            </div>
                            <p className="text-slate-900 font-medium mb-1">Không tìm thấy thiết bị nào</p>
                            <p className="text-slate-500 text-sm">Thử thay đổi từ khóa tìm kiếm hoặc thêm thiết bị mới.</p>
                        </div>
                    ) : (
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
                                {filteredAssets.map((asset) => {
                                    const statusInfo = formatStatus(asset.status);
                                    const dueStatus = assetsService.computeDueStatus(asset.next_due_date);

                                    let dateColor = "text-slate-900";
                                    if (dueStatus === 'overdue') dateColor = "text-red-600 font-medium";
                                    else if (dueStatus === 'due_soon') dateColor = "text-orange-600 font-medium";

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
                                                <div className={`text-sm ${dateColor}`}>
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
                    )}
                </div>
            </div>
        </div>
    );
};
