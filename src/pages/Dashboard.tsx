import { useEffect, useState } from 'react';
import {
    Wrench,
    AlertTriangle,
    Clock,
    CheckCircle2,
    Loader2
} from 'lucide-react';
import { assetsService } from '../services/assetsService';

interface DashboardStats {
    total: number;
    inService: number;
    dueSoon: number;
    overdue: number;
    locked: number;
}

export const Dashboard = () => {
    const [stats, setStats] = useState<DashboardStats>({
        total: 0,
        inService: 0,
        dueSoon: 0,
        overdue: 0,
        locked: 0
    });
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                setIsLoading(true);
                const allAssets = await assetsService.list();

                const calculatedStats = {
                    total: allAssets.length,
                    inService: allAssets.filter(a => a.status === 'in_service').length,
                    locked: allAssets.filter(a => a.status === 'locked').length,
                    dueSoon: allAssets.filter(a => assetsService.computeDueStatus(a.next_due_date) === 'due_soon').length,
                    overdue: allAssets.filter(a => assetsService.computeDueStatus(a.next_due_date) === 'overdue').length,
                };

                setStats(calculatedStats);
            } catch (err: any) {
                setError(err.message || 'Không thể tải dữ liệu tổng quan');
            } finally {
                setIsLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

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

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Tổng quan</h1>
                    <p className="text-sm text-slate-500 mt-1">Bảng điều khiển và theo dõi tình hình thiết bị.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {statCards.map((card, idx) => (
                    <div key={idx} className={`bg-white rounded-2xl border ${card.borderColor} shadow-sm overflow-hidden flex flex-col`}>
                        <div className="p-6 flex items-start justify-between">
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

            {/* Extended charts and tables can be added down here */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col min-h-[300px] justify-center text-center">
                    <p className="text-slate-400">Biểu đồ thống kê thiết bị theo tháng (Sắp có)</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col min-h-[300px] justify-center text-center">
                    <p className="text-slate-400">Tóm tắt loại thiết bị (Sắp có)</p>
                </div>
            </div>
        </div>
    );
};
