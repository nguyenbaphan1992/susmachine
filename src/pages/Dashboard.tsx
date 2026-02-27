import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Filter, ShieldAlert,
    AlertTriangle, ShieldCheck,
    FileWarning, LockKeyhole, FileQuestion, ChevronRight,
    Building2, BellRing, Activity, BarChart3, Clock, SearchX, Save, History,
    Wrench, CheckCircle2, Loader2
} from 'lucide-react';
import { useSiteContext } from '../contexts/SiteContext';
import { assetsService } from '../services/assetsService';
import { dashboardService } from '../services/dashboardService';
import { kpiSnapshotService } from '../services/kpiSnapshotService';
import { formatDate } from '../utils/format';
import type { Asset } from '../types/database';
import toast from 'react-hot-toast';
import { BarChart, Bar, PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, CartesianGrid, XAxis, YAxis } from 'recharts';

interface DashboardStats {
    total: number;
    inService: number;
    dueSoon: number;
    overdue: number;
    locked: number;
}

interface ActionKpis {
    severeOverdue: number;
    undeclared: number;
    locked: number;
    missingDocs: number;
}

interface SiteAggregate {
    siteId: string;
    siteName: string;
    total: number;
    ok: number;
    dueSoon: number;
    overdue: number;
    locked: number;
}

interface SlaMetric {
    agency: string;
    total: number;
    overdue: number;
    missingStamp: number;
    missingAgency: number;
    missingDate: number;
}

type TopAsset = Asset & {
    daysOverdue?: number;
    daysRemaining?: number;
};

export const Dashboard = () => {
    const navigate = useNavigate();

    // Core data state
    const [allAssets, setAllAssets] = useState<Asset[]>([]);
    const [siteSettingsMap, setSiteSettingsMap] = useState<Record<string, number>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Derived UI state
    const [filterThreshold, setFilterThreshold] = useState<string>('default');
    const [viewMode, setViewMode] = useState<'live' | 'snapshot'>('live');
    const [isSavingSnapshot, setIsSavingSnapshot] = useState(false);
    const [hasSnapshotData, setHasSnapshotData] = useState(true);

    // Computed stat states
    const [stats, setStats] = useState<DashboardStats>({
        total: 0,
        inService: 0,
        dueSoon: 0,
        overdue: 0,
        locked: 0
    });

    const [actionKpis, setActionKpis] = useState<ActionKpis>({
        severeOverdue: 0,
        undeclared: 0,
        locked: 0,
        missingDocs: 0
    });

    const [siteAggregates, setSiteAggregates] = useState<SiteAggregate[]>([]);
    const [slaMetrics, setSlaMetrics] = useState<SlaMetric[]>([]);
    const [topOverdue, setTopOverdue] = useState<TopAsset[]>([]);
    const [topDueSoon, setTopDueSoon] = useState<TopAsset[]>([]);
    const [topUndeclared, setTopUndeclared] = useState<TopAsset[]>([]);

    // Chart state
    const [chartDataState, setChartDataState] = useState<any>(null);
    const [siteAggregatesViewMode, setSiteAggregatesViewMode] = useState<'chart' | 'table'>('chart');

    const { selectedSite, allowedSites, setSelectedSite, userRole } = useSiteContext();

    // 1. Fetch raw data whenever site context changes
    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                setIsLoading(true);
                const [assets, settings, chartData] = await Promise.all([
                    assetsService.list({ siteId: selectedSite }),
                    dashboardService.getSiteSettings(selectedSite),
                    dashboardService.getChartData(selectedSite)
                ]);

                const settingsMap: Record<string, number> = {};
                settings.forEach(s => {
                    settingsMap[s.site_id] = s.due_soon_days;
                });

                setAllAssets(assets);
                setSiteSettingsMap(settingsMap);
                setChartDataState(chartData);

                // Reset filter rule if shifting strictly back to the global overview
                if (selectedSite === 'ALL') {
                    setFilterThreshold('default');
                }
            } catch (err: any) {
                setError(err.message || 'Không thể tải dữ liệu tổng quan');
            } finally {
                setIsLoading(false);
            }
        };

        const fetchSnapshotData = async () => {
            try {
                setIsLoading(true);
                const date = new Date();
                const periodValue = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

                const [settings, snapshots] = await Promise.all([
                    dashboardService.getSiteSettings(selectedSite),
                    kpiSnapshotService.getSnapshot(selectedSite, 'month', periodValue)
                ]);

                const settingsMap: Record<string, number> = {};
                settings.forEach(s => {
                    settingsMap[s.site_id] = s.due_soon_days;
                });
                setSiteSettingsMap(settingsMap);

                if (!snapshots || snapshots.length === 0) {
                    setHasSnapshotData(false);
                    setStats({ total: 0, inService: 0, dueSoon: 0, overdue: 0, locked: 0 });
                    setActionKpis({ severeOverdue: 0, undeclared: 0, locked: 0, missingDocs: 0 });
                    setSiteAggregates([]);
                    setSlaMetrics([]);
                    setTopOverdue([]);
                    setTopDueSoon([]);
                    setTopUndeclared([]);
                } else {
                    setHasSnapshotData(true);

                    // Aggregate snapshots
                    let sTotal = 0, sInService = 0, sDueSoon = 0, sOverdue = 0, sLocked = 0;
                    let sDeclared = 0, sNotDeclared = 0;

                    const aggregates: SiteAggregate[] = [];

                    snapshots.forEach(s => {
                        sTotal += s.total;
                        sInService += s.ok_count; // Approximation
                        sDueSoon += s.due_soon_count;
                        sOverdue += s.overdue_count;
                        sLocked += s.locked_count;
                        sDeclared += s.declared_count;
                        sNotDeclared += s.not_declared_count;

                        const siteInfo = allowedSites.find(as => as.id === s.site_id);
                        if (siteInfo && selectedSite === 'ALL') {
                            aggregates.push({
                                siteId: siteInfo.id,
                                siteName: siteInfo.name,
                                total: s.total,
                                ok: s.ok_count,
                                dueSoon: s.due_soon_count,
                                overdue: s.overdue_count,
                                locked: s.locked_count
                            });
                        }
                    });

                    setStats({
                        total: sTotal,
                        inService: sTotal - sLocked - sOverdue, // Approximation
                        dueSoon: sDueSoon,
                        overdue: sOverdue,
                        locked: sLocked
                    });

                    // Some KPIs are simplified in snapshot view (use available counts)
                    setActionKpis({
                        severeOverdue: sOverdue,
                        undeclared: sNotDeclared,
                        locked: sLocked,
                        missingDocs: 0 // Not saved in snapshot
                    });

                    setSiteAggregates(aggregates);
                    setSlaMetrics([]); // SLA not saved in snapshot yet
                    setTopOverdue([]);
                    setTopDueSoon([]);
                    setTopUndeclared([]);
                }

            } catch (err: any) {
                setError(err.message || 'Không thể tải dữ liệu chốt');
            } finally {
                setIsLoading(false);
            }
        };

        if (selectedSite) {
            if (viewMode === 'live') {
                fetchDashboardData();
            } else {
                fetchSnapshotData();
            }
        }
    }, [selectedSite, viewMode, allowedSites]);

    // 2. Compute dynamic stats whenever underlying data or threshold filter changes
    useEffect(() => {
        if (!allAssets) return;

        const computeStatus = (asset: Asset) => {
            const defaultDays = siteSettingsMap[asset.site_id] || 30; // default 30 if setting missing
            const threshold = filterThreshold === 'default' ? defaultDays : parseInt(filterThreshold, 10);
            return assetsService.computeDueStatus(asset.next_due_date, threshold);
        };

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let severeOverdueCount = 0;
        let undeclaredCount = 0;
        let lockedCount = 0;
        let missingDocsCount = 0;

        const calculatedStats = {
            total: allAssets.length,
            inService: allAssets.filter(a => a.status === 'in_service').length,
            locked: allAssets.filter(a => a.status === 'locked').length,
            dueSoon: allAssets.filter(a => computeStatus(a) === 'due_soon').length,
            overdue: allAssets.filter(a => computeStatus(a) === 'overdue').length,
        };
        setStats(calculatedStats);

        // Calc Action KPIs
        allAssets.forEach(a => {
            // 1) Quá hạn nặng
            if (a.next_due_date) {
                const dueDate = new Date(a.next_due_date);
                dueDate.setHours(0, 0, 0, 0);
                const diffTime = dueDate.getTime() - today.getTime();
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                const configDays = siteSettingsMap[a.site_id] || 30;

                // Overdue means diffDays < 0. We say it's severe if it's been overdue for MORE days than the threshold, or just >30
                // For simplicity as requested: overdue_days > due_soon_days hoặc > 30.
                if (diffDays < 0) {
                    const overdueDays = Math.abs(diffDays);
                    if (overdueDays > configDays || overdueDays > 30) {
                        severeOverdueCount++;
                    }
                }
            }

            // 2) Chưa khai báo
            if (a.declared_status === 'Chưa') undeclaredCount++;

            // 3) Bị khóa
            if (a.status === 'locked') lockedCount++;

            // 4) Thiếu hồ sơ
            const isDeclaredOkButNoDoc = a.declared_status === 'OK' && !a.declaration_doc_no;
            if (!a.stamp_no || !a.inspection_agency || isDeclaredOkButNoDoc) {
                missingDocsCount++;
            }
        });

        setActionKpis({
            severeOverdue: severeOverdueCount,
            undeclared: undeclaredCount,
            locked: lockedCount,
            missingDocs: missingDocsCount
        });

        // Calc SLA Metrics
        const agencyMap = new Map<string, SlaMetric>();
        allAssets.forEach(a => {
            if (a.status === 'scrapped') return; // Skip scrapped assets

            let agency = a.inspection_agency;
            if (!agency && a.events && a.events.length > 0) {
                const validEvents = a.events.filter((e: any) => e.agency);
                if (validEvents.length > 0) {
                    validEvents.sort((e1: any, e2: any) => {
                        if (!e1.performed_date) return 1;
                        if (!e2.performed_date) return -1;
                        return new Date(e2.performed_date).getTime() - new Date(e1.performed_date).getTime();
                    });
                    agency = validEvents[0].agency;
                }
            }
            const finalAgency = agency || 'Không xác định';

            if (!agencyMap.has(finalAgency)) {
                agencyMap.set(finalAgency, { agency: finalAgency, total: 0, overdue: 0, missingStamp: 0, missingAgency: 0, missingDate: 0 });
            }

            const metric = agencyMap.get(finalAgency)!;
            metric.total++;

            if (computeStatus(a) === 'overdue') metric.overdue++;
            if (!a.stamp_no) metric.missingStamp++;
            if (finalAgency === 'Không xác định') metric.missingAgency++;
            if (!a.next_due_date) metric.missingDate++;
        });

        const slaMapArray = Array.from(agencyMap.values()).sort((a, b) => b.total - a.total);
        setSlaMetrics(slaMapArray);

        // Calc Top 10 Priority Lists
        // 1. Top Overdue
        const overdueItems = allAssets
            .filter(a => computeStatus(a) === 'overdue' && a.next_due_date)
            .map(a => {
                const dueDate = new Date(a.next_due_date!);
                const diffTime = Math.abs(today.getTime() - dueDate.getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                return { ...a, daysOverdue: diffDays };
            })
            .sort((a, b) => b.daysOverdue! - a.daysOverdue!)
            .slice(0, 10);
        setTopOverdue(overdueItems);

        // 2. Top Due Soon
        const dueSoonItems = allAssets
            .filter(a => computeStatus(a) === 'due_soon' && a.next_due_date)
            .map(a => {
                const dueDate = new Date(a.next_due_date!);
                const diffTime = dueDate.getTime() - today.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                return { ...a, daysRemaining: diffDays >= 0 ? diffDays : 0 };
            })
            .sort((a, b) => a.daysRemaining! - b.daysRemaining!)
            .slice(0, 10);
        setTopDueSoon(dueSoonItems);

        // 3. Top Undeclared
        const undeclaredItems = allAssets
            .filter(a => a.declared_status === 'Chưa')
            .sort((a, b) => {
                if (!a.next_due_date && !b.next_due_date) return 0;
                if (!a.next_due_date) return 1;
                if (!b.next_due_date) return -1;
                return new Date(a.next_due_date).getTime() - new Date(b.next_due_date).getTime();
            })
            .slice(0, 10);
        setTopUndeclared(undeclaredItems);

        // Site Aggregates (Only when ALL selected)
        if (selectedSite === 'ALL') {
            const aggregates = allowedSites.filter(s => s.id !== 'ALL').map(site => {
                const siteAssets = allAssets.filter(a => a.site_id === site.id);
                return {
                    siteId: site.id,
                    siteName: site.name,
                    total: siteAssets.length,
                    ok: siteAssets.filter(a => computeStatus(a) === 'ok').length,
                    dueSoon: siteAssets.filter(a => computeStatus(a) === 'due_soon').length,
                    overdue: siteAssets.filter(a => computeStatus(a) === 'overdue').length,
                    locked: siteAssets.filter(a => a.status === 'locked').length,
                };
            });
            setSiteAggregates(aggregates);
        }
    }, [allAssets, siteSettingsMap, filterThreshold, selectedSite, allowedSites, viewMode]);

    const handleSaveSnapshot = async () => {
        if (!confirm('Xác nhận chốt số liệu báo cáo cho tháng này? Nếu đã chốt, số liệu mới sẽ ghi đè lên số cũ.')) return;
        setIsSavingSnapshot(true);
        try {
            const date = new Date();
            const periodValue = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

            const sitesToSave = selectedSite === 'ALL' ? allowedSites.filter(s => s.id !== 'ALL').map(s => s.id) : [selectedSite];

            for (const sId of sitesToSave) {
                const siteAssets = allAssets.filter(a => a.site_id === sId);
                if (siteAssets.length === 0) continue;

                const configDays = siteSettingsMap[sId] || 30;
                const threshold = filterThreshold === 'default' ? configDays : parseInt(filterThreshold, 10);

                const computeStatus = (nextDt: string | null) => assetsService.computeDueStatus(nextDt, threshold);

                const snapshotPayload = {
                    site_id: sId,
                    period_type: 'month' as const,
                    period_value: periodValue,
                    total: siteAssets.length,
                    ok_count: siteAssets.filter(a => computeStatus(a.next_due_date) === 'ok').length,
                    due_soon_count: siteAssets.filter(a => computeStatus(a.next_due_date) === 'due_soon').length,
                    overdue_count: siteAssets.filter(a => computeStatus(a.next_due_date) === 'overdue').length,
                    declared_count: siteAssets.filter(a => a.declared_status !== 'Chưa').length,
                    not_declared_count: siteAssets.filter(a => a.declared_status === 'Chưa').length,
                    locked_count: siteAssets.filter(a => a.status === 'locked').length,
                    due_soon_days: configDays
                };
                await kpiSnapshotService.saveSnapshot(snapshotPayload);
            }
            toast.success('Chốt báo cáo thành công!');
        } catch (err: any) {
            toast.error(err.message || 'Lỗi lưu chốt báo cáo');
        } finally {
            setIsSavingSnapshot(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 min-h-[400px]">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                <p className="text-slate-500">Đang tải dữ liệu tổng quan...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 text-red-600 p-6 rounded-2xl border border-red-100 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 mr-3" />
                <span>{error}</span>
            </div>
        );
    }

    const statCards = [
        {
            title: 'Tổng thiết bị',
            value: stats.total,
            icon: Wrench,
            color: 'text-blue-600',
            bgColor: 'bg-blue-50',
            borderColor: 'border-blue-100'
        },
        {
            title: 'Đang hoạt động',
            value: stats.inService,
            icon: CheckCircle2,
            color: 'text-emerald-600',
            bgColor: 'bg-emerald-50',
            borderColor: 'border-emerald-100'
        },
        {
            title: 'Sắp đến hạn',
            value: stats.dueSoon,
            icon: Clock,
            color: 'text-orange-600',
            bgColor: 'bg-orange-50',
            borderColor: 'border-orange-100'
        },
        {
            title: 'Đã quá hạn',
            value: stats.overdue,
            icon: AlertTriangle,
            color: 'text-red-600',
            bgColor: 'bg-red-50',
            borderColor: 'border-red-100'
        }
    ];

    const actionCards = [
        {
            title: 'Quá hạn nặng',
            description: 'Thiết bị đã quá hạn kiểm định vượt mốc cho phép',
            value: actionKpis.severeOverdue,
            icon: ShieldAlert,
            color: 'text-rose-600',
            bgColor: 'bg-rose-50',
            hoverBorder: 'hover:border-rose-300',
            onClick: () => navigate('/qua-han?tab=overdue&minOverdueDays=30')
        },
        {
            title: 'Chưa khai báo',
            description: 'Thiết bị cần khai báo pháp lý với cơ quan nhà nước',
            value: actionKpis.undeclared,
            icon: FileWarning,
            color: 'text-amber-600',
            bgColor: 'bg-amber-50',
            hoverBorder: 'hover:border-amber-300',
            onClick: () => navigate('/thiet-bi?declared=false')
        },
        {
            title: 'Thiết bị bị khóa',
            description: 'Các thiết bị bị đình chỉ do rủi ro an toàn',
            value: actionKpis.locked,
            icon: LockKeyhole,
            color: 'text-slate-600',
            bgColor: 'bg-slate-100',
            hoverBorder: 'hover:border-slate-300',
            onClick: () => navigate('/thiet-bi?status=locked')
        },
        {
            title: 'Thiếu hồ sơ',
            description: 'Trống tem, trống đơn vị kiểm định hoặc thiếu nợ CV',
            value: actionKpis.missingDocs,
            icon: FileQuestion,
            color: 'text-indigo-600',
            bgColor: 'bg-indigo-50',
            hoverBorder: 'hover:border-indigo-300',
            onClick: () => navigate('/thiet-bi?missingDocs=true')
        }
    ];

    // Priority Tables Common Renderer
    const renderPriorityList = (
        title: string,
        icon: any,
        iconColor: string,
        data: TopAsset[],
        emptyMsg: string,
        type: 'overdue' | 'dueSoon' | 'undeclared',
        onViewAll?: () => void
    ) => {
        const Icon = icon;

        // Helper check valid date / render badges
        const renderDaysBadge = (item: TopAsset, type: string) => {
            if (type === 'undeclared') {
                return (
                    <span className="inline-flex items-center justify-center min-w-[90px] px-2 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap leading-none">
                        Chưa khai báo
                    </span>
                );
            }

            const isOverdue = type === 'overdue';
            const days = isOverdue ? item.daysOverdue : item.daysRemaining;

            // Guard Date Validate
            let isInvalid = false;
            if (item.next_due_date) {
                const year = new Date(item.next_due_date).getFullYear();
                if (year < 2000 || year > 2100 || (days !== undefined && days > 3650)) {
                    isInvalid = true;
                }
            }

            if (isInvalid) {
                return (
                    <span className="inline-flex items-center justify-center min-w-[90px] px-2 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300 whitespace-nowrap leading-none" title="Ngày kiểm định không hợp lệ">
                        Dữ liệu ngày sai
                    </span>
                );
            }

            if (isOverdue) {
                return (
                    <span className="inline-flex items-center justify-center min-w-[90px] px-2 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200 whitespace-nowrap leading-none">
                        Quá hạn {days} ngày
                    </span>
                );
            }

            return (
                <span className="inline-flex items-center justify-center min-w-[90px] px-2 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-800 border border-orange-200 whitespace-nowrap leading-none">
                    Còn {days} ngày
                </span>
            );
        };

        return (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm mb-6">
                <div className="px-5 py-4 lg:px-6 lg:py-5 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="text-base lg:text-lg font-bold text-slate-800 flex items-center gap-2">
                        <Icon className={`w-5 h-5 ${iconColor}`} />
                        {title}
                    </h2>
                    {onViewAll && (
                        <button onClick={onViewAll} className="text-sm font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap ml-2">
                            Xem tất cả
                        </button>
                    )}
                </div>
                {data.length > 0 ? (
                    <div>
                        {/* Desktop Header */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full table-fixed divide-y divide-slate-100">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-600 text-left">
                                        <th className="px-6 py-3 w-[220px]">Thiết bị</th>
                                        {selectedSite === 'ALL' && <th className="px-6 py-3 w-[80px]">Nhà máy</th>}
                                        <th className="px-6 py-3 w-[180px]">Vị trí</th>
                                        <th className="px-6 py-3 w-[120px]">Hạn kiểm định</th>
                                        <th className="px-6 py-3 w-[140px] text-right">
                                            {type === 'overdue' && 'Mức quá hạn'}
                                            {type === 'dueSoon' && 'Thời hạn còn lại'}
                                            {type === 'undeclared' && 'Tình trạng'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {data.map((asset) => {
                                        let isInvalidDate = false;
                                        if (asset.next_due_date) {
                                            const year = new Date(asset.next_due_date).getFullYear();
                                            if (year < 2000 || year > 2100) isInvalidDate = true;
                                        }

                                        return (
                                            <tr
                                                key={asset.id}
                                                className="hover:bg-slate-50 cursor-pointer transition-colors group"
                                                onClick={() => navigate(`/thiet-bi/${asset.id}`)}
                                            >
                                                <td className="px-6 py-3 align-top">
                                                    <div className="font-semibold text-slate-900 break-words leading-5 group-hover:text-blue-600 transition-colors">
                                                        {asset.asset_code}
                                                    </div>
                                                    <div className="text-slate-500 text-sm line-clamp-2 leading-5 mt-0.5" title={asset.equipment_type || asset.equipment_name || undefined}>
                                                        {asset.equipment_type || asset.equipment_name}
                                                    </div>
                                                </td>
                                                {selectedSite === 'ALL' && (
                                                    <td className="px-6 py-3 align-top">
                                                        <span className="inline-flex items-center h-6 px-2 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100 whitespace-nowrap">
                                                            {asset.site_id}
                                                        </span>
                                                    </td>
                                                )}
                                                <td className="px-6 py-3 align-top">
                                                    <div className="text-slate-600 text-sm line-clamp-2 leading-5 break-words" title={asset.location || undefined}>
                                                        {asset.location}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-3 align-top">
                                                    <span className={`font-medium ${isInvalidDate ? 'text-slate-500' : type === 'overdue' ? 'text-red-600' : type === 'dueSoon' ? 'text-orange-600' : 'text-slate-900'}`}>
                                                        {asset.next_due_date ? formatDate(asset.next_due_date) : '-'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-3 align-top text-right">
                                                    {renderDaysBadge(asset, type)}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Card Layout */}
                        <div className="md:hidden divide-y divide-slate-100">
                            {data.map((asset) => {
                                let isInvalidDate = false;
                                if (asset.next_due_date) {
                                    const year = new Date(asset.next_due_date).getFullYear();
                                    if (year < 2000 || year > 2100) isInvalidDate = true;
                                }

                                return (
                                    <div
                                        key={asset.id}
                                        className="p-4 flex flex-col cursor-pointer hover:bg-slate-50 transition-colors group gap-2"
                                        onClick={() => navigate(`/thiet-bi/${asset.id}`)}
                                    >
                                        <div className="flex justify-between items-start gap-4">
                                            <div className="flex-1 min-w-0">
                                                <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors break-words leading-5">
                                                    {asset.asset_code}
                                                </div>
                                                <div className="text-sm text-slate-500 line-clamp-2 leading-5 mt-0.5">
                                                    {asset.equipment_type || asset.equipment_name}
                                                </div>
                                            </div>
                                            <div className="shrink-0 pt-0.5">
                                                {renderDaysBadge(asset, type)}
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 mt-1">
                                            {selectedSite === 'ALL' && (
                                                <span className="inline-flex items-center h-6 px-2 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100 whitespace-nowrap">
                                                    {asset.site_id}
                                                </span>
                                            )}
                                            <div className="text-sm text-slate-600 line-clamp-1 leading-5 break-words flex-1">
                                                {asset.location}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between text-sm mt-1 border-t border-slate-50 pt-2 pb-1">
                                            <span className="text-slate-500">Hạn KĐ:</span>
                                            <span className={`font-medium ${isInvalidDate ? 'text-slate-500' : type === 'overdue' ? 'text-red-600' : type === 'dueSoon' ? 'text-orange-600' : 'text-slate-900'}`}>
                                                {asset.next_due_date ? formatDate(asset.next_due_date) : '-'}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="p-8 text-center text-slate-500 flex flex-col items-center border-t border-slate-50 bg-slate-50/50">
                        <SearchX className="w-12 h-12 text-slate-300 mb-3" />
                        <p>{emptyMsg}</p>
                    </div>
                )}
            </div>
        );
    };

    // Custom Tooltip for Recharts
    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            const total = payload.reduce((sum: number, entry: any) => sum + entry.value, 0);

            return (
                <div className="bg-white p-3 border border-slate-200 shadow-lg rounded-lg max-w-xs text-sm">
                    {label && <p className="font-bold text-slate-800 mb-2 border-b pb-1">{label}</p>}
                    {payload.map((entry: any, index: number) => {
                        const percent = total > 0 ? ((entry.value / total) * 100).toFixed(1) : 0;
                        return (
                            <div key={`item-${index}`} className="flex items-center justify-between gap-4 mb-1">
                                <div className="flex items-center gap-2">
                                    <span style={{ backgroundColor: entry.color }} className="w-3 h-3 rounded-full inline-block"></span>
                                    <span className="text-slate-600 font-medium">{entry.name}:</span>
                                </div>
                                <div className="text-right">
                                    <span className="font-bold text-slate-900">{entry.value}</span>
                                    <span className="text-slate-400 text-xs ml-1">({percent}%)</span>
                                </div>
                            </div>
                        );
                    })}
                    <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between font-bold text-slate-800">
                        <span>Tổng cộng:</span>
                        <span>{total}</span>
                    </div>
                </div>
            );
        }
        return null;
    };

    const renderCharts = () => {
        if (!chartDataState) return null;

        const { type, data, dueData, declaredData } = chartDataState;

        // Check empty states
        const isAllEmpty = type === 'ALL' && (!data || data.length === 0 || data.every((d: any) => d.ok === 0 && d.due_soon === 0 && d.overdue === 0 && d.declared === 0 && d.undeclared === 0));
        const isSingleDueEmpty = type === 'SINGLE' && (!dueData || dueData.every((d: any) => d.value === 0));
        const isSingleDeclaredEmpty = type === 'SINGLE' && (!declaredData || declaredData.every((d: any) => d.value === 0));

        return (
            <div className="mt-8">
                <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-indigo-600" />
                    Biểu đồ thống kê tự động
                </h2>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Chart A: Due Status */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-5 flex flex-col">
                        <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <Clock className="w-4 h-4 text-orange-500" /> Tình trạng hạn kiểm định
                        </h3>
                        <div className="h-[320px] w-full flex-grow flex items-center justify-center">
                            {(type === 'ALL' ? isAllEmpty : isSingleDueEmpty) ? (
                                <div className="text-slate-400 flex flex-col items-center">
                                    <SearchX className="w-8 h-8 mb-2 opacity-50" />
                                    <span>Chưa có dữ liệu để vẽ biểu đồ</span>
                                </div>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    {type === 'ALL' ? (
                                        <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B' }} />
                                            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B' }} />
                                            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F1F5F9' }} />
                                            <Legend wrapperStyle={{ paddingTop: '20px' }} />
                                            <Bar dataKey="ok" stackId="a" name="Bình thường" fill="#10b981" radius={[0, 0, 4, 4]} maxBarSize={50} />
                                            <Bar dataKey="due_soon" stackId="a" name="Sắp đến hạn" fill="#f59e0b" maxBarSize={50} />
                                            <Bar dataKey="overdue" stackId="a" name="Quá hạn" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={50} />
                                        </BarChart>
                                    ) : (
                                        <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                            <Pie
                                                data={dueData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={70}
                                                outerRadius={100}
                                                paddingAngle={2}
                                                dataKey="value"
                                                stroke="none"
                                            >
                                                {dueData.map((entry: any, index: number) => (
                                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip content={<CustomTooltip />} />
                                            <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '20px' }} />
                                        </PieChart>
                                    )}
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>

                    {/* Chart B: Declared Status */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-5 flex flex-col">
                        <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-emerald-500" /> Tình trạng khai báo pháp lý
                        </h3>
                        <div className="h-[320px] w-full flex-grow flex items-center justify-center">
                            {(type === 'ALL' ? isAllEmpty : isSingleDeclaredEmpty) ? (
                                <div className="text-slate-400 flex flex-col items-center">
                                    <SearchX className="w-8 h-8 mb-2 opacity-50" />
                                    <span>Chưa có dữ liệu để vẽ biểu đồ</span>
                                </div>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    {type === 'ALL' ? (
                                        <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B' }} />
                                            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B' }} />
                                            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F1F5F9' }} />
                                            <Legend wrapperStyle={{ paddingTop: '20px' }} />
                                            <Bar dataKey="undeclared" stackId="b" name="Chưa khai báo" fill="#94a3b8" radius={[0, 0, 4, 4]} maxBarSize={50} />
                                            <Bar dataKey="declared" stackId="b" name="Đã khai báo" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={50} />
                                        </BarChart>
                                    ) : (
                                        <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                            <Pie
                                                data={declaredData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={70}
                                                outerRadius={100}
                                                paddingAngle={2}
                                                dataKey="value"
                                                stroke="none"
                                            >
                                                {declaredData.map((entry: any, index: number) => (
                                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip content={<CustomTooltip />} />
                                            <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '20px' }} />
                                        </PieChart>
                                    )}
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold text-slate-900">Tổng quan</h1>
                        <div className="flex bg-slate-100 p-1 rounded-lg">
                            <button
                                onClick={() => setViewMode('live')}
                                className={`px-3 py-1 text-sm font-medium rounded-md transition-colors ${viewMode === 'live' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Live
                            </button>
                            <button
                                onClick={() => setViewMode('snapshot')}
                                className={`px-3 py-1 text-sm font-medium rounded-md flex items-center gap-1 transition-colors ${viewMode === 'snapshot' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                <History className="w-3.5 h-3.5" /> Báo cáo
                            </button>
                        </div>
                    </div>
                    <p className="text-sm text-slate-500 mt-1">Bảng điều khiển và theo dõi tình hình thiết bị.</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 bg-white px-3 py-2 border border-slate-200 rounded-lg shadow-sm">
                        <Filter className="w-4 h-4 text-slate-500" />
                        <span className="text-sm font-medium text-slate-700 whitespace-nowrap">Ngưỡng sắp đến hạn:</span>
                        <select
                            value={filterThreshold}
                            onChange={(e) => setFilterThreshold(e.target.value)}
                            disabled={selectedSite === 'ALL'}
                            className="text-sm border-none bg-transparent font-medium text-slate-900 focus:ring-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed pr-6 py-0 appearance-none"
                        >
                            <option value="default">Theo cấu hình nhà máy</option>
                            {selectedSite !== 'ALL' && (
                                <>
                                    <option value="7">7 ngày</option>
                                    <option value="15">15 ngày</option>
                                    <option value="30">30 ngày</option>
                                    <option value="60">60 ngày</option>
                                    <option value="90">90 ngày</option>
                                </>
                            )}
                        </select>
                    </div>

                    {(userRole === 'admin' || userRole === 'hse') && viewMode === 'live' && (
                        <button
                            onClick={handleSaveSnapshot}
                            disabled={isSavingSnapshot}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-sm transition-colors disabled:opacity-50"
                        >
                            {isSavingSnapshot ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Chốt báo cáo tháng này
                        </button>
                    )}
                </div>
            </div>

            {viewMode === 'snapshot' && !hasSnapshotData ? (
                <div className="bg-white border text-center border-slate-200 rounded-2xl p-12 flex flex-col items-center shadow-sm">
                    <History className="w-12 h-12 text-slate-300 mb-4" />
                    <h3 className="text-lg font-bold text-slate-800 mb-2">Chưa có dữ liệu chốt kỳ</h3>
                    <p className="text-slate-500 max-w-md">Nhà máy này chưa được chốt số liệu báo cáo cho tháng hiện tại. Vui lòng chuyển sang tab Live để tính toán và chốt dữ liệu.</p>
                    <button onClick={() => setViewMode('live')} className="mt-6 px-4 py-2 bg-indigo-50 text-indigo-700 font-medium rounded-lg hover:bg-indigo-100 transition-colors">
                        Trở lại Live
                    </button>
                </div>
            ) : (
                <>
                    {/* General Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                        {statCards.map((card, idx) => (
                            <div key={idx} className={`bg-white rounded-2xl border ${card.borderColor} shadow-sm overflow-hidden flex flex-col`}>
                                <div className="p-5 lg:p-6 flex items-start justify-between">
                                    <div>
                                        <p className="text-sm font-medium text-slate-500 mb-1">{card.title}</p>
                                        <h3 className="text-3xl font-bold text-slate-900">{card.value}</h3>
                                    </div>
                                    <div className={`w-12 h-12 ${card.bgColor} rounded-xl flex items-center justify-center shrink-0`}>
                                        <card.icon className={`w-6 h-6 ${card.color}`} />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Action KPI Cards */}
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                            Các hạng mục cần chú ý
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {actionCards.map((action, idx) => (
                                <div
                                    key={idx}
                                    onClick={action.onClick}
                                    className={`bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col items-start cursor-pointer transition-all duration-200 ${action.hoverBorder} hover:shadow-md group`}
                                >
                                    <div className="flex items-center justify-between w-full mb-3">
                                        <div className={`p-2 rounded-lg ${action.bgColor}`}>
                                            <action.icon className={`w-5 h-5 ${action.color}`} />
                                        </div>
                                        <span className={`text-2xl font-bold ${action.value > 0 ? action.color : 'text-slate-300'}`}>
                                            {action.value}
                                        </span>
                                    </div>
                                    <h3 className="font-semibold text-slate-800 mb-1 group-hover:text-blue-600 transition-colors">{action.title}</h3>
                                    <p className="text-xs text-slate-500 line-clamp-2 flex-grow mb-4">{action.description}</p>

                                    <div className="mt-auto w-full pt-3 border-t border-slate-100 flex items-center text-xs font-medium text-blue-600 group-hover:text-blue-700">
                                        Xem danh sách <ChevronRight className="w-4 h-4 ml-auto" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Recharts Block (Only Live mode) */}
                    {viewMode === 'live' && renderCharts()}

                    {/* Top 10 Priority Lists (Visible on ALL and Specific Sites) */}
                    {viewMode === 'live' && (
                        <div className="mt-8 space-y-6">
                            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                Bảng theo dõi ưu tiên
                            </h2>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                <div className="space-y-6 xl:col-span-1">
                                    {renderPriorityList(
                                        'Top 10 thiết bị quá hạn nặng nhất',
                                        ShieldAlert,
                                        'text-red-600',
                                        topOverdue,
                                        'Rất tốt! Không có thiết bị nào đang quá hạn trên hệ thống.',
                                        'overdue',
                                        () => navigate('/qua-han')
                                    )}

                                    {renderPriorityList(
                                        'Top 10 thiết bị chưa khai báo',
                                        FileWarning,
                                        'text-amber-600',
                                        topUndeclared,
                                        'Tuyệt vời! Toàn bộ thiết bị đã được khai báo hồ sơ pháp lý.',
                                        'undeclared',
                                        () => navigate('/thiet-bi?declared=false')
                                    )}
                                </div>

                                <div className="space-y-6 xl:col-span-1">
                                    {renderPriorityList(
                                        'Top 10 thiết bị sắp đến hạn gần nhất',
                                        BellRing,
                                        'text-orange-600',
                                        topDueSoon,
                                        'Không có thiết bị nào sắp đến hạn kiểm định trong thời gian tới.',
                                        'dueSoon'
                                    )}

                                    {/* Site Aggregates Summary when ALL selected - move it here contextually */}
                                    {selectedSite === 'ALL' && siteAggregates.length > 0 && (
                                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
                                            <div className="px-5 py-4 lg:px-6 lg:py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <h2 className="text-base lg:text-lg font-bold text-slate-800 flex items-center gap-2">
                                                    <Building2 className="w-5 h-5 text-blue-600" />
                                                    Tổng hợp theo nhà máy
                                                </h2>
                                                {/* Segmented Control */}
                                                <div className="flex p-0.5 bg-slate-100 rounded-lg">
                                                    <button
                                                        onClick={() => setSiteAggregatesViewMode('chart')}
                                                        className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${siteAggregatesViewMode === 'chart'
                                                            ? 'bg-white text-blue-700 shadow-sm'
                                                            : 'text-slate-600 hover:text-slate-900'
                                                            }`}
                                                    >
                                                        <BarChart3 className="w-4 h-4" />
                                                        <span>Biểu đồ</span>
                                                    </button>
                                                    <button
                                                        onClick={() => setSiteAggregatesViewMode('table')}
                                                        className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${siteAggregatesViewMode === 'table'
                                                            ? 'bg-white text-blue-700 shadow-sm'
                                                            : 'text-slate-600 hover:text-slate-900'
                                                            }`}
                                                    >
                                                        <Activity className="w-4 h-4" />
                                                        <span>Bảng</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {siteAggregatesViewMode === 'chart' ? (
                                                <div className="p-5">
                                                    <div className="h-[240px] lg:h-[300px] w-full">
                                                        <ResponsiveContainer width="100%" height="100%">
                                                            <BarChart data={siteAggregates} margin={{ top: 20, right: 0, left: -20, bottom: 0 }}>
                                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                                                <XAxis dataKey="siteId" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                                                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                                                                <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F1F5F9' }} />
                                                                <Bar dataKey="ok" stackId="a" name="Bình thường" fill="#10b981" radius={[0, 0, 4, 4]} maxBarSize={60} />
                                                                <Bar dataKey="dueSoon" stackId="a" name="Sắp đến hạn" fill="#f59e0b" maxBarSize={60} />
                                                                <Bar dataKey="overdue" stackId="a" name="Quá hạn" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={60} onClick={(data: any) => data?.siteId && setSelectedSite(data.siteId)} className="cursor-pointer" />
                                                            </BarChart>
                                                        </ResponsiveContainer>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-left border-collapse table-fixed">
                                                        <thead>
                                                            <tr className="bg-slate-50 border-b border-slate-100 text-xs text-slate-500 font-medium whitespace-nowrap">
                                                                <th className="px-3 py-3 font-semibold text-slate-700 w-[72px]">Nhà máy</th>
                                                                <th className="px-2 py-3 text-center w-[72px]">Tổng</th>
                                                                <th className="px-2 py-3 text-center w-[92px]">Sắp đ.hạn</th>
                                                                <th className="px-2 py-3 text-center w-[72px]">Quá hạn</th>
                                                                <th className="px-2 py-3 text-center w-[60px]">Khóa</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100">
                                                            {siteAggregates.map((site) => (
                                                                <tr
                                                                    key={site.siteId}
                                                                    className="hover:bg-slate-100 cursor-pointer transition-colors group"
                                                                    onClick={() => setSelectedSite(site.siteId)}
                                                                >
                                                                    <td className="px-3 py-3 align-middle">
                                                                        <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors whitespace-nowrap text-sm">
                                                                            {site.siteId}
                                                                        </div>
                                                                    </td>
                                                                    <td className="px-2 py-3 align-middle text-center">
                                                                        <span className="inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 whitespace-nowrap">
                                                                            {site.total}
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-2 py-3 align-middle text-center">
                                                                        <span className={`inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${site.dueSoon > 0 ? 'bg-orange-100 text-orange-700' : 'bg-slate-50 text-slate-500'}`}>
                                                                            {site.dueSoon}
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-2 py-3 align-middle text-center">
                                                                        <span className={`inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${site.overdue > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-50 text-slate-500'}`}>
                                                                            {site.overdue}
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-2 py-3 align-middle text-center">
                                                                        <span className={`inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${site.locked > 0 ? 'bg-slate-200 text-slate-700' : 'bg-emerald-50 text-emerald-700'}`}>
                                                                            {site.locked}
                                                                        </span>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* SLA Metrics Dashboard */}
                                    {slaMetrics.length > 0 && (
                                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
                                            <div className="px-5 py-4 lg:px-6 lg:py-5 border-b border-slate-100 flex items-center justify-between">
                                                <h2 className="text-base lg:text-lg font-bold text-slate-800 flex items-center gap-2">
                                                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                                                    Thống kê SLA Đơn vị kiểm định
                                                </h2>
                                            </div>
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left border-collapse">
                                                    <thead>
                                                        <tr className="bg-slate-50 border-b border-slate-100 text-sm text-slate-500 font-medium">
                                                            <th className="px-6 py-4 font-semibold text-slate-700 min-w-[200px]">Đơn vị kiểm định</th>
                                                            <th className="px-6 py-4 text-center">Tổng thiết bị</th>
                                                            <th className="px-6 py-4 text-center">Quá hạn</th>
                                                            <th className="px-6 py-4 text-center">Thiếu tem</th>
                                                            <th className="px-6 py-4 text-center">Thiếu ĐV</th>
                                                            <th className="px-6 py-4 text-center">Thiếu ngày</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {slaMetrics.map((sla) => (
                                                            <tr key={sla.agency} className="hover:bg-slate-50 transition-colors group">
                                                                <td className="px-6 py-4">
                                                                    <div className="font-semibold text-slate-900 truncate max-w-[250px]" title={sla.agency}>{sla.agency}</div>
                                                                </td>
                                                                <td className="px-6 py-4 text-center">
                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                                                                        {sla.total}
                                                                    </span>
                                                                </td>
                                                                <td className="px-6 py-4 text-center">
                                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${sla.overdue > 0 ? 'bg-red-50 text-red-700 font-bold' : 'bg-slate-50 text-slate-500'}`}>
                                                                        {sla.overdue}
                                                                    </span>
                                                                </td>
                                                                <td className="px-6 py-4 text-center">
                                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${sla.missingStamp > 0 ? 'bg-amber-50 text-amber-700 font-bold' : 'bg-slate-50 text-slate-500'}`}>
                                                                        {sla.missingStamp}
                                                                    </span>
                                                                </td>
                                                                <td className="px-6 py-4 text-center">
                                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${sla.missingAgency > 0 ? 'bg-orange-50 text-orange-700 font-bold' : 'bg-slate-50 text-slate-500'}`}>
                                                                        {sla.missingAgency}
                                                                    </span>
                                                                </td>
                                                                <td className="px-6 py-4 text-center">
                                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${sla.missingDate > 0 ? 'bg-rose-50 text-rose-700 font-bold' : 'bg-slate-50 text-slate-500'}`}>
                                                                        {sla.missingDate}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};
