import { useState } from 'react';
import toast from 'react-hot-toast';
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

export const ImportData = () => {
    const [currentStep, setCurrentStep] = useState(1);
    const [headers, setHeaders] = useState<string[]>([]);
    const [rawRows, setRawRows] = useState<ParsedRow[]>([]);

    const [mapping, setMapping] = useState<ColumnMapping[]>([]);
    const [validatedData, setValidatedData] = useState<ValidatedRow[]>([]);
    const [importMode, setImportMode] = useState<'insert_only' | 'upsert'>('upsert');

    const [isImporting, setIsImporting] = useState(false);
    const [importProgress, setImportProgress] = useState(0);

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
        const data = validateAndTransformData(rawRows, mapping);
        setValidatedData(data);
        setCurrentStep(3);
    };

    const downloadErrorsCSV = () => {
        const errorRows = validatedData.filter(r => r._hasError);
        if (!errorRows.length) return;

        const csvData = errorRows.map(r => ({
            RowIndex: r._originalFileRowIndex,
            AssetCode: r.asset_code,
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

                if (importMode === 'upsert') {
                    const res = await assetsService.upsertByAssetCode({
                        asset_code: v.asset_code,
                        equipment_type: v.equipment_type,
                        location: v.department,
                        model: v.model,
                        serial: v.serial,
                        year_made: v.year_made,
                        manufacturer: v.manufacturer,
                        working_pressure: v.working_pressure,
                        capacity_or_rating: v.capacity_or_rating,
                        is_strict_required: true,
                        status: 'in_service',
                        last_inspection_date: v.calibration_date,
                        next_due_date: v.next_due_date
                    });
                    assetId = res.id;
                } else {
                    // mode insert_only: check if exist
                    const existingList = await assetsService.list({ search: v.asset_code });
                    const existing = existingList.find(a => a.asset_code === v.asset_code);

                    if (existing) {
                        skipCount++;
                        continue;
                    } else {
                        const res = await assetsService.create({
                            asset_code: v.asset_code,
                            equipment_type: v.equipment_type,
                            location: v.department,
                            model: v.model,
                            serial: v.serial,
                            year_made: v.year_made,
                            manufacturer: v.manufacturer,
                            working_pressure: v.working_pressure,
                            capacity_or_rating: v.capacity_or_rating,
                            is_strict_required: true,
                            status: 'in_service',
                            last_inspection_date: v.calibration_date,
                            next_due_date: v.next_due_date
                        });
                        assetId = res.id;
                    }
                }

                if (assetId) {
                    // Create event
                    const eventRes = await eventsService.createPlanned(assetId, v.calibration_date!, v.interval_months);

                    await eventsService.markDone(eventRes.id, {
                        performed_date: v.calibration_date!,
                        next_due_date: v.next_due_date!,
                        result: v.remark === 'ok' || v.remark === 'pass' ? 'pass' : (v.remark === 'fail' ? 'fail' : 'unknown'),
                        stamp_no: v.stamp_no || undefined,
                        agency: v.agency || undefined,
                        notes: v.remark || undefined
                    });

                    // Create document if exists
                    if (v.legal_doc_no) {
                        await docsService.create({
                            asset_id: assetId,
                            event_id: eventRes.id,
                            doc_type: 'legal_confirmation',
                            doc_no: v.legal_doc_no
                        });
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
                    <h1 className="text-2xl font-bold text-slate-900">Nhập dữ liệu</h1>
                    <p className="text-sm text-slate-500 mt-1">Tải file danh sách thiết bị kiểm định và import vào hệ thống.</p>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-8">
                <ImportStepper currentStep={currentStep} />

                <div className="mt-8 pt-8 border-t border-slate-100">
                    {currentStep === 1 && (
                        <div className="max-w-2xl mx-auto">
                            <FileDropzone onFileLoaded={handleFileLoaded} />
                            <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                                <p className="text-sm text-slate-500 mb-4">Bạn chưa có file mẫu?</p>
                                <a
                                    href="#"
                                    className="inline-flex items-center text-sm font-medium text-primary-600 hover:text-primary-700 bg-primary-50 px-4 py-2 rounded-lg transition-colors"
                                >
                                    Tải file Excel mẫu chuẩn
                                </a>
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
