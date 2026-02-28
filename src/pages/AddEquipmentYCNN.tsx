import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, FileSpreadsheet, PlusCircle, AlertTriangle, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useSiteContext } from '../contexts/SiteContext';
import { categoriesService } from '../services/categoriesService';
import { assetsService } from '../services/assetsService';
import { eventsService } from '../services/eventsService';
import { docsService } from '../services/docsService';
import { parseDateFlexible } from '../services/importService';
import type { EquipmentCategory } from '../types/database';

export const AddEquipmentYCNN = () => {
    const navigate = useNavigate();
    const { } = useAuth(); // Remove if unused, or keep just for other purposes
    const { allowedSites, selectedSite, userRole } = useSiteContext();

    // Permissions
    const canAdd = userRole && ['admin', 'hse', 'engineering'].includes(userRole);

    // Initial State defaults
    const initialFormState = {
        site_id: allowedSites.length === 1 ? allowedSites[0].id : (selectedSite !== 'ALL' ? selectedSite : ''),
        equipment_category: '',
        equipment_name: '',
        serial_or_model: '',
        description_raw: '',
        interval_text: '1 năm',
        last_inspection_date: '',
        next_due_date: '',
        stamp_no: '',
        inspection_agency: '',
        declared_status: 'ok',
        declaration_doc_no: ''
    };

    const [formData, setFormData] = useState(initialFormState);
    const [categories, setCategories] = useState<EquipmentCategory[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showUploadPrompt, setShowUploadPrompt] = useState<{ show: boolean, assetId: string | null }>({ show: false, assetId: null });

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const data = await categoriesService.list();
                setCategories(data);
            } catch (error) {
                console.error("Lỗi khi tải danh mục thiết bị", error);
                toast.error("Không thể tải danh mục thiết bị.");
            }
        };
        fetchCategories();
    }, []);

    // Derived states
    const selectedCategoryDetails = categories.find(c => c.id === formData.equipment_category);

    // Warnings
    const isWarningDate = formData.last_inspection_date && formData.next_due_date && new Date(formData.last_inspection_date) > new Date(formData.next_due_date);
    const isWarningDoc = formData.declared_status === 'ok' && !formData.declaration_doc_no;
    const isWarningSerial = !formData.serial_or_model;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const autoCalculateDueDate = () => {
        if (!formData.last_inspection_date) {
            toast.error("Vui lòng nhập Ngày kiểm định gần nhất trước khi tự động tính.");
            return;
        }

        const lastDate = new Date(formData.last_inspection_date);
        if (isNaN(lastDate.getTime())) return;

        let monthsToAdd = 0;
        const intervalLower = formData.interval_text.toLowerCase().trim();

        if (intervalLower.includes('năm')) {
            const years = parseInt(intervalLower, 10);
            if (!isNaN(years)) monthsToAdd = years * 12;
        } else if (intervalLower.includes('tháng')) {
            const months = parseInt(intervalLower, 10);
            if (!isNaN(months)) monthsToAdd = months;
        }

        if (monthsToAdd > 0) {
            const nextDate = new Date(lastDate);
            nextDate.setMonth(nextDate.getMonth() + monthsToAdd);
            setFormData(prev => ({ ...prev, next_due_date: nextDate.toISOString().split('T')[0] }));
            toast.success("Đã tự động tính Hạn kiểm định tiếp theo.");
        } else {
            toast.error("Không thể tự tính dựa trên chu kỳ đã nhập. Vui lòng nhập thủ công.");
        }
    };

    const handleSubmit = async (e: React.FormEvent, addNew: boolean = false) => {
        e.preventDefault();

        if (!canAdd) {
            toast.error("Bạn không có quyền thực hiện chức năng này.");
            return;
        }

        const parsedNextDueDate = parseDateFlexible(formData.next_due_date);
        const parsedLastInspectionDate = parseDateFlexible(formData.last_inspection_date);

        if (!formData.site_id || !formData.equipment_category || !formData.equipment_name || !parsedNextDueDate) {
            toast.error("Vui lòng điền đầy đủ các trường bắt buộc (*) hoặc định dạng ngày tháng không hợp lệ.");
            return;
        }

        if (formData.last_inspection_date && !parsedLastInspectionDate) {
            toast.error("Định dạng Ngày kiểm định gần nhất không hợp lệ.");
            return;
        }

        setIsSubmitting(true);
        const toastId = toast.loading("Đang lưu dữ liệu...");

        try {
            // 1. Generate Asset Code
            const catPrefix = selectedCategoryDetails?.code || formData.equipment_category;
            const assetCode = await assetsService.generateAssetCode(formData.site_id, catPrefix);

            // 2. Create Asset
            const assetPayload = {
                asset_code: assetCode,
                site_id: formData.site_id,
                location: formData.site_id,
                equipment_type: selectedCategoryDetails?.label_short || formData.equipment_name || 'YCNN', // NOT NULL required
                equipment_category: selectedCategoryDetails?.id || formData.equipment_category,
                equipment_name: formData.equipment_name,
                serial_or_model: formData.serial_or_model,
                description_raw: formData.description_raw,
                interval_text: formData.interval_text,
                last_inspection_date: parsedLastInspectionDate || null,
                next_due_date: parsedNextDueDate,
                stamp_no: formData.stamp_no,
                inspection_agency: formData.inspection_agency,
                declared_status: formData.declared_status === 'ok' ? 'Đã khai báo' : (formData.declared_status === 'chua' ? 'Chưa khai báo' : 'Không rõ'),
                declaration_doc_no: formData.declaration_doc_no,
                is_strict_required: true,
                status: 'in_service' as 'in_service'
            };

            const createdAsset = await assetsService.upsertByAssetCode(assetPayload);

            // 3. Create Event if last_inspection_date exists
            let createdEventId: string | null = null;
            if (formData.last_inspection_date) {
                // Try to guess interval in months for the DB field
                let intervalMonths = 12;
                const intervalLower = formData.interval_text.toLowerCase().trim();
                if (intervalLower.includes('năm')) {
                    const val = parseInt(intervalLower, 10);
                    if (!isNaN(val)) intervalMonths = val * 12;
                } else if (intervalLower.includes('tháng')) {
                    const val = parseInt(intervalLower, 10);
                    if (!isNaN(val)) intervalMonths = val;
                }

                if (parsedLastInspectionDate) {
                    const eventRes = await eventsService.createPlanned(createdAsset.id, parsedLastInspectionDate, intervalMonths);
                    createdEventId = eventRes.id;

                    await eventsService.markDone(eventRes.id, {
                        performed_date: parsedLastInspectionDate,
                        next_due_date: parsedNextDueDate,
                        result: formData.declared_status === 'ok' ? 'pass' : 'unknown',
                        stamp_no: formData.stamp_no || undefined,
                        agency: formData.inspection_agency || undefined,
                        notes: formData.declared_status === 'ok' ? 'Đã khai báo' : undefined
                    });
                }
            }

            // 4. Create Document if declaration_doc_no exists
            if (formData.declaration_doc_no && createdEventId) {
                await docsService.create({
                    asset_id: createdAsset.id,
                    event_id: createdEventId,
                    doc_type: 'legal_confirmation',
                    doc_no: formData.declaration_doc_no
                });
            }

            toast.success("Đã thêm thiết bị YCNN thành công!", { id: toastId });

            if (addNew) {
                setFormData({
                    ...initialFormState,
                    site_id: formData.site_id // Giữ lại site
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                setShowUploadPrompt({ show: true, assetId: createdAsset.id });
            }

        } catch (error: any) {
            console.error("Submit error:", error);
            toast.error(error.message || "Đã xảy ra lỗi khi lưu thiết bị.", { id: toastId });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!canAdd) {
        return (
            <div className="flex flex-col items-center justify-center py-20">
                <AlertTriangle className="w-12 h-12 text-red-500 mb-4" />
                <h2 className="text-xl font-bold text-slate-800">Không có quyền truy cập</h2>
                <p className="text-slate-500 mt-2">Tính năng này chỉ dành cho Admin hoặc kỹ sư HSE.</p>
                <button onClick={() => navigate('/thiet-bi')} className="mt-6 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200">
                    Quay lại
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-5xl mx-auto pb-20">
            <div className="flex items-center gap-4">
                <button
                    onClick={() => navigate('/thiet-bi')}
                    className="p-2 -ml-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                    title="Quay lại"
                >
                    <ArrowLeft className="w-6 h-6" />
                </button>
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Thêm thiết bị YCNN</h1>
                    <p className="text-sm text-slate-500 mt-1">Nhập trực tiếp thông tin thiết bị theo biên bản kiểm định mới nhất.</p>
                </div>
            </div>

            <form className="space-y-8">
                {/* Form Fields */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-6 border-b border-slate-100 bg-slate-50/50">
                        <h2 className="text-base font-semibold text-slate-800">Thông tin cơ bản</h2>
                    </div>
                    <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Vị trí sử dụng (Site) <span className="text-red-500">*</span>
                            </label>
                            <select
                                name="site_id"
                                value={formData.site_id}
                                onChange={handleChange}
                                required
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 bg-white"
                            >
                                <option value="" disabled>--- Chọn vị trí ---</option>
                                {allowedSites.filter(s => s.id !== 'ALL').map(s => (
                                    <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Loại thiết bị <span className="text-red-500">*</span>
                            </label>
                            <select
                                name="equipment_category"
                                value={formData.equipment_category}
                                onChange={handleChange}
                                required
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 bg-white"
                            >
                                <option value="" disabled>--- Chọn loại thiết bị ---</option>
                                {categories.map(cat => (
                                    <option key={cat.id} value={cat.id}>
                                        {cat.code ? `${cat.code}. ${cat.label_short}` : cat.label_short || cat.id}
                                    </option>
                                ))}
                            </select>
                            {selectedCategoryDetails && (
                                <p className="mt-1.5 text-xs text-slate-500 italic bg-blue-50/50 p-2 rounded border border-blue-100/50">
                                    <span className="font-semibold not-italic text-blue-700">Tên đầy đủ: </span>
                                    {selectedCategoryDetails.label_full}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Tên thiết bị <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                name="equipment_name"
                                value={formData.equipment_name}
                                onChange={handleChange}
                                required
                                placeholder="VD: Máy nén khí Atlas Copco"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Số serial/Mã hiệu
                            </label>
                            <input
                                type="text"
                                name="serial_or_model"
                                value={formData.serial_or_model}
                                onChange={handleChange}
                                placeholder="VD: SN12345/AC-500"
                                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 ${isWarningSerial ? 'border-amber-300 bg-amber-50/30' : 'border-slate-300'}`}
                            />
                            {isWarningSerial && <p className="text-xs text-amber-600 mt-1">Cảnh báo: Mã hiệu thường bắt buộc trên thực tế.</p>}
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Miêu tả
                            </label>
                            <textarea
                                name="description_raw"
                                value={formData.description_raw}
                                onChange={handleChange}
                                rows={3}
                                placeholder={`Dung tích: 500L\nÁp suất làm việc: 8 bar`}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-6 border-b border-slate-100 bg-slate-50/50">
                        <h2 className="text-base font-semibold text-slate-800">Thông tin kiểm định</h2>
                    </div>
                    <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Thời hạn kiểm định
                            </label>
                            <input
                                type="text"
                                name="interval_text"
                                value={formData.interval_text}
                                onChange={handleChange}
                                list="intervals"
                                placeholder="VD: 1 năm, 6 tháng..."
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                            <datalist id="intervals">
                                <option value="6 tháng" />
                                <option value="1 năm" />
                                <option value="2 năm" />
                                <option value="3 năm" />
                            </datalist>
                        </div>

                        <div>
                            {/* Empty cell for grid alignment, or can put something else here */}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Ngày kiểm định gần nhất
                            </label>
                            <input
                                type="date"
                                name="last_inspection_date"
                                value={formData.last_inspection_date}
                                onChange={handleChange}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Hạn kiểm định tiếp theo <span className="text-red-500">*</span>
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="date"
                                    name="next_due_date"
                                    value={formData.next_due_date}
                                    onChange={handleChange}
                                    required
                                    className={`flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 ${isWarningDate ? 'border-amber-500 bg-amber-50' : 'border-slate-300'}`}
                                />
                                <button
                                    type="button"
                                    onClick={autoCalculateDueDate}
                                    className="px-3 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-200 transition-colors whitespace-nowrap"
                                >
                                    Tự tính
                                </button>
                            </div>
                            {isWarningDate && <p className="text-xs text-amber-600 mt-1">Hạn tiếp theo đang nhỏ hơn ngày kiểm định gần nhất.</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Tem kiểm định số
                            </label>
                            <input
                                type="text"
                                name="stamp_no"
                                value={formData.stamp_no}
                                onChange={handleChange}
                                placeholder="VD: 123456/KĐ"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Đơn vị kiểm định
                            </label>
                            <input
                                type="text"
                                name="inspection_agency"
                                value={formData.inspection_agency}
                                onChange={handleChange}
                                placeholder="VD: Trung tâm kiểm định II"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                        </div>

                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-6 border-b border-slate-100 bg-slate-50/50">
                        <h2 className="text-base font-semibold text-slate-800">Trạng thái khai báo</h2>
                    </div>
                    <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Đã được khai báo
                            </label>
                            <select
                                name="declared_status"
                                value={formData.declared_status}
                                onChange={handleChange}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 bg-white"
                            >
                                <option value="ok">OK (Đã khai báo)</option>
                                <option value="chua">Chưa</option>
                                <option value="khong_ro">Không rõ</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                Số CV xác nhận khai báo
                            </label>
                            <input
                                type="text"
                                name="declaration_doc_no"
                                value={formData.declaration_doc_no}
                                onChange={handleChange}
                                placeholder="VD: CV/2024/001"
                                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 ${isWarningDoc ? 'border-amber-300 bg-amber-50/30' : 'border-slate-300'}`}
                            />
                            {isWarningDoc && <p className="text-xs text-amber-600 mt-1">Cảnh báo: Báo cáo là OK nhưng thiếu số công văn.</p>}
                        </div>
                    </div>
                </div>

                {/* Preview Excel */}
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                    <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                        Xem trước theo mẫu Excel
                    </h3>
                    <div className="overflow-x-auto pb-2">
                        <table className="min-w-max w-full text-left text-xs text-slate-600 bg-white border border-slate-200">
                            <thead className="bg-slate-100 border-b border-slate-200">
                                <tr>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Vị trí sử dụng</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Loại thiết bị</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Tên thiết bị</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Số serial/Mã hiệu</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Miêu tả</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Thời hạn KĐ</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Ngày KĐ gần nhất</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Hạn KĐ tiếp theo</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Tem KĐ số</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Đơn vị KĐ</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Đã khai báo</th>
                                    <th className="px-3 py-2 font-medium whitespace-nowrap">Số CV xác nhận</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="divide-x divide-slate-100">
                                    <td className="px-3 py-2 font-mono text-[11px] text-slate-800">{formData.site_id || '-'}</td>
                                    <td className="px-3 py-2 max-w-[150px] truncate" title={selectedCategoryDetails?.label_full}>
                                        {selectedCategoryDetails?.label_short || formData.equipment_category || '-'}
                                    </td>
                                    <td className="px-3 py-2">{formData.equipment_name || '-'}</td>
                                    <td className="px-3 py-2">{formData.serial_or_model || '-'}</td>
                                    <td className="px-3 py-2 max-w-[100px] truncate">{formData.description_raw || '-'}</td>
                                    <td className="px-3 py-2">{formData.interval_text || '-'}</td>
                                    <td className="px-3 py-2">{formData.last_inspection_date || '-'}</td>
                                    <td className="px-3 py-2 font-medium text-slate-900">{formData.next_due_date || '-'}</td>
                                    <td className="px-3 py-2">{formData.stamp_no || '-'}</td>
                                    <td className="px-3 py-2">{formData.inspection_agency || '-'}</td>
                                    <td className="px-3 py-2">{formData.declared_status === 'ok' ? 'OK' : formData.declared_status === 'chua' ? 'Chưa' : 'Không rõ'}</td>
                                    <td className="px-3 py-2">{formData.declaration_doc_no || '-'}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col-reverse sm:flex-row justify-end items-center gap-3 pt-6 border-t border-slate-200">
                    <button
                        type="button"
                        onClick={() => navigate('/thiet-bi')}
                        disabled={isSubmitting}
                        className="w-full sm:w-auto px-6 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
                    >
                        Hủy
                    </button>
                    <button
                        type="button"
                        onClick={(e) => handleSubmit(e, true)}
                        disabled={isSubmitting}
                        className="w-full sm:w-auto flex items-center justify-center px-6 py-2.5 text-sm font-medium text-primary-700 bg-primary-50 border border-primary-100 rounded-xl hover:bg-primary-100 transition-colors disabled:opacity-50"
                    >
                        <PlusCircle className="w-4 h-4 mr-2" />
                        Lưu & Thêm tiếp
                    </button>
                    <button
                        type="button"
                        onClick={(e) => handleSubmit(e, false)}
                        disabled={isSubmitting}
                        className="w-full sm:w-auto flex items-center justify-center px-6 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-xl hover:bg-primary-700 shadow-sm transition-colors disabled:opacity-50 disabled:bg-slate-400 border border-transparent"
                    >
                        <Save className="w-4 h-4 mr-2" />
                        {isSubmitting ? 'Đang lưu...' : 'Lưu thiết bị'}
                    </button>
                </div>
            </form>

            {/* Upload Prompt Modal */}
            {showUploadPrompt.show && showUploadPrompt.assetId && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl text-center">
                        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Check className="w-8 h-8" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mb-2">Đã lưu thiết bị thành công!</h3>
                        <p className="text-slate-500 mb-6">Bạn có muốn tải hồ sơ/tài liệu cho thiết bị này ngay bây giờ không?</p>
                        <div className="flex gap-3 justify-center">
                            <button
                                onClick={() => navigate(`/thiet-bi/${showUploadPrompt.assetId}`)}
                                className="px-4 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium transition"
                            >
                                Bỏ qua
                            </button>
                            <button
                                onClick={() => navigate(`/thiet-bi/${showUploadPrompt.assetId}?upload=true`)}
                                className="px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition"
                            >
                                Tải lên
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
