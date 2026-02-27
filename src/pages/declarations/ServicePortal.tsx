import React from 'react';
import { ExternalLink, ShieldCheck, FileText } from 'lucide-react';

export const ServicePortal: React.FC = () => {
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Cổng dịch vụ công</h1>
                    <p className="text-slate-500 mt-1">Liên kết đến các cổng thông tin điện tử, dịch vụ công quốc gia và bộ ban ngành.</p>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                        {/* Example Link 1 */}
                        <a href="https://dichvucong.gov.vn" target="_blank" rel="noopener noreferrer" className="block group">
                            <div className="h-full border border-slate-200 rounded-xl p-5 hover:border-primary-500 hover:shadow-md transition-all duration-200 bg-slate-50 group-hover:bg-white relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <ExternalLink className="w-5 h-5 text-primary-500" />
                                </div>
                                <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-lg flex items-center justify-center mb-4">
                                    <ShieldCheck className="w-6 h-6" />
                                </div>
                                <h3 className="font-semibold text-slate-900 mb-2 group-hover:text-primary-600 transition-colors">Cổng Dịch vụ công Quốc gia</h3>
                                <p className="text-sm text-slate-500 line-clamp-2">Hệ thống thông tin điện tử phục vụ người dân, doanh nghiệp.</p>
                            </div>
                        </a>

                        {/* Example Link 2 */}
                        <a href="#" target="_blank" rel="noopener noreferrer" className="block group">
                            <div className="h-full border border-slate-200 rounded-xl p-5 hover:border-primary-500 hover:shadow-md transition-all duration-200 bg-slate-50 group-hover:bg-white relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <ExternalLink className="w-5 h-5 text-primary-500" />
                                </div>
                                <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center mb-4">
                                    <FileText className="w-6 h-6" />
                                </div>
                                <h3 className="font-semibold text-slate-900 mb-2 group-hover:text-primary-600 transition-colors">Cổng thông tin Điện tử Bộ LĐTBXH</h3>
                                <p className="text-sm text-slate-500 line-clamp-2">Cập nhật văn bản pháp luật, quy định mới về An toàn lao động.</p>
                            </div>
                        </a>

                    </div>
                </div>
            </div>
        </div>
    );
};
