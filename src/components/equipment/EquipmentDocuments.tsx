import React, { useState, useRef, useEffect } from 'react';
import {
    FileText, Image as ImageIcon, Download, Trash2, Eye,
    UploadCloud, X, File, Loader2, AlertCircle
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import type { Asset, AssetDocument } from '../../types/database';
import { useSiteContext } from '../../contexts/SiteContext';
import { uploadAssetDocument, listDocumentsByAsset, deleteAssetDocument, getSignedUrl } from '../../services/docFilesService';
import { formatDate } from '../../utils/format';

interface EquipmentDocumentsProps {
    asset: Asset;
}

const DOC_TYPES = [
    { value: 'certificate', label: 'Giấy chứng nhận' },
    { value: 'report', label: 'Báo cáo / Biên bản' },
    { value: 'checklist', label: 'Checklist kiểm tra' },
    { value: 'invoice', label: 'Hoá đơn / Chứng từ' },
    { value: 'legal_confirmation', label: 'Công văn xác nhận' },
    { value: 'declaration_letter', label: 'Hồ sơ khai báo' },
    { value: 'other', label: 'Khác' }
];

const formatFileSize = (bytes?: number | null) => {
    if (!bytes) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getFileIcon = (mimeType?: string | null) => {
    if (!mimeType) return <File className="w-8 h-8 text-slate-400" />;
    if (mimeType.includes('pdf')) return <FileText className="w-8 h-8 text-red-500" />;
    if (mimeType.includes('image')) return <ImageIcon className="w-8 h-8 text-blue-500" />;
    if (mimeType.includes('word')) return <FileText className="w-8 h-8 text-blue-700" />;
    if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return <FileText className="w-8 h-8 text-green-600" />;
    return <File className="w-8 h-8 text-slate-400" />;
};

export const EquipmentDocuments: React.FC<EquipmentDocumentsProps> = ({ asset }) => {
    const { userRole } = useSiteContext();
    const [documents, setDocuments] = useState<AssetDocument[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Upload modal state
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    // Form state
    const [docType, setDocType] = useState('other');
    const [docNo, setDocNo] = useState('');
    const [issueDate, setIssueDate] = useState('');
    const [expiryDate, setExpiryDate] = useState('');

    const fileInputRef = useRef<HTMLInputElement>(null);

    const canUpload = userRole === 'admin' || userRole === 'hse' || userRole === 'engineering';
    const canDelete = userRole === 'admin' || userRole === 'hse';

    const fetchDocuments = async () => {
        try {
            setIsLoading(true);
            const docs = await listDocumentsByAsset(asset.id);
            setDocuments(docs);
        } catch (error: any) {
            toast.error('Lỗi khi lấy danh sách tài liệu');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
    }, [asset.id]);

    const [searchParams, setSearchParams] = useSearchParams();

    useEffect(() => {
        if (searchParams.get('upload') === 'true' && canUpload) {
            setIsUploadModalOpen(true);
            searchParams.delete('upload');
            setSearchParams(searchParams, { replace: true });
        }
    }, [searchParams, canUpload, setSearchParams]);

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            const filesArray = Array.from(e.dataTransfer.files);
            setSelectedFiles(prev => [...prev, ...filesArray]);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const filesArray = Array.from(e.target.files);
            setSelectedFiles(prev => [...prev, ...filesArray]);
        }
    };

    const removeSelectedFile = (index: number) => {
        setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    };

    const resetUploadForm = () => {
        setSelectedFiles([]);
        setDocType('other');
        setDocNo('');
        setIssueDate('');
        setExpiryDate('');
        setUploadProgress(0);
        setIsUploadModalOpen(false);
    };

    const handleUpload = async () => {
        if (selectedFiles.length === 0) {
            toast.error('Vui lòng chọn ít nhất 1 file');
            return;
        }

        setIsUploading(true);
        let successCount = 0;

        try {
            for (let i = 0; i < selectedFiles.length; i++) {
                const file = selectedFiles[i];
                try {
                    // Progress is simulated per file overall chunk
                    setUploadProgress(Math.round(((i) / selectedFiles.length) * 100));

                    await uploadAssetDocument({
                        asset,
                        file,
                        doc_type: docType,
                        doc_no: docNo || undefined,
                        issue_date: issueDate || undefined,
                        expiry_date: expiryDate || undefined
                    });
                    successCount++;
                } catch (err: any) {
                    toast.error(`Lỗi tải lên ${file.name}: ${err.message}`);
                }
            }

            setUploadProgress(100);

            if (successCount > 0) {
                toast.success(`Đã tải lên thành công ${successCount} tài liệu`);
                fetchDocuments();
                resetUploadForm();
            }
        } finally {
            setIsUploading(false);
        }
    };

    const handleView = async (doc: AssetDocument) => {
        try {
            const url = await getSignedUrl(doc.file_path);
            window.open(url, '_blank');
        } catch (err: any) {
            toast.error('Không thể mở tài liệu: ' + err.message);
        }
    };

    const handleDownload = async (doc: AssetDocument) => {
        try {
            const url = await getSignedUrl(doc.file_path);
            const a = document.createElement('a');
            a.href = url;
            a.download = doc.file_name || 'document';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (err: any) {
            toast.error('Không thể tải xuống tài liệu: ' + err.message);
        }
    };

    const handleDelete = async (doc: AssetDocument) => {
        if (!window.confirm(`Bạn có chắc muốn xoá tài liệu "${doc.file_name}"?`)) return;

        try {
            await deleteAssetDocument(doc);
            toast.success('Đã xoá tài liệu');
            setDocuments(prev => prev.filter(d => d.id !== doc.id));
        } catch (err: any) {
            toast.error('Không thể xoá tài liệu: ' + err.message);
        }
    };

    const getDocTypeLabel = (val: string | null) => {
        const found = DOC_TYPES.find(d => d.value === val);
        return found ? found.label : (val || 'Khác');
    };

    const isViewable = (mimeType?: string | null) => {
        if (!mimeType) return false;
        return mimeType.includes('pdf') || mimeType.includes('image');
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-slate-800">Tài liệu đính kèm</h3>
                {canUpload && (
                    <button
                        onClick={() => setIsUploadModalOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
                    >
                        <UploadCloud className="w-4 h-4" />
                        <span>Tải tài liệu lên</span>
                    </button>
                )}
            </div>

            {/* Document List */}
            {isLoading ? (
                <div className="flex flex-col flex-1 items-center justify-center p-8 text-slate-500">
                    <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                    <p>Đang tải danh sách tài liệu...</p>
                </div>
            ) : documents.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                        <FileText className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="text-slate-600 font-medium mb-1">Chưa có tài liệu nào</p>
                    <p className="text-sm text-slate-500">
                        {canUpload ? "Bấm 'Tải tài liệu lên' để thêm hồ sơ cho thiết bị này." : "Thiết bị này chưa có hồ sơ đính kèm."}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {documents.map((doc) => (
                        <div key={doc.id} className="bg-white border border-slate-200 rounded-xl p-4 flex gap-4 hover:shadow-md transition-shadow group">
                            <div className="flex-shrink-0 flex items-center justify-center bg-slate-50 rounded-lg p-2 h-16 w-16">
                                {getFileIcon(doc.mime_type)}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate" title={doc.file_name || 'Tài liệu'}>
                                    {doc.file_name || 'Tài liệu không tên'}
                                </p>
                                <div className="text-xs text-slate-500 mt-1 flex flex-col gap-0.5">
                                    <span className="truncate">{getDocTypeLabel(doc.doc_type)}</span>
                                    <span>{formatFileSize(doc.file_size)} • {new Date(doc.created_at).toLocaleDateString('vi-VN')}</span>
                                    {doc.issue_date && <span>Ngày BH: {formatDate(doc.issue_date)}</span>}
                                </div>

                                <div className="mt-3 flex gap-2">
                                    {isViewable(doc.mime_type) && (
                                        <button
                                            onClick={() => handleView(doc)}
                                            className="p-1.5 text-slate-500 hover:text-primary-600 hover:bg-primary-50 rounded transition flex items-center gap-1"
                                            title="Xem"
                                        >
                                            <Eye className="w-4 h-4" />
                                        </button>
                                    )}
                                    <button
                                        onClick={() => handleDownload(doc)}
                                        className="p-1.5 text-slate-500 hover:text-green-600 hover:bg-green-50 rounded transition flex items-center gap-1"
                                        title="Tải xuống"
                                    >
                                        <Download className="w-4 h-4" />
                                    </button>
                                    {canDelete && (
                                        <button
                                            onClick={() => handleDelete(doc)}
                                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition flex items-center gap-1 ml-auto"
                                            title="Xoá"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Upload Modal */}
            {isUploadModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
                        <div className="sticky top-0 bg-white border-b border-slate-100 flex justify-between items-center p-4 z-10">
                            <h3 className="text-lg font-semibold text-slate-900">Tải lên hồ sơ/tài liệu</h3>
                            <button onClick={() => !isUploading && resetUploadForm()} className="p-2 text-slate-400 hover:bg-slate-100 rounded-full" disabled={isUploading}>
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Drag & Drop Zone */}
                            <div
                                className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors
                  ${isDragging ? 'border-primary-500 bg-primary-50' : 'border-slate-300 hover:bg-slate-50'}
                  ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                            >
                                <input
                                    type="file"
                                    multiple
                                    className="hidden"
                                    ref={fileInputRef}
                                    onChange={handleFileSelect}
                                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"
                                />
                                <div className="flex justify-center mb-4">
                                    <div className="w-16 h-16 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center">
                                        <UploadCloud className="w-8 h-8" />
                                    </div>
                                </div>
                                <h4 className="text-lg font-medium text-slate-900 mb-1">Kéo thả file vào đây</h4>
                                <p className="text-slate-500 text-sm mb-4">hoặc nhấn để duyệt file từ máy tính của bạn</p>
                                <p className="text-xs text-slate-400 mb-4">Hỗ trợ: PDF, JPG, PNG, DOCX, XLSX (Tối đa 20MB)</p>

                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="px-6 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 transition"
                                >
                                    Chọn File
                                </button>
                            </div>

                            {/* Selected Files List */}
                            {selectedFiles.length > 0 && (
                                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                                    <h5 className="text-sm font-semibold text-slate-800 mb-3">File đã chọn ({selectedFiles.length})</h5>
                                    <div className="space-y-2 max-h-40 overflow-y-auto">
                                        {selectedFiles.map((file, i) => (
                                            <div key={i} className="flex items-center justify-between bg-white p-2 rounded border border-slate-100 text-sm">
                                                <div className="flex items-center gap-2 truncate">
                                                    <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                                                    <span className="truncate">{file.name}</span>
                                                    <span className="text-xs text-slate-400">({formatFileSize(file.size)})</span>
                                                </div>
                                                {!isUploading && (
                                                    <button onClick={() => removeSelectedFile(i)} className="p-1 text-slate-400 hover:text-red-500">
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Metadata Form */}
                            <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}>
                                <div className="md:col-span-2">
                                    <div className="flex items-center gap-2 text-primary-700 bg-primary-50 p-3 rounded-lg text-sm mb-2">
                                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                        <span>Thông tin dưới đây là không bắt buộc, nếu nhập sẽ được áp dụng cho tất cả các file tải lên cùng đợt này.</span>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-sm font-medium text-slate-700">Loại tài liệu</label>
                                    <select
                                        value={docType}
                                        onChange={(e) => setDocType(e.target.value)}
                                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                                    >
                                        {DOC_TYPES.map(type => (
                                            <option key={type.value} value={type.value}>{type.label}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-sm font-medium text-slate-700">Số văn bản (Nếu có)</label>
                                    <input
                                        type="text"
                                        value={docNo}
                                        onChange={(e) => setDocNo(e.target.value)}
                                        placeholder="VD: 123/QĐ"
                                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-sm font-medium text-slate-700">Ngày ban hành / kiểm định</label>
                                    <input
                                        type="date"
                                        value={issueDate}
                                        onChange={(e) => setIssueDate(e.target.value)}
                                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-sm font-medium text-slate-700">Ngày hết hạn (Nếu có)</label>
                                    <input
                                        type="date"
                                        value={expiryDate}
                                        onChange={(e) => setExpiryDate(e.target.value)}
                                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between rounded-b-2xl">
                            <div className="flex-1 mr-4">
                                {isUploading && (
                                    <div className="flex items-center gap-3">
                                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                                            <div className="h-full bg-primary-600 transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                                        </div>
                                        <span className="text-xs font-semibold text-primary-700">{uploadProgress}%</span>
                                    </div>
                                )}
                            </div>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={resetUploadForm}
                                    disabled={isUploading}
                                    className="px-4 py-2 text-slate-600 hover:bg-slate-200 bg-slate-100 border border-transparent rounded-lg font-medium transition disabled:opacity-50"
                                >
                                    Huỷ
                                </button>
                                <button
                                    type="button"
                                    onClick={handleUpload}
                                    disabled={isUploading || selectedFiles.length === 0}
                                    className="px-6 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition disabled:opacity-50 flex items-center gap-2"
                                >
                                    {isUploading && <Loader2 className="w-4 h-4 animate-spin" />}
                                    {isUploading ? 'Đang tải lên...' : 'Tải lên ngay'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
