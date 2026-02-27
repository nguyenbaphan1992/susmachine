import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSiteContext } from '../contexts/SiteContext';
import { alertsService, type AlertSetting } from '../services/alertsService';
import { Settings, Plus, Trash2, Mail, Clock, ShieldCheck, MailWarning, Loader2, AlertTriangle } from 'lucide-react';

export const AlertSettings = () => {
    const { user } = useAuth();
    const { selectedSite } = useSiteContext();
    const [settings, setSettings] = useState<AlertSetting[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isTestLoading, setIsTestLoading] = useState(false);
    const [isAdding, setIsAdding] = useState(false);

    // Form state
    const [email, setEmail] = useState('');
    const [daysBefore, setDaysBefore] = useState(15);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    // Fallback if uploading/adding while 'ALL' is selected
    const targetSite = selectedSite === 'ALL' ? (user?.user_metadata?.site_id || 'RG1') : selectedSite;

    useEffect(() => {
        if (selectedSite) {
            loadSettings();
        }
    }, [selectedSite]);

    const loadSettings = async () => {
        try {
            setIsLoading(true);
            const data = await alertsService.getSettings(selectedSite);
            setSettings(data);
        } catch (err: any) {
            console.error(err);
            setError('Lỗi khi tải cấu hình cảnh báo');
        } finally {
            setIsLoading(false);
        }
    };

    const handleAddSetting = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !email.includes('@')) {
            setError('Email không hợp lệ');
            return;
        }

        try {
            setError('');
            await alertsService.createSetting({
                site_id: targetSite,
                recipient_email: email,
                days_before: daysBefore,
                enabled: true
            });
            setSuccessMsg('Đã thêm cấu hình thành công');
            setEmail('');
            setDaysBefore(15);
            setIsAdding(false);
            loadSettings();

            setTimeout(() => setSuccessMsg(''), 3000);
        } catch (err: any) {
            setError(err.message || 'Có lỗi xảy ra khi thêm cấu hình');
        }
    };

    const handleToggleEnable = async (setting: AlertSetting) => {
        try {
            await alertsService.updateSetting(setting.id, { enabled: !setting.enabled });
            loadSettings();
        } catch (err) {
            console.error('Lỗi khi cập nhật trạng thái:', err);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Bạn có chắc chắn muốn xoá cấu hình này?')) return;
        try {
            await alertsService.deleteSetting(id);
            loadSettings();
        } catch (err) {
            console.error('Lỗi khi xoá cấu hình:', err);
        }
    };

    const handleTestAlert = async () => {
        try {
            setIsTestLoading(true);
            setError('');
            setSuccessMsg('');
            const response = await alertsService.testAlerts();
            setSuccessMsg(`Đã gửi yêu cầu test thành công. Kết quả: ${JSON.stringify(response)}`);
        } catch (err: any) {
            setError(err.message || 'Lỗi khi gọi hàm cảnh báo');
        } finally {
            setIsTestLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin text-primary-600">
                    <Settings size={32} />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center flex-wrap gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Cấu hình cảnh báo {selectedSite !== 'ALL' ? `(${selectedSite})` : ''}</h1>
                    <p className="text-slate-500 mt-1">Cài đặt gửi email cảnh báo thiết bị sắp đến hạn kiểm định.</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={handleTestAlert}
                        disabled={isTestLoading}
                        className="flex items-center gap-2 bg-slate-100 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50"
                    >
                        {isTestLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <MailWarning className="w-5 h-5" />}
                        Test Gửi Cảnh Báo
                    </button>
                    <button
                        onClick={() => setIsAdding(!isAdding)}
                        className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                    >
                        <Plus className="w-5 h-5" />
                        Thêm cấu hình
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-red-50 text-red-600 p-4 rounded-lg flex items-start gap-3 border border-red-100">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                    <p>{error}</p>
                </div>
            )}

            {successMsg && (
                <div className="bg-emerald-50 text-emerald-600 p-4 rounded-lg flex items-start gap-3 border border-emerald-100">
                    <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
                    <p>{successMsg}</p>
                </div>
            )}

            {isAdding && (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 animate-in slide-in-from-top-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-4">Thêm người nhận cảnh báo</h3>
                    <form onSubmit={handleAddSetting} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Email nhận</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Mail className="h-5 w-5 text-slate-400" />
                                    </div>
                                    <input
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="pl-10 block w-full rounded-lg border-slate-300 shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm border p-2.5"
                                        placeholder="email@example.com"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Số ngày báo trước (Days before)</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Clock className="h-5 w-5 text-slate-400" />
                                    </div>
                                    <input
                                        type="number"
                                        min="1"
                                        max="365"
                                        required
                                        value={daysBefore}
                                        onChange={(e) => setDaysBefore(Number(e.target.value))}
                                        className="pl-10 block w-full rounded-lg border-slate-300 shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm border p-2.5"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setIsAdding(false)}
                                className="px-4 py-2 border border-slate-300 shadow-sm text-sm font-medium rounded-lg text-slate-700 bg-white hover:bg-slate-50"
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-lg text-white bg-primary-600 hover:bg-primary-700"
                            >
                                Lưu cấu hình
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                {settings.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                        <Settings className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                        <p>Chưa có cấu hình cảnh báo nào được thiết lập.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200">
                            <thead className="bg-slate-50">
                                <tr>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                                        Email nhận
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                                        Báo trước
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                                        Trạng thái
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">
                                        Thao tác
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-slate-200">
                                {settings.map((setting) => (
                                    <tr key={setting.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center text-sm text-slate-900">
                                                <Mail className="w-4 h-4 mr-2 text-slate-400" />
                                                {setting.recipient_email}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                                {setting.days_before} ngày
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <button
                                                onClick={() => handleToggleEnable(setting)}
                                                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${setting.enabled ? 'bg-primary-600' : 'bg-slate-200'
                                                    }`}
                                            >
                                                <span className="sr-only">Use setting</span>
                                                <span
                                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${setting.enabled ? 'translate-x-5' : 'translate-x-0'
                                                        }`}
                                                />
                                            </button>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <button
                                                onClick={() => handleDelete(setting.id)}
                                                className="text-red-600 hover:text-red-900 p-2 rounded-lg hover:bg-red-50 transition-colors inline-block"
                                                title="Xoá"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};
