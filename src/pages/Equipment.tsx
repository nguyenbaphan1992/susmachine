import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Loader2, AlertTriangle, Download, Plus, FileSpreadsheet } from 'lucide-react';
import { assetsService } from '../services/assetsService';
import { formatDate } from '../utils/format';
import { categoriesService } from '../services/categoriesService';
import type { Asset, EquipmentCategory } from '../types/database';
import { ExpandableText } from '../components/common/ExpandableText';
import { useSiteContext } from '../contexts/SiteContext';
import { dashboardService } from '../services/dashboardService';
import toast from 'react-hot-toast';

export const Equipment = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [assets, setAssets] = useState<Asset[]>([]);
    const [categories, setCategories] = useState<EquipmentCategory[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [siteSettingsMap, setSiteSettingsMap] = useState<Record<string, number>>({});

    // Initial states from URL
    const [search, setSearch] = useState(searchParams.get('q') || '');
    const [selectedCategory, setSelectedCategory] = useState<string>(searchParams.get('category') || '');

    const declaredParam = searchParams.get('declared');
    const [isDeclared, setIsDeclared] = useState<'all' | 'yes' | 'no'>(
        declaredParam === 'true' ? 'yes' : declaredParam === 'false' ? 'no' : 'all'
    );

    const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || '');
    const [dueFilter, setDueFilter] = useState<string>(searchParams.get('due') || '');
    const [missingDocs, setMissingDocs] = useState<boolean>(searchParams.get('missingDocs') === 'true');

    const navigate = useNavigate();
    const { selectedSite, allowedSites, setSelectedSite, isLoadingSites } = useSiteContext();

    // 1. Process URL Site Access & Settings
    useEffect(() => {
        if (isLoadingSites || allowedSites.length === 0) return;

        const fetchSettings = async () => {
            const settings = await dashboardService.getSiteSettings('ALL');
            const settingsMap: Record<string, number> = {};
            settings.forEach(s => settingsMap[s.site_id] = s.due_soon_days);
            setSiteSettingsMap(settingsMap);
        };
        fetchSettings();

        // Check if URL specifies a site and user has access
        const urlSite = searchParams.get('site');
        if (urlSite && urlSite !== selectedSite) {
            const hasAccess = urlSite === 'ALL'
                ? allowedSites.some(s => s.id === 'ALL') || allowedSites.length > 1 // Admin/HSE indicator loosely
                : allowedSites.some(s => s.id === urlSite);

            if (hasAccess) {
                // We use setTimeout to avoid React state update collision during render frame if applicable
                setTimeout(() => setSelectedSite(urlSite), 0);
            } else {
                toast.error('Bạn không có quyền xem nhà máy này');
                // Remove invalid site from URL
                setSearchParams(prev => {
                    prev.delete('site');
                    return prev;
                }, { replace: true });
            }
        }
    }, [isLoadingSites, allowedSites, searchParams]);

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const data = await categoriesService.list();
                setCategories(data);
            } catch (error) {
                console.error("Lỗi tải danh mục:", error);
            }
        };
        fetchCategories();
    }, []);

    useEffect(() => {
        const fetchAssets = async () => {
            try {
                setIsLoading(true);
                const data = await assetsService.list({
                    siteId: selectedSite,
                    equipment_category: selectedCategory || undefined,
                    is_declared: isDeclared === 'all' ? undefined : isDeclared
                });
                setAssets(data);
            } catch (err: any) {
                setError(err.message || 'Không thể tải danh sách thiết bị');
            } finally {
                setIsLoading(false);
            }
        };

        if (selectedSite) {
            fetchAssets();
        }
    }, [selectedSite, selectedCategory, isDeclared]);

    // 3. Sync state to URL with Debounce for search
    useEffect(() => {
        const timer = setTimeout(() => {
            const newParams = new URLSearchParams();
            if (selectedSite && selectedSite !== 'ALL') newParams.set('site', selectedSite);
            if (search) newParams.set('q', search);
            if (selectedCategory) newParams.set('category', selectedCategory);
            if (isDeclared === 'yes') newParams.set('declared', 'true');
            if (isDeclared === 'no') newParams.set('declared', 'false');
            if (statusFilter) newParams.set('status', statusFilter);
            if (dueFilter) newParams.set('due', dueFilter);
            if (missingDocs) newParams.set('missingDocs', 'true');

            setSearchParams(newParams, { replace: true });
        }, 400);

        return () => clearTimeout(timer);
    }, [search, selectedCategory, isDeclared, statusFilter, dueFilter, missingDocs, selectedSite, setSearchParams]);

    // 4. Client-side Filtering
    const filteredAssets = useMemo(() => {
        return assets.filter(asset => {
            // Text Search
            if (search) {
                const searchLower = search.toLowerCase();
                const matchesSearch = (asset.asset_code?.toLowerCase().includes(searchLower)) ||
                    (asset.equipment_type?.toLowerCase().includes(searchLower)) ||
                    (asset.equipment_category?.toLowerCase().includes(searchLower)) ||
                    (asset.equipment_name?.toLowerCase().includes(searchLower)) ||
                    (asset.serial_or_model?.toLowerCase().includes(searchLower)) ||
                    (asset.location?.toLowerCase().includes(searchLower));
                if (!matchesSearch) return false;
            }

            // Status Filter (DB level doesn't handle all these edge statuses exactly when combined this way, so filter locally)
            if (statusFilter && asset.status !== statusFilter) return false;

            // Missing Docs Filter
            if (missingDocs) {
                const isMissing = !asset.stamp_no || !asset.inspection_agency ||
                    (asset.declared_status?.includes('OK') && !asset.declaration_doc_no);
                if (!isMissing) return false;
            }

            // Due Status Filter
            if (dueFilter) {
                const threshold = siteSettingsMap[asset.site_id] || 30;
                const assetDueStatus = assetsService.computeDueStatus(asset.next_due_date, threshold);
                if (assetDueStatus !== dueFilter) return false;
            }

            return true;
        });
    }, [assets, search, statusFilter, missingDocs, dueFilter, siteSettingsMap]);

    const handleClearFilters = () => {
        setSearch('');
        setSelectedCategory('');
        setIsDeclared('all');
        setStatusFilter('');
        setDueFilter('');
        setMissingDocs(false);
        setSearchParams(new URLSearchParams(), { replace: true });
    };

    const hasActiveFilters = search || selectedCategory || isDeclared !== 'all' || statusFilter || dueFilter || missingDocs;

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
                        onClick={() => navigate('/thiet-bi/them-ycnn')}
                        className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-xl text-white bg-primary-600 hover:bg-primary-700 transition-colors shadow-sm"
                        title="Nhập trực tiếp theo mẫu YCNN và lưu vào hệ thống"
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Thêm thiết bị YCNN
                    </button>
                    <button
                        onClick={() => navigate('/nhap-du-lieu?mode=ycnn')}
                        className="inline-flex items-center justify-center px-4 py-2 border border-slate-200 text-sm font-medium rounded-xl text-primary-700 bg-primary-50 hover:bg-primary-100 transition-colors shadow-sm"
                        title="Tải file Excel theo mẫu và nhập hàng loạt"
                    >
                        <FileSpreadsheet className="w-4 h-4 mr-2" />
                        Thêm YCNN Excel
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-col gap-4">
                    <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                        <div className="relative w-full md:w-96 flex-shrink-0">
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
                        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                            {hasActiveFilters && (
                                <button
                                    onClick={handleClearFilters}
                                    className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors mr-2"
                                >
                                    Xóa bộ lọc
                                </button>
                            )}
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="w-full sm:w-auto px-3 py-2 border border-slate-200 rounded-xl bg-white text-sm text-slate-700 outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                            >
                                <option value="">Tất cả thiết bị</option>
                                {categories.map(cat => (
                                    <option key={cat.code || cat.id} value={cat.code || cat.id}>{cat.label_short || cat.id}</option>
                                ))}
                            </select>
                            <select
                                value={isDeclared}
                                onChange={(e) => setIsDeclared(e.target.value as any)}
                                className="w-full sm:w-auto px-3 py-2 border border-slate-200 rounded-xl bg-white text-sm text-slate-700 outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                            >
                                <option value="all">Khai báo: Tất cả</option>
                                <option value="yes">Đã khai báo</option>
                                <option value="no">Chưa khai báo</option>
                            </select>
                        </div>
                    </div>
                    {/* Advanced Filters row */}
                    {(statusFilter || dueFilter || missingDocs) && (
                        <div className="flex flex-wrap gap-2 items-center">
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="px-3 py-1 border border-slate-200 rounded-lg text-sm text-slate-700 bg-white"
                            >
                                <option value="">Tình trạng: Tất cả</option>
                                <option value="in_service">Đang sử dụng</option>
                                <option value="out_of_service">Ngừng sử dụng</option>
                                <option value="locked">Bị khoá</option>
                                <option value="scrapped">Đã thanh lý</option>
                            </select>

                            <select
                                value={dueFilter}
                                onChange={(e) => setDueFilter(e.target.value)}
                                className="px-3 py-1 border border-slate-200 rounded-lg text-sm text-slate-700 bg-white"
                            >
                                <option value="">Hạn KĐ: Tất cả</option>
                                <option value="ok">Bình thường (OK)</option>
                                <option value="due_soon">Sắp đến hạn</option>
                                <option value="overdue">Quá hạn</option>
                            </select>

                            <label className="flex items-center gap-2 px-3 py-1 border border-slate-200 rounded-lg bg-white cursor-pointer hover:bg-slate-50">
                                <input
                                    type="checkbox"
                                    checked={missingDocs}
                                    onChange={(e) => setMissingDocs(e.target.checked)}
                                    className="rounded border-slate-300 text-primary-600 focus:ring-primary-600"
                                />
                                <span className="text-sm text-slate-700">Thiếu hồ sơ/tem</span>
                            </label>
                        </div>
                    )}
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
                        <>
                            {/* Desktop Table */}
                            <div className="hidden lg:block">
                                <table className="min-w-full divide-y divide-slate-200">
                                    <thead className="bg-slate-50">
                                        <tr>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Mã TB</th>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Vị trí</th>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Loại thiết bị</th>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Tên thiết bị</th>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Serial/Mã hiệu</th>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Hạn tiếp theo</th>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Trạng thái hạn</th>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Đơn vị KĐ</th>
                                            <th scope="col" className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider min-w-[200px]">Miêu tả</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-slate-200">
                                        {filteredAssets.map((asset) => {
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
                                                        <div className="text-sm font-medium text-slate-900">{asset.site_id}</div>
                                                        {asset.location && <div className="text-xs text-slate-500 mt-0.5">{asset.location}</div>}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="text-sm text-slate-600 max-w-[150px] truncate" title={asset.category_details?.label_full || asset.equipment_category || ''}>{asset.category_details?.label_short || asset.equipment_category || '-'}</div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="text-sm text-slate-900 max-w-[200px] truncate" title={asset.equipment_name || ''}>{asset.equipment_name || '-'}</div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="text-sm text-slate-600 max-w-[150px] truncate" title={asset.serial_or_model || ''}>{asset.serial_or_model || '-'}</div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className={`text-sm ${dateColor}`}>
                                                            {formatDate(asset.next_due_date)}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${dueStatus === 'overdue' ? 'bg-red-50 text-red-700 border-red-200' :
                                                            dueStatus === 'due_soon' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                                'bg-green-50 text-green-700 border-green-200'
                                                            }`}>
                                                            {dueStatus === 'overdue' ? 'Quá hạn' : dueStatus === 'due_soon' ? 'Sắp đến hạn' : 'OK'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="text-sm text-slate-600 max-w-[150px] truncate" title={asset.inspection_agency || ''}>{asset.inspection_agency || '-'}</div>
                                                    </td>
                                                    <td className="px-6 py-4 font-sans align-top">
                                                        <div className="text-sm text-slate-600 mt-1">
                                                            <ExpandableText text={asset.description_raw} maxLines={2} />
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile Cards */}
                            <div className="lg:hidden divide-y divide-slate-200 border-t border-slate-200">
                                {filteredAssets.map((asset) => {
                                    const dueStatus = assetsService.computeDueStatus(asset.next_due_date);

                                    let dateColor = "text-slate-900";
                                    if (dueStatus === 'overdue') dateColor = "text-red-600 font-medium";
                                    else if (dueStatus === 'due_soon') dateColor = "text-orange-600 font-medium";

                                    return (
                                        <div
                                            key={asset.id}
                                            className="p-4 bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
                                            onClick={() => navigate(`/thiet-bi/${asset.id}`)}
                                        >
                                            <div className="flex justify-between items-start mb-3">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{asset.site_id}</span>
                                                        <h3 className="text-sm font-semibold text-slate-900 group-hover:text-primary-600 transition-colors">
                                                            {asset.equipment_name || asset.asset_code}
                                                        </h3>
                                                    </div>
                                                    <p className="text-xs text-slate-500 mt-1">{asset.category_details?.label_short || asset.equipment_category || 'Chưa phân loại'}</p>
                                                </div>
                                                <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium border ${dueStatus === 'overdue' ? 'bg-red-50 text-red-700 border-red-200' :
                                                    dueStatus === 'due_soon' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                        'bg-green-50 text-green-700 border-green-200'
                                                    }`}>
                                                    {dueStatus === 'overdue' ? 'Quá hạn' : dueStatus === 'due_soon' ? 'Sắp đến hạn' : 'OK'}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-2 gap-3 text-sm text-slate-600 mb-4">
                                                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                                    <span className="text-slate-400 block text-xs mb-0.5">Serial/Mã hiệu</span>
                                                    <span className="font-medium text-slate-700">{asset.serial_or_model || '-'}</span>
                                                </div>
                                                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                                    <span className="text-slate-400 block text-xs mb-0.5">Hạn tiếp theo</span>
                                                    <span className={`font-medium ${dateColor}`}>{formatDate(asset.next_due_date)}</span>
                                                </div>
                                            </div>

                                            <div className="bg-slate-50/80 rounded-lg p-3 w-full border border-slate-100">
                                                <div className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                                                    Miêu tả thiết bị
                                                </div>
                                                <div className="text-sm text-slate-600 font-sans">
                                                    <ExpandableText text={asset.description_raw} maxLines={2} />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
