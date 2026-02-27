import React, { useState, useEffect } from 'react';
import { useSiteContext } from '../../contexts/SiteContext';
import { BookOpen, Search, Filter, Plus, Edit2, Trash2, ExternalLink, X, Loader2, Upload, FileText } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { listReferenceDocs, createReferenceDoc, updateReferenceDoc, deleteReferenceDoc } from '../../services/referenceDocsService';
import { uploadReferenceFile, getReferenceSignedUrl } from '../../services/referenceFilesService';
import type { ReferenceFileMetadata } from '../../services/referenceFilesService';
import type { ReferenceDoc } from '../../types/database';

export const References: React.FC = () => {
    const { userRole, selectedSite, allowedSites } = useSiteContext();
    const isAdmin = userRole === 'admin';

    const [documents, setDocuments] = useState<ReferenceDoc[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingDoc, setEditingDoc] = useState<ReferenceDoc | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Form state
    const [title, setTitle] = useState('');
    const [docType, setDocType] = useState('legal');
    const [summary, setSummary] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [scope, setScope] = useState('ALL');
    const [uploadedFile, setUploadedFile] = useState<ReferenceFileMetadata | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    const fetchDocs = async () => {
        setIsLoading(true);
        try {
            const data = await listReferenceDocs(selectedSite);
            setDocuments(data);
        } catch (error) {
            toast.error('Lỗi tải danh sách tài liệu');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDocs();
    }, [selectedSite]);

    const handleOpenModal = (doc?: ReferenceDoc) => {
        if (doc) {
            setEditingDoc(doc);
            setTitle(doc.title);
            setDocType(doc.doc_type);
            setSummary(doc.summary || '');
            setLinkUrl(doc.link_url || '');
            setScope(doc.site_id || 'ALL');
            if (doc.file_path) {
                setUploadedFile({
                    file_path: doc.file_path,
                    file_name: doc.file_name || 'Tài liệu đính kèm',
                    file_size: doc.file_size || 0,
                    mime_type: doc.mime_type || ''
                });
            } else {
                setUploadedFile(null);
            }
        } else {
            setEditingDoc(null);
            setTitle('');
            setDocType('legal');
            setSummary('');
            setLinkUrl('');
            setScope('ALL');
            setUploadedFile(null);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingDoc(null);
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            setIsUploading(true);
            const metadata = await uploadReferenceFile(file, scope === 'ALL' ? null : scope);
            setUploadedFile(metadata);
            e.target.value = '';
            toast.success('Đã tải tệp lên thành công');
        } catch (error: any) {
            toast.error(error.message || 'Lỗi tải tệp lên');
            e.target.value = '';
        } finally {
            setIsUploading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!linkUrl && !uploadedFile) {
            toast.error('Vui lòng thêm tệp đính kèm hoặc đường dẫn Online');
            return;
        }

        try {
            setIsSubmitting(true);
            const payload: any = {
                title,
                doc_type: docType,
                summary,
                link_url: linkUrl,
                site_id: scope === 'ALL' ? null : scope,
            };

            if (uploadedFile) {
                payload.file_path = uploadedFile.file_path;
                payload.file_name = uploadedFile.file_name;
                payload.file_size = uploadedFile.file_size;
                payload.mime_type = uploadedFile.mime_type;
            } else {
                payload.file_path = null;
                payload.file_name = null;
                payload.file_size = null;
                payload.mime_type = null;
            }

            if (editingDoc) {
                await updateReferenceDoc(editingDoc.id, payload);
                toast.success('Đã cập nhật tài liệu');
            } else {
                await createReferenceDoc(payload);
                toast.success('Đã thêm tài liệu');
            }
            handleCloseModal();
            fetchDocs();
        } catch (error: any) {
            toast.error(error.message || 'Lỗi lưu tài liệu');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (doc: ReferenceDoc) => {
        if (window.confirm('Bạn có chắc chắn muốn xóa tài liệu này?')) {
            try {
                await deleteReferenceDoc(doc.id, doc.file_path);
                toast.success(`Đã xóa tài liệu`);
                fetchDocs();
            } catch (error) {
                toast.error('Lỗi khi xóa tài liệu');
            }
        }
    };

    const handleViewFile = async (filePath: string) => {
        try {
            const url = await getReferenceSignedUrl(filePath);
            window.open(url, '_blank');
        } catch (error: any) {
            toast.error(error.message || 'Không thể tạo link tải tệp, vui lòng thử lại');
        }
    };

    const getDocTypeLabel = (type: string) => {
        switch (type) {
            case 'legal': return 'Văn bản luật';
            case 'guideline': return 'Hướng dẫn';
            default: return 'Khác';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Tài liệu tham khảo</h1>
                    <p className="text-slate-500 mt-1">Các quy chuẩn, nghị định, và luật hiện hành về an toàn lao động.</p>
                </div>
                {isAdmin && (
                    <button onClick={() => handleOpenModal()} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition">
                        <Plus className="w-4 h-4" />
                        <span>Thêm tài liệu</span>
                    </button>
                )}
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                        type="text"
                        className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                        placeholder="Tìm kiếm tài liệu..."
                    />
                </div>
                <button className="flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50">
                    <Filter className="w-4 h-4" />
                    <span>Lọc</span>
                </button>
            </div>

            {isLoading ? (
                <div className="flex justify-center p-12">
                    <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {documents.map((doc) => (
                        <div key={doc.id} className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-md transition-shadow relative group flex flex-col">
                            <div className="flex items-start justify-between">
                                <div className="w-10 h-10 bg-primary-100 text-primary-600 rounded-lg flex items-center justify-center flex-shrink-0">
                                    <BookOpen className="w-5 h-5" />
                                </div>
                                {isAdmin && (
                                    <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2 bg-white rounded-lg p-1 shadow-sm border border-slate-100">
                                        <button onClick={() => handleOpenModal(doc)} className="p-1 text-slate-500 hover:text-blue-600 transition" title="Sửa">
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => handleDelete(doc)} className="p-1 text-slate-500 hover:text-red-600 transition" title="Xóa">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}
                            </div>
                            <div className="mt-4 flex-1">
                                <h3 className="text-lg font-semibold text-slate-900 group-hover:text-primary-600 transition-colors line-clamp-2" title={doc.title}>
                                    {doc.title}
                                </h3>
                                <div className="flex items-center gap-2 mt-2 mb-3">
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                                        {getDocTypeLabel(doc.doc_type)}
                                    </span>
                                    {doc.file_path ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">FILE</span>
                                    ) : doc.link_url ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700">LINK</span>
                                    ) : null}
                                    <span className="text-xs text-slate-500">{new Date(doc.created_at).toLocaleDateString('vi-VN')}</span>
                                </div>
                                <p className="text-sm text-slate-600 line-clamp-3 mb-4">
                                    {doc.summary}
                                </p>
                            </div>
                            <div className="pt-4 border-t border-slate-100 flex justify-between items-center mt-auto">
                                <span className="text-xs text-slate-400 font-medium line-clamp-1 flex-1 pr-2">
                                    {doc.site_id === null ? 'Toàn hệ thống' : (allowedSites.find(s => s.id === doc.site_id)?.name || doc.site_id)}
                                </span>
                                <div className="flex items-center gap-1 justify-end flex-shrink-0">
                                    {doc.file_path && (
                                        <button onClick={() => handleViewFile(doc.file_path!)} className="text-primary-600 hover:text-primary-800 flex items-center gap-1 group/btn px-3 py-1.5 rounded-lg hover:bg-primary-50 transition border border-transparent hover:border-primary-100" title="Xem / Tải tệp">
                                            <FileText className="w-4 h-4" />
                                            <span className="text-sm font-medium hidden sm:inline">Xem tệp</span>
                                        </button>
                                    )}
                                    {doc.link_url && (
                                        <a href={doc.link_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 flex items-center gap-1 group/btn px-3 py-1.5 rounded-lg hover:bg-blue-50 transition border border-transparent hover:border-blue-100" title="Mở Link Online">
                                            <ExternalLink className="w-4 h-4" />
                                            <span className="text-sm font-medium hidden sm:inline">Link</span>
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                    {documents.length === 0 && (
                        <div className="col-span-full text-center py-12 bg-white rounded-xl border border-slate-200">
                            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                            <p className="text-slate-500 font-medium">Chưa có tài liệu nào.</p>
                        </div>
                    )}
                </div>
            )}

            {/* Modal Add/Edit */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-slate-50 flex-shrink-0">
                            <h3 className="text-lg font-bold text-slate-900">{editingDoc ? 'Sửa tài liệu' : 'Thêm tài liệu tham khảo'}</h3>
                            <button onClick={handleCloseModal} className="text-slate-400 hover:text-slate-600 hover:bg-slate-200 p-1 rounded-full transition">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="overflow-y-auto p-6 flex-1">
                            <form id="refDocForm" onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Tiêu đề <span className="text-red-500">*</span></label>
                                    <input required type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-primary-500 focus:border-primary-500" placeholder="Nhập tiêu đề..." />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Loại tài liệu</label>
                                        <select value={docType} onChange={e => setDocType(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-primary-500 focus:border-primary-500">
                                            <option value="legal">Văn bản luật</option>
                                            <option value="guideline">Hướng dẫn</option>
                                            <option value="other">Khác</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Phạm vi áp dụng</label>
                                        <select value={scope} onChange={e => setScope(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-primary-500 focus:border-primary-500">
                                            <option value="ALL">Toàn hệ thống</option>
                                            {allowedSites.map(site => (
                                                <option key={site.id} value={site.id}>{site.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Tóm tắt</label>
                                    <textarea value={summary} onChange={e => setSummary(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-primary-500 focus:border-primary-500 h-20" placeholder="Mô tả tóm tắt..." />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Tệp đính kèm (Ưu tiên thay thế Link Web)</label>
                                    {uploadedFile ? (
                                        <div className="flex items-center justify-between p-3 border border-green-200 bg-green-50 rounded-lg">
                                            <div className="flex items-center gap-2 overflow-hidden">
                                                <FileText className="w-5 h-5 text-green-600 flex-shrink-0" />
                                                <div className="truncate">
                                                    <p className="text-sm font-medium text-slate-800 truncate" title={uploadedFile.file_name}>{uploadedFile.file_name}</p>
                                                    <p className="text-xs text-slate-500">{(uploadedFile.file_size / (1024 * 1024)).toFixed(2)} MB</p>
                                                </div>
                                            </div>
                                            <button type="button" onClick={() => setUploadedFile(null)} className="p-1.5 text-red-500 hover:bg-red-100 rounded-lg transition" title="Gỡ tệp">
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="file"
                                                id="ref-file-upload"
                                                className="hidden"
                                                onChange={handleFileSelect}
                                                accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                                                disabled={isUploading}
                                            />
                                            <label
                                                htmlFor="ref-file-upload"
                                                className={`flex-1 flex flex-col items-center justify-center gap-2 px-4 py-4 border-2 border-dashed border-slate-300 rounded-lg transition ${isUploading ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'cursor-pointer hover:border-primary-500 hover:bg-slate-50'}`}
                                            >
                                                {isUploading ? (
                                                    <>
                                                        <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
                                                        <span className="text-sm font-medium text-slate-600">Đang tải lên...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Upload className="w-6 h-6 text-slate-400" />
                                                        <span className="text-sm font-medium text-slate-600 text-center">Bấm để chọn tệp (Tối đa 25MB)</span>
                                                    </>
                                                )}
                                            </label>
                                        </div>
                                    )}
                                </div>
                                <div className="text-center text-sm font-medium text-slate-400">--- Hoặc ---</div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Đường dẫn Online (Link Web / PDF)</label>
                                    <input type="url" value={linkUrl} onChange={e => setLinkUrl(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-primary-500 focus:border-primary-500" placeholder="https://..." />
                                </div>
                            </form>
                        </div>
                        <div className="flex justify-end gap-3 p-4 border-t border-slate-100 bg-white flex-shrink-0 rounded-b-2xl">
                            <button type="button" onClick={handleCloseModal} className="px-4 py-2 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium transition">
                                Hủy
                            </button>
                            <button type="submit" form="refDocForm" disabled={isSubmitting || isUploading} className="px-4 py-2 bg-primary-600 text-white hover:bg-primary-700 rounded-lg font-medium transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                                Lưu tài liệu
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
