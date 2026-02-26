import type { ValidatedRow } from '../../services/importService';

interface ImportSummaryProps {
    data: ValidatedRow[];
    importMode: 'insert_only' | 'upsert';
    onModeChange: (mode: 'insert_only' | 'upsert') => void;
}

export const ImportSummary = ({ data, importMode, onModeChange }: ImportSummaryProps) => {

    const validCount = data.filter(d => !d._hasError).length;
    const errorCount = data.length - validCount;

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10">
            <h3 className="text-xl font-bold text-slate-900 mb-6 text-center">Xác nhận nhập dữ liệu</h3>

            <div className="flex flex-col md:flex-row justify-center items-center space-y-4 md:space-y-0 md:space-x-8 mb-8">
                <div className="text-center">
                    <p className="text-sm text-slate-500 font-medium uppercase tracking-wide">Tổng số tải lên</p>
                    <p className="text-4xl font-light text-slate-900 mt-2">{data.length}</p>
                </div>
                <div className="hidden md:block w-px h-16 bg-slate-200" />
                <div className="text-center">
                    <p className="text-sm text-emerald-600 font-medium uppercase tracking-wide">Hợp lệ (Sẽ import)</p>
                    <p className="text-4xl font-bold text-emerald-600 mt-2">{validCount}</p>
                </div>
                <div className="hidden md:block w-px h-16 bg-slate-200" />
                <div className="text-center">
                    <p className="text-sm text-red-600 font-medium uppercase tracking-wide">Lỗi (Sẽ bỏ qua)</p>
                    <p className="text-4xl font-bold text-red-600 mt-2">{errorCount}</p>
                </div>
            </div>

            <div className="max-w-md mx-auto bg-slate-50 p-6 rounded-xl border border-slate-200">
                <h4 className="font-semibold text-slate-900 mb-4">Chế độ ghi dữ liệu:</h4>

                <div className="space-y-3">
                    <label className={`flex items-start p-3 rounded-lg border cursor-pointer transition-colors
            ${importMode === 'upsert' ? 'bg-primary-50 border-primary-200' : 'bg-white border-slate-200 hover:border-slate-300'}`}>
                        <input
                            type="radio"
                            name="importMode"
                            className="mt-1 h-4 w-4 text-primary-600 border-slate-300 focus:ring-primary-500 cursor-pointer"
                            checked={importMode === 'upsert'}
                            onChange={() => onModeChange('upsert')}
                        />
                        <div className="ml-3">
                            <span className={`block text-sm font-medium ${importMode === 'upsert' ? 'text-primary-900' : 'text-slate-900'}`}>
                                Cập nhật linh hoạt (Ưu tiên)
                            </span>
                            <span className={`block text-xs mt-1 ${importMode === 'upsert' ? 'text-primary-700' : 'text-slate-500'}`}>
                                Thêm mới nếu thiết bị chưa tồn tại. Ghi đè thông tin nếu Mã thiết bị đã có trong hệ thống.
                            </span>
                        </div>
                    </label>

                    <label className={`flex items-start p-3 rounded-lg border cursor-pointer transition-colors
            ${importMode === 'insert_only' ? 'bg-primary-50 border-primary-200' : 'bg-white border-slate-200 hover:border-slate-300'}`}>
                        <input
                            type="radio"
                            name="importMode"
                            className="mt-1 h-4 w-4 text-primary-600 border-slate-300 focus:ring-primary-500 cursor-pointer"
                            checked={importMode === 'insert_only'}
                            onChange={() => onModeChange('insert_only')}
                        />
                        <div className="ml-3">
                            <span className={`block text-sm font-medium ${importMode === 'insert_only' ? 'text-primary-900' : 'text-slate-900'}`}>
                                Chỉ thêm mới (Bỏ qua trùng lặp)
                            </span>
                            <span className={`block text-xs mt-1 ${importMode === 'insert_only' ? 'text-primary-700' : 'text-slate-500'}`}>
                                Chỉ tạo thiết bị mới. Bỏ qua các dòng có Mã thiết bị đã tồn tại trong DB.
                            </span>
                        </div>
                    </label>
                </div>
            </div>

        </div>
    );
};
