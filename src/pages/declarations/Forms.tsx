import React from 'react';
import { Search, Download, FileText, Filter } from 'lucide-react';

export const Forms: React.FC = () => {
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Biểu mẫu</h1>
                    <p className="text-slate-500 mt-1">Danh sách các biểu mẫu, phiếu khai báo thiết bị YCNN dùng trong nội bộ.</p>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                        type="text"
                        className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                        placeholder="Tìm kiếm biểu mẫu..."
                    />
                </div>
                <div className="flex items-center gap-2">
                    <button className="flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50">
                        <Filter className="w-4 h-4" />
                        <span>Lọc</span>
                    </button>
                    {/* Placeholder for Add Form button for admin */}
                </div>
            </div>

            {/* Forms List (Placeholder Data) */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                                Tên Biểu Mẫu
                            </th>
                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                                Mô Tả
                            </th>
                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                                Cập Nhật
                            </th>
                            <th scope="col" className="relative px-6 py-3">
                                <span className="sr-only">Hành động</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">

                        <tr className="hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap">
                                <div className="flex items-center">
                                    <FileText className="h-5 w-5 text-blue-700 mr-3" />
                                    <div className="text-sm font-medium text-slate-900">Mẫu số 04 - Phiếu khai báo sử dụng đối tượng kiểm định</div>
                                </div>
                            </td>
                            <td className="px-6 py-4">
                                <div className="text-sm text-slate-500 line-clamp-1">Phụ lục II ban hành kèm theo Nghị định 4/2023/NĐ-CP</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                26/02/2026<br />
                                <span className="text-xs text-slate-400">14.2 KB</span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                <a href="/forms/mau-so-04-phieu-khai-bao.docx" download className="text-primary-600 hover:text-primary-900 flex items-center justify-end gap-1">
                                    <Download className="w-4 h-4" /> Tải về (.docx)
                                </a>
                            </td>
                        </tr>

                    </tbody>
                </table>
            </div>
        </div>
    );
};
