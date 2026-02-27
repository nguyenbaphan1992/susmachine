import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, FileSpreadsheet } from 'lucide-react';
import { ImportStepper } from '../components/import/ImportStepper';
import { FileDropzone } from '../components/import/FileDropzone';
import { ColumnMappingUI } from '../components/import/ColumnMapping';
import { DataQualityTable } from '../components/import/DataQualityTable';
import { ImportSummary } from '../components/import/ImportSummary';
import {
    type ParsedRow,
    type ColumnMapping,
    type ValidatedRow,
    guessColumnMapping,
    validateAndTransformData
} from '../services/importService';
import { assetsService } from '../services/assetsService';
import { eventsService } from '../services/eventsService';
import { docsService } from '../services/docsService';
import Papa from 'papaparse';
import { useAuth } from '../contexts/AuthContext';
import { useSiteContext } from '../contexts/SiteContext';
import { categoriesService } from '../services/categoriesService';
import { type EquipmentCategory } from '../types/database';

export const ImportData = () => {
    const { user } = useAuth();
    const { selectedSite, allowedSites } = useSiteContext();
    const navigate = useNavigate();
    const location = useLocation();

    // Check if mode=ycnn in query params
    const queryParams = new URLSearchParams(location.search);
    const isYcnnMode = queryParams.get('mode') === 'ycnn';

    // Target site logic: If ALL is selected, default to the user's base role/site or 'RG1'
    const defaultTargetSite = selectedSite === 'ALL' ? (user?.user_metadata?.site_id || 'RG1') : selectedSite;

    // Add effect to auto-update targetSiteId when topbar selection changes, 
    // unless user manually changed it recently... Actually just simple state mapping:
    const [targetSiteId, setTargetSiteId] = useState<string>(defaultTargetSite);
    const [autoDetectSite, setAutoDetectSite] = useState(false);

    const [currentStep, setCurrentStep] = useState(1);
    const [headers, setHeaders] = useState<string[]>([]);
    const [rawRows, setRawRows] = useState<ParsedRow[]>([]);

    const [mapping, setMapping] = useState<ColumnMapping[]>([]);
    const [validatedData, setValidatedData] = useState<ValidatedRow[]>([]);
    const [importMode, setImportMode] = useState<'insert_only' | 'upsert'>('upsert');

    const [isImporting, setIsImporting] = useState(false);
    const [importProgress, setImportProgress] = useState(0);

    const [categories, setCategories] = useState<EquipmentCategory[]>([]);

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const data = await categoriesService.list();
                setCategories(data);
            } catch (error) {
                console.error("Failed to fetch categories", error);
                toast.error("Lỗi khi tải danh mục thiết bị");
            }
        };
        fetchCategories();
    }, []);

    // Bước 1: Load file
    const handleFileLoaded = (loadedHeaders: string[], loadedRows: ParsedRow[]) => {
        setHeaders(loadedHeaders);
        setRawRows(loadedRows);
        setMapping(guessColumnMapping(loadedHeaders));
        setCurrentStep(2);
    };

    // Bước 2: Mapping
    const handleMappingChange = (field: string, newHeader: string | null) => {
        setMapping(prev => prev.map(m => m.field === field ? { ...m, header: newHeader } : m));
    };

    const handleAutoDetect = () => {
        setMapping(guessColumnMapping(headers));
        toast.success('Đã tự động nhận diện ánh xạ cột.');
    };

    const canProceedToStep3 = () => {
        return mapping.every(m => !m.required || m.header);
    };

    // Bước 3: Data Quality
    const goToStep3 = () => {
        const data = validateAndTransformData(rawRows, mapping, {
            categories
        });
        setValidatedData(data);
        setCurrentStep(3);
    };

    const downloadErrorsCSV = () => {
        const errorRows = validatedData.filter(r => r._hasError);
        if (!errorRows.length) return;

        const csvData = errorRows.map(r => ({
            RowIndex: r._originalFileRowIndex,
            AssetCode: r.asset_code,
            SiteID: r.site_id || '-',
            EquipmentType: r.equipment_type,
            Department: r.department,
            Issues: r._issues.map(iss => `[${iss.severity.toUpperCase()}] ${iss.message}`).join(' | ')
        }));

        const csv = Papa.unparse(csvData);
        const blob = new Blob(["\ufeff", csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `import_errors_${new Date().getTime()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const canProceedToStep4 = () => {
        return validatedData.some(d => !d._hasError);
    };

    const handleDownloadTemplate = () => {
        const templateHeaders = [
            'Vị trí sử dụng',
            'Loại thiết bị',
            'Tên thiết bị',
            'Số serial/Mã hiệu',
            'Miêu tả',
            'Thời hạn kiểm định',
            'Ngày kiểm định gần nhất',
            'Hạn kiểm định tiếp theo',
            'Tem kiểm định số',
            'Đơn vị kiểm định',
            'Đã được khai báo',
            'Số CV xác nhận khai báo'
        ];

        const templateData = [
            [
                'RG1', // Vị trí sử dụng
                'Máy nén khí', // Loại thiết bị
                'Máy nén khí Atlas Copco', // Tên thiết bị
                'SN12345/AC-500', // Serial/Mã hiệu
                'Máy nén khí trục vít công suất 500HP', // Miêu tả
                '1 năm', // Thời hạn kiểm định
                '2024-01-15', // Ngày kiểm định gần nhất
                '2025-01-15', // Hạn kiểm định tiếp theo
                '12345/KĐ', // Tem kiểm định số
                'Trung tâm Kiểm định II', // Đơn vị kiểm định
                'Đã khai báo', // Đã được khai báo
                'CV/2024/001' // Số CV xác nhận
            ]
        ];

        const csv = Papa.unparse({
            fields: templateHeaders,
            data: templateData
        });

        const blob = new Blob(["\ufeff", csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Template_nhap_thiet_bi_YCNN.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // Bước 4: Import
    const handleImport = async () => {
        const validRows = validatedData.filter(d => !d._hasError);
        if (!validRows.length) {
            toast.error('Không có dữ liệu hợp lệ để nhập.');
            return;
        }

        setIsImporting(true);
        setImportProgress(0);
        let successCount = 0;
        let failCount = 0;
        let skipCount = 0;

        const toastId = toast.loading('Đang xử lý dữ liệu...');

        for (let i = 0; i < validRows.length; i++) {
            const v = validRows[i];
            setImportProgress(Math.round(((i + 1) / validRows.length) * 100));

            try {
                let assetId: string | null = null;
                const payload = {
                    asset_code: v.asset_code,
                    site_id: v.site_id,
                    equipment_category: v.equipment_category,
                    equipment_name: v.equipment_name,
                    serial_or_model: v.serial_or_model,
                    description_raw: v.description_raw,
                    interval_text: v.interval_text,
                    last_inspection_date: v.last_inspection_date,
                    next_due_date: v.next_due_date,
                    stamp_no: v.stamp_no,
                    inspection_agency: v.inspection_agency,
                    declared_status: v.declared_status,
                    declaration_doc_no: v.declaration_doc_no,

                    // Fallbacks to satisfy TS and db not null fields if missing in schema changes yet
                    equipment_type: v.equipment_type,
                    location: v.site_id,
                    model: v.model,
                    serial: v.serial,
                    year_made: v.year_made,
                    manufacturer: v.manufacturer,
                    working_pressure: v.working_pressure,
                    capacity_or_rating: v.capacity_or_rating,
                    is_strict_required: true,
                    status: 'in_service' as 'in_service'
                };

                if (importMode === 'upsert') {
                    const res = await assetsService.upsertByAssetCode(payload);
                    assetId = res.id;
                } else {
                    // mode insert_only: check if exist (within the selected site)
                    const existingList = await assetsService.list({ search: v.asset_code, siteId: v.site_id });
                    const existing = existingList.find(a => a.asset_code === v.asset_code);

                    if (existing) {
                        skipCount++;
                        continue;
                    } else {
                        const res = await assetsService.create(payload);
                        assetId = res.id;
                    }
                }

                if (assetId) {
                    // Create event
                    if (v.last_inspection_date && v.next_due_date) {
                        const eventRes = await eventsService.createPlanned(assetId, v.last_inspection_date, v.interval_months);

                        await eventsService.markDone(eventRes.id, {
                            performed_date: v.last_inspection_date,
                            next_due_date: v.next_due_date,
                            result: 'pass',
                            stamp_no: v.stamp_no || undefined,
                            agency: v.inspection_agency || undefined,
                            notes: v.declared_status || undefined
                        });

                        // Create document if exists
                        if (v.declaration_doc_no) {
                            await docsService.create({
                                asset_id: assetId,
                                event_id: eventRes.id,
                                doc_type: 'legal_confirmation',
                                doc_no: v.declaration_doc_no
                            });
                        }
                    }
                    successCount++;
                }
            } catch (error) {
                console.error(`Row ${v._originalFileRowIndex} import failed:`, error);
                failCount++;
            }
        }

        setIsImporting(false);

        if (failCount === 0 && skipCount === 0) {
            toast.success(`Đã nhập dữ liệu thành công ${successCount} dòng!`, { id: toastId });
            setCurrentStep(1);
        } else {
            toast.error(`Hoàn tất. Thành công: ${successCount}, Bỏ qua: ${skipCount}, Lỗi: ${failCount}`, { id: toastId, duration: 8000 });
            setCurrentStep(1);
        }
    };

    return (
        <div className="space-y-6 pb-20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Nhập dữ liệu
                        {selectedSite !== 'ALL' && <span className="text-primary-600 ml-2">({targetSiteId})</span>}
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Tải file danh sách thiết bị kiểm định và import vào hệ thống.
                        {selectedSite === 'ALL' && <span className="text-orange-600 block mt-1">Lưu ý: Bạn đang ở chế độ xem Tất cả nhà máy. Vui lòng chọn nhà máy nhập dữ liệu ở bước cấu hình.</span>}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                <button
                    onClick={() => navigate('/thiet-bi/them-ycnn')}
                    className="flex items-start text-left p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-primary-500 hover:ring-1 hover:ring-primary-500 transition-all group"
                >
                    <div className="p-3 bg-primary-50 text-primary-600 rounded-xl group-hover:bg-primary-600 group-hover:text-white transition-colors mr-4">
                        <Plus className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="text-base font-semibold text-slate-900 group-hover:text-primary-700 transition-colors">Thêm thiết bị YCNN</h3>
                        <p className="text-sm text-slate-500 mt-1">Nhập trực tiếp theo mẫu YCNN và lưu vào hệ thống</p>
                    </div>
                </button>

                <button
                    onClick={() => {
                        navigate('/nhap-du-lieu?mode=ycnn');
                        setCurrentStep(1);
                    }}
                    className={`flex items-start text-left p-6 bg-white rounded-2xl border transition-all group ${isYcnnMode ? 'border-primary-500 ring-1 ring-primary-500 bg-primary-50/10' : 'border-slate-200 shadow-sm hover:border-primary-500 hover:ring-1 hover:ring-primary-500'}`}
                >
                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors mr-4">
                        <FileSpreadsheet className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="text-base font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors">Thêm thiết bị YCNN Excel</h3>
                        <p className="text-sm text-slate-500 mt-1">Tải file Excel theo mẫu và nhập hàng loạt</p>
                    </div>
                </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-8">
                <ImportStepper currentStep={currentStep} />

                <div className="mt-8 pt-8 border-t border-slate-100">
                    {currentStep === 1 && (
                        <div className="max-w-2xl mx-auto space-y-6">
                            {/* Cấu hình Nhập dữ liệu Multi-site */}
                            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                                <h3 className="text-sm font-semibold text-slate-800 mb-4 px-1">TÙY CHỌN NHÀ MÁY</h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1.5 px-1">Chọn nhà máy nhập dữ liệu</label>
                                        <select
                                            value={targetSiteId}
                                            onChange={(e) => setTargetSiteId(e.target.value)}
                                            className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 shadow-sm"
                                        >
                                            {allowedSites.filter(s => s.id !== 'ALL').map(s => (
                                                <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="flex items-center pt-2 px-1">
                                        <input
                                            type="checkbox"
                                            id="autoDetectSite"
                                            checked={autoDetectSite}
                                            onChange={(e) => setAutoDetectSite(e.target.checked)}
                                            className="w-4 h-4 text-primary-600 rounded border-slate-300 focus:ring-primary-500"
                                        />
                                        <label htmlFor="autoDetectSite" className="ml-2.5 text-sm text-slate-700 font-medium">
                                            Tự nhận diện nhà máy từ cột Vị trí (Department)
                                        </label>
                                    </div>
                                    <p className="text-xs text-slate-500 ml-7 px-1.5 -mt-1.5">Hệ thống sẽ thử tìm RG1/RG2/CSVL... trong tên phòng ban trước. Nếu không có hoặc không có quyền sẽ báo lỗi.</p>
                                </div>
                            </div>

                            <FileDropzone onFileLoaded={handleFileLoaded} />
                            <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                                <p className="text-sm text-slate-500 mb-4">Bạn chưa có file mẫu?</p>
                                <button
                                    onClick={handleDownloadTemplate}
                                    className="inline-flex items-center text-sm font-medium text-primary-600 hover:text-primary-700 bg-primary-50 px-4 py-2 rounded-lg transition-colors cursor-pointer"
                                >
                                    Tải file Excel/CSV mẫu chuẩn
                                </button>
                            </div>
                        </div>
                    )}

                    {currentStep === 2 && (
                        <div className="space-y-6">
                            <ColumnMappingUI
                                mapping={mapping}
                                headers={headers}
                                onChange={handleMappingChange}
                                onAutoDetect={handleAutoDetect}
                            />
                        </div>
                    )}

                    {currentStep === 3 && (
                        <DataQualityTable
                            data={validatedData}
                            onDownloadErrors={downloadErrorsCSV}
                        />
                    )}

                    {currentStep === 4 && (
                        <ImportSummary
                            data={validatedData}
                            importMode={importMode}
                            onModeChange={setImportMode}
                        />
                    )}
                </div>

                {/* Footer Actions */}
                {currentStep > 1 && (
                    <div className="mt-8 pt-6 border-t border-slate-200 flex justify-between items-center bg-white sticky bottom-0">
                        <button
                            disabled={isImporting}
                            onClick={() => setCurrentStep(prev => prev - 1)}
                            className="px-6 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 focus:ring-4 focus:ring-slate-100 transition-all disabled:opacity-50"
                        >
                            Quay lại
                        </button>

                        {currentStep < 4 ? (
                            <button
                                onClick={() => {
                                    if (currentStep === 2) goToStep3();
                                    else if (currentStep === 3) setCurrentStep(4);
                                }}
                                disabled={currentStep === 2 ? !canProceedToStep3() : !canProceedToStep4()}
                                className="px-6 py-2.5 text-sm font-medium text-white bg-primary-600 border border-transparent rounded-xl hover:bg-primary-700 focus:ring-4 focus:ring-primary-100 transition-all disabled:opacity-50 disabled:bg-slate-300"
                            >
                                Tiếp tục
                            </button>
                        ) : (
                            <button
                                onClick={handleImport}
                                disabled={isImporting || !validatedData.some(d => !d._hasError)}
                                className="flex items-center px-6 py-2.5 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-xl hover:bg-emerald-700 focus:ring-4 focus:ring-emerald-100 transition-all disabled:opacity-50"
                            >
                                {isImporting ? `Đang nhập... ${importProgress}%` : 'Bác đầu nhập'}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
