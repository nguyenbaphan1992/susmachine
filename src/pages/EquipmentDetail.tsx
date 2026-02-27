import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, AlertTriangle, Copy, Check } from 'lucide-react';
import { assetsService } from '../services/assetsService';
import { eventsService } from '../services/eventsService';
import { docsService } from '../services/docsService';
import { formatDate } from '../utils/format';
import type { Asset, AssetEvent, AssetDocument } from '../types/database';
import { EquipmentDocuments } from '../components/equipment/EquipmentDocuments';

export const EquipmentDetail = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();

    const [asset, setAsset] = useState<Asset | null>(null);
    const [latestEvent, setLatestEvent] = useState<AssetEvent | null>(null);
    const [legalDoc, setLegalDoc] = useState<AssetDocument | null>(null);
    const [activeTab, setActiveTab] = useState<'events' | 'documents'>('documents');

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            if (!id) return;
            try {
                setIsLoading(true);

                // Fetch asset
                const assetData = await assetsService.getById(id);
                setAsset(assetData);

                // Fetch events
                const events = await eventsService.listByAsset(id);
                if (events.length > 0) {
                    // Sort to get the latest by performed_date, fallback to created_at
                    const sortedEvents = [...events].sort((a, b) => {
                        const dateA = a.performed_date || a.created_at;
                        const dateB = b.performed_date || b.created_at;
                        return new Date(dateB).getTime() - new Date(dateA).getTime();
                    });
                    setLatestEvent(sortedEvents[0]);
                }

                // Fetch docs to find CV
                const docs = await docsService.listByAsset(id);
                const cvDocs = docs.filter(
                    doc => doc.doc_type === 'legal_confirmation' || doc.doc_type === 'declaration_letter'
                );
                if (cvDocs.length > 0) {
                    const latestCv = [...cvDocs].sort(
                        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                    )[0];
                    setLegalDoc(latestCv);
                }

            } catch (err: any) {
                setError(err.message || 'Lỗi khi tải thông tin chi tiết');
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [id]);

    const handleCopy = () => {
        if (asset?.description_raw) {
            navigator.clipboard.writeText(asset.description_raw);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const formatInterval = (months: number | null | undefined) => {
        if (!months) return '-';
        if (months === 12) return '1 năm';
        return `${months} tháng`;
    };

    const getInterval = () => asset?.interval_text || formatInterval(latestEvent?.interval_months);
    const getLastInspectionDate = () => asset?.last_inspection_date || latestEvent?.performed_date;
    const getStampNo = () => asset?.stamp_no || latestEvent?.stamp_no || '-';
    const getInspectionAgency = () => asset?.inspection_agency || latestEvent?.agency || '-';
    const getDeclaredStatus = () => asset?.declared_status || (legalDoc ? 'Đã khai báo' : '-');
    const getDeclarationDocNo = () => asset?.declaration_doc_no || legalDoc?.doc_no || '-';

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                <p className="text-slate-500">Đang tải thông tin thiết bị...</p>
            </div>
        );
    }

    if (error || !asset) {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
                <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mb-4">
                    <AlertTriangle className="w-8 h-8" />
                </div>
                <p className="text-slate-900 font-medium mb-1">Không thể tải dữ liệu</p>
                <p className="text-slate-500 text-sm mb-6">{error || 'Không tìm thấy thiết bị'}</p>
                <button
                    onClick={() => navigate('/thiet-bi')}
                    className="inline-flex items-center text-primary-600 hover:text-primary-700 font-medium"
                >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Quay lại danh sách
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex items-center gap-4">
                <button
                    onClick={() => navigate('/thiet-bi')}
                    className="p-2 -ml-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                    title="Quay lại"
                >
                    <ArrowLeft className="w-6 h-6" />
                </button>
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Chi tiết Thiết bị: {asset.asset_code}</h1>
                    <p className="text-sm text-slate-500 mt-1">Thông tin tổng hợp và lịch sử kiểm định</p>
                </div>
            </div>

            {/* Bảng thông tin theo mẫu Excel */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                    <h2 className="text-lg font-semibold text-slate-900">Thông tin tổng hợp</h2>
                </div>

                {/* Desktop View */}
                <div className="hidden lg:block overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50/50">
                            <tr>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Vị trí sử dụng</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Loại thiết bị</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 min-w-[150px]">Tên thiết bị</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Số serial/Mã hiệu</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 min-w-[250px]">Miêu tả</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Thời hạn KĐ</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Ngày KĐ gần nhất</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Hạn KĐ tiếp theo</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Tem KĐ số</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Đơn vị KĐ</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Đã khai báo</th>
                                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-slate-500 whitespace-nowrap">Số CV xác nhận</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                            <tr className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-4 py-4 text-sm text-slate-900 whitespace-nowrap">{asset.site_id || '-'}</td>
                                <td className="px-4 py-4 text-sm text-slate-900">
                                    <div className="font-medium text-slate-900">{asset.category_details?.label_full || asset.equipment_category || '-'}</div>
                                    {(asset.category_details?.label_short || asset.equipment_category) && (
                                        <div className="text-xs text-slate-500 mt-1">Hiển thị ngắn: {asset.category_details?.label_short || asset.equipment_category}</div>
                                    )}
                                </td>
                                <td className="px-4 py-4 text-sm text-slate-900">{asset.equipment_name || '-'}</td>
                                <td className="px-4 py-4 text-sm text-slate-900 whitespace-nowrap">{asset.serial_or_model || '-'}</td>
                                <td className="px-4 py-4 text-sm text-slate-700 min-w-[250px] max-w-md">
                                    <div className="flex gap-2 items-start relative group">
                                        <div className="whitespace-pre-line flex-1 font-sans">
                                            {asset.description_raw || <span className="text-slate-400 italic">Chưa có mô tả</span>}
                                        </div>
                                        {asset.description_raw && (
                                            <button
                                                onClick={handleCopy}
                                                className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-md transition-colors flex-shrink-0"
                                                title="Copy mô tả"
                                            >
                                                {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                                            </button>
                                        )}
                                    </div>
                                </td>
                                <td className="px-4 py-4 text-sm text-slate-900 whitespace-nowrap">{getInterval()}</td>
                                <td className="px-4 py-4 text-sm text-slate-900 whitespace-nowrap">{formatDate(getLastInspectionDate())}</td>
                                <td className="px-4 py-4 text-sm text-slate-900 whitespace-nowrap font-medium text-primary-700">{formatDate(asset.next_due_date)}</td>
                                <td className="px-4 py-4 text-sm text-slate-900 whitespace-nowrap">{getStampNo()}</td>
                                <td className="px-4 py-4 text-sm text-slate-900">{getInspectionAgency()}</td>
                                <td className="px-4 py-4 text-sm text-slate-900 whitespace-nowrap">{getDeclaredStatus()}</td>
                                <td className="px-4 py-4 text-sm text-slate-900 whitespace-nowrap">{getDeclarationDocNo()}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                {/* Mobile View */}
                <div className="lg:hidden divide-y divide-slate-100">
                    <div className="p-4 grid grid-cols-1 gap-4">
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-xs text-slate-500 font-medium">Vị trí sử dụng</span>
                            <span className="text-sm text-slate-900 text-right font-medium">{asset.site_id || '-'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2 flex-col gap-1">
                            <span className="text-xs text-slate-500 font-medium">Loại thiết bị</span>
                            <span className="text-sm text-slate-900 font-medium">{asset.category_details?.label_full || asset.equipment_category || '-'}</span>
                            {(asset.category_details?.label_short || asset.equipment_category) && (
                                <span className="text-xs text-slate-500 mt-0.5">Hiển thị ngắn: {asset.category_details?.label_short || asset.equipment_category}</span>
                            )}
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2 flex-col gap-1">
                            <span className="text-xs text-slate-500 font-medium">Tên thiết bị</span>
                            <span className="text-sm text-slate-900 font-medium">{asset.equipment_name || '-'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-xs text-slate-500 font-medium">Số serial/Mã hiệu</span>
                            <span className="text-sm text-slate-900 text-right">{asset.serial_or_model || '-'}</span>
                        </div>
                        <div className="flex flex-col gap-2 border-b border-slate-50 pb-3">
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-slate-500 font-medium">Miêu tả</span>
                                {asset.description_raw && (
                                    <button
                                        onClick={handleCopy}
                                        className="text-xs flex items-center gap-1 text-primary-600 font-medium"
                                    >
                                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                        {copied ? 'Đã copy' : 'Copy'}
                                    </button>
                                )}
                            </div>
                            <div className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg whitespace-pre-line font-sans">
                                {asset.description_raw || <span className="text-slate-400 italic">Chưa có mô tả</span>}
                            </div>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-xs text-slate-500 font-medium">Thời hạn KĐ</span>
                            <span className="text-sm text-slate-900 text-right">{getInterval()}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-xs text-slate-500 font-medium">Ngày KĐ gần nhất</span>
                            <span className="text-sm text-slate-900 text-right">{formatDate(getLastInspectionDate())}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-xs text-slate-500 font-medium">Hạn tiếp theo</span>
                            <span className="text-sm font-semibold text-primary-700 text-right">{formatDate(asset.next_due_date)}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-xs text-slate-500 font-medium">Tem KĐ số</span>
                            <span className="text-sm text-slate-900 text-right">{getStampNo()}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-xs text-slate-500 font-medium">Đơn vị KĐ</span>
                            <span className="text-sm text-slate-900 text-right">{getInspectionAgency()}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-xs text-slate-500 font-medium">Đã khai báo</span>
                            <span className="text-sm text-slate-900 text-right">{getDeclaredStatus()}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-xs text-slate-500 font-medium">Số CV xác nhận</span>
                            <span className="text-sm text-slate-900 text-right">{getDeclarationDocNo()}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs Navigation */}
            <div className="mt-8 border-b border-slate-200">
                <nav className="-mb-px flex space-x-8">
                    <button
                        onClick={() => setActiveTab('events')}
                        className={`
                            whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors
                            ${activeTab === 'events'
                                ? 'border-primary-500 text-primary-600'
                                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                            }
                        `}
                    >
                        Lịch sử kiểm định
                    </button>
                    <button
                        onClick={() => setActiveTab('documents')}
                        className={`
                            whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors
                            ${activeTab === 'documents'
                                ? 'border-primary-500 text-primary-600'
                                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                            }
                        `}
                    >
                        Tài liệu đính kèm
                    </button>
                </nav>
            </div>

            {/* Tab Contents */}
            <div className="mt-6">
                {activeTab === 'events' && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center text-slate-500">
                        Khu vực: Lịch sử kiểm định (đang phát triển)
                    </div>
                )}
                {activeTab === 'documents' && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                        <EquipmentDocuments asset={asset} />
                    </div>
                )}
            </div>

        </div>
    );
};
