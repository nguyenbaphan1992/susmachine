import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import toast from 'react-hot-toast';
import type { ParsedRow } from '../../services/importService';

interface FileDropzoneProps {
    onFileLoaded: (headers: string[], rows: ParsedRow[]) => void;
}

export const FileDropzone = ({ onFileLoaded }: FileDropzoneProps) => {

    const processFile = (file: File) => {
        const ext = file.name.split('.').pop()?.toLowerCase();

        if (ext === 'csv') {
            Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => {
                    if (results.errors.length) {
                        console.warn('PapaParse errors:', results.errors);
                        toast.error('Có một số lỗi định dạng trong file CSV.');
                    }
                    const headers = results.meta.fields || [];
                    const rows: ParsedRow[] = results.data.map((row: any, i) => ({
                        ...row,
                        _originalFileRowIndex: i + 2 // Assuming header is row 1
                    }));
                    onFileLoaded(headers, rows);
                },
                error: (err) => {
                    toast.error(`Không thể đọc file CSV: ${err.message}`);
                }
            });
        } else if (ext === 'xlsx' || ext === 'xls') {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target?.result as ArrayBuffer);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];

                    const rawJson: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: false, defval: '' });
                    if (rawJson.length < 2) {
                        toast.error('File Excel không có dữ liệu hợp lệ.');
                        return;
                    }

                    const headers = rawJson[0] as string[];
                    const rows: ParsedRow[] = [];

                    for (let i = 1; i < rawJson.length; i++) {
                        const rowArr = rawJson[i];
                        if (rowArr.every(cell => !cell)) continue; // skip empty rows
                        const rowObj: any = { _originalFileRowIndex: i + 1 };
                        headers.forEach((h, colIdx) => {
                            rowObj[h] = rowArr[colIdx] || '';
                        });
                        rows.push(rowObj);
                    }

                    onFileLoaded(headers, rows);
                } catch (error) {
                    console.error(error);
                    toast.error('Có lỗi xảy ra khi đọc file Excel. Vui lòng kiểm tra lại định dạng.');
                }
            };
            reader.readAsArrayBuffer(file);
        } else {
            toast.error('Vui lòng chọn file CSV, XLS, hoặc XLSX.');
        }
    };

    const onDrop = useCallback((acceptedFiles: File[]) => {
        if (acceptedFiles.length > 0) {
            processFile(acceptedFiles[0]);
        }
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'text/csv': ['.csv'],
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
            'application/vnd.ms-excel': ['.xls'],
        },
        maxFiles: 1,
    });

    return (
        <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors duration-200
        ${isDragActive ? 'border-primary-500 bg-primary-50' : 'border-slate-300 bg-slate-50 hover:bg-slate-100 hover:border-slate-400'}`}
        >
            <input {...getInputProps()} />
            <div className="flex justify-center mb-4">
                <div className={`p-4 rounded-full ${isDragActive ? 'bg-primary-100' : 'bg-white shadow-sm'}`}>
                    {isDragActive ?
                        <UploadCloud className="w-10 h-10 text-primary-600" /> :
                        <FileSpreadsheet className="w-10 h-10 text-slate-400" />
                    }
                </div>
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-1">
                {isDragActive ? 'Thả file vào đây...' : 'Kéo thả file csv, xlsx vào đây'}
            </h3>
            <p className="text-sm text-slate-500 mb-4">
                Hoặc click để chọn file từ máy tính
            </p>

            <div className="flex items-center justify-center space-x-2 text-xs text-slate-400">
                <span>Hỗ trợ: CSV, XLS, XLSX</span>
                <span>•</span>
                <span>Dòng đầu tiên phải là Header</span>
            </div>
        </div>
    );
};
