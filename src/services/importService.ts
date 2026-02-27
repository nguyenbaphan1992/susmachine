import { isValid, format } from 'date-fns';
import type { EquipmentCategory } from '../types/database';

export interface ColumnMapping {
    field: string;
    header: string | null;
    required: boolean;
}

export type Severity = 'error' | 'warning' | 'info';

export interface DataIssue {
    message: string;
    severity: Severity;
}

export interface ParsedRow {
    _originalFileRowIndex: number; // Row index in original file for tracing
    [key: string]: any;
}

export interface ValidatedRow {
    _originalFileRowIndex: number;
    asset_code: string;
    site_id: string; // Vị trí sử dụng
    equipment_category: string | null; // Loại thiết bị
    equipment_name: string | null; // Tên thiết bị
    serial_or_model: string | null; // Số serial/Mã hiệu
    description_raw: string | null; // Miêu tả
    interval_text: string | null; // Thời hạn kiểm định
    last_inspection_date: string | null; // Ngày kiểm định gần nhất
    next_due_date: string | null; // Hạn kiểm định tiếp theo
    stamp_no: string | null; // Tem kiểm định số
    inspection_agency: string | null; // Đơn vị kiểm định
    declared_status: string | null; // Đã được khai báo
    declaration_doc_no: string | null; // Số CV xác nhận khai báo
    
    _category_details?: EquipmentCategory | null; // Keep track of matched category for preview

    // Kept for backward compatibility parsing but not main ones
    department: string;
    equipment_type: string;
    model: string | null;
    serial: string | null;
    year_made: number | null;
    manufacturer: string | null;
    working_pressure: string | null;
    capacity_or_rating: string | null;
    calibration_date: string | null;
    interval_months: number;
    remark: string | null;
    legal_doc_no: string | null;

    _issues: DataIssue[];
    _hasError: boolean;
}

export const REQUIRED_FIELDS = ['department', 'equipment_type', 'description', 'calibration_date', 'next_due_date'];

const removeDiacritics = (str: string) => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const normalizeHeader = (header: string) => {
    return removeDiacritics(header.toLowerCase().trim()).replace(/\s+/g, ' ');
};

export const guessColumnMapping = (headers: string[]): ColumnMapping[] => {
    const fields = [
        { field: 'site_id', required: true, keywords: ['vitrisudung', 'site', 'vitri', 'department'] },
        { field: 'equipment_category', required: true, keywords: ['loaithietbi', 'category'] },
        { field: 'equipment_name', required: true, keywords: ['tenthietbi', 'name', 'equipment', 'thietbi'] },
        { field: 'serial_or_model', required: false, keywords: ['soserial', 'mahieu', 'serial', 'model'] },
        { field: 'description', required: false, keywords: ['mieuta', 'description', 'brandname'] },
        { field: 'interval_text', required: false, keywords: ['thoihankiemdinh', 'interval'] },
        { field: 'last_inspection_date', required: false, keywords: ['ngaykiemdinhgannhat', 'ngaykiemdinh', 'calibrationdate', 'ngaykiem'] },
        { field: 'next_due_date', required: true, keywords: ['hankiemdinhtieptheo', 'hankiemdinh', 'nextduedate', 'ngayhethan'] },
        { field: 'stamp_no', required: false, keywords: ['temkiemdinhso', 'temkiemdinh', 'stamp'] },
        { field: 'inspection_agency', required: false, keywords: ['donvikiemdinh', 'agency'] },
        { field: 'declared_status', required: false, keywords: ['daduockhaibao', 'khaibao', 'status'] },
        { field: 'declaration_doc_no', required: false, keywords: ['socvxacnhan', 'socv'] },
        { field: 'asset_code', required: false, keywords: ['assetcode', 'mathietbi', 'ma'] }
    ];

    return fields.map(f => {
        let matchedHeader: string | null = null;
        for (const header of headers) {
            const normalizedHeader = normalizeHeader(header).replace(/[^a-z0-9]/g, '');
            if (f.keywords.some(kw => normalizedHeader.includes(kw))) {
                matchedHeader = header;
                break;
            }
        }
        return {
            field: f.field,
            header: matchedHeader,
            required: f.required
        };
    });
};

export const parseDateFlexible = (input: any): string | null => {
    if (input === null || input === undefined || input === '') return null;

    // 1) Handle valid Date object
    if (input instanceof Date) {
        if (!isValid(input)) return null;
        const y = input.getFullYear();
        if (y < 2000 || y > 2100) return null;
        return format(input, 'yyyy-MM-dd');
    }

    // 2) Handle Excel serial (number > 20000)
    if (typeof input === 'number') {
        if (input > 20000 && input < 80000) {
            // Excel 1900 date system
            const excelEpoch = new Date(Date.UTC(1899, 11, 30));
            const excelDate = new Date(excelEpoch.getTime() + input * 86400000);
            const y = excelDate.getUTCFullYear();
            if (y < 2000 || y > 2100) return null;
            return excelDate.toISOString().split('T')[0];
        }
        return null;
    }

    const str = String(input).trim();
    if (!str) return null;

    // 3) Extract date string from text containing it (e.g., "KB 27/10/2016")
    // Regex matches dd/mm/yyyy, d/m/yyyy, dd-mm-yyyy, dd/mm/yy, etc.
    const dateRegex = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2}|\d{4})\b/;
    const isoRegex = /\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/;

    let day: number, month: number, year: number;

    const matchDate = str.match(dateRegex);
    const matchIso = str.match(isoRegex);

    if (matchDate) {
        day = parseInt(matchDate[1], 10);
        month = parseInt(matchDate[2], 10);
        year = parseInt(matchDate[3], 10);
    } else if (matchIso) {
        year = parseInt(matchIso[1], 10);
        month = parseInt(matchIso[2], 10);
        day = parseInt(matchIso[3], 10);
    } else {
        // Fallback to JS Date if standard string
        const jsDate = new Date(str);
        if (isValid(jsDate)) {
            const jsYear = jsDate.getFullYear();
            if (jsYear < 2000 || jsYear > 2100) return null;
            return format(jsDate, 'yyyy-MM-dd');
        }
        return null;
    }

    // Process extracted day, month, year
    if (year < 100) {
        year = year <= 40 ? 2000 + year : 1900 + year;
    }

    // Basic validation guard
    if (year < 2000 || year > 2100) return null;
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > 31) return null;

    // Strict date validation using JS Date
    const testDate = new Date(year, month - 1, day);
    if (
        testDate.getFullYear() !== year ||
        testDate.getMonth() !== month - 1 ||
        testDate.getDate() !== day
    ) {
        return null;
    }

    return format(testDate, 'yyyy-MM-dd');
};

// DEV TEST LOG
if (import.meta.env?.MODE !== 'production') {
    console.log('[Dev Test] parseDateFlexible "07/02/25" =>', parseDateFlexible("07/02/25"));
    console.log('[Dev Test] parseDateFlexible "19/3/25" =>', parseDateFlexible("19/3/25"));
    console.log('[Dev Test] parseDateFlexible "27/10/2016" =>', parseDateFlexible("27/10/2016"));
    console.log('[Dev Test] parseDateFlexible "KB 27/10/2016" =>', parseDateFlexible("KB 27/10/2016"));
    console.log('[Dev Test] parseDateFlexible 45678 (Excel serial) =>', parseDateFlexible(45678));
}

export const parseIntervalMonths = (input: any): number => {
    if (!input) return 12;
    const str = String(input).toLowerCase();

    const numMatch = str.match(/\d+/);
    const num = numMatch ? parseInt(numMatch[0], 10) : 12;

    if (str.includes('năm') || str.includes('nam') || str.includes('year') || str.includes('yr')) {
        return num * 12;
    }
    if (str.includes('tháng') || str.includes('thang') || str.includes('month') || str.includes('mo')) {
        return num;
    }

    // Mặc định n nếu n > 0 mà không có chữ. VD: "12" => 12 tháng, "3" => 3 tháng
    if (num > 0 && num <= 60) return num; // Đoán là tháng

    return 12;
};

// Trích xuất Description nhiều dòng
export const parseDescriptionFields = (desc: string) => {
    if (!desc) return { model: null, serial: null, year_made: null, manufacturer: null, working_pressure: null, capacity_or_rating: null };
    const d = desc.replace(/\n|\r/g, ' '); // Hỗ trợ cả trên 1 dòng hoặc nhiều dòng

    const extract = (regex: RegExp) => {
        const m = d.match(regex);
        return m ? m[m.length - 1].trim() : null;
    };

    const model = extract(/Mã( )?hiệu:\s*([^\s,;|-]+(?:\s+[^\s,;|-]+)*)/i) || extract(/Model:\s*([^\s,;|-]+(?:\s+[^\s,;|-]+)*)/i);
    const serial = extract(/(?:Số chế tạo|Số chế tạo:|Số chế tạo\s*:|Số seri|S\/N|Serial No\.|Serial No)\s*([^\s,;|-]+(?:\s+[^\s,;|-]+)*)/i);

    let year_made: number | null = null;
    const yearMatch1 = d.match(/Năm chế tạo:\s*([0-9]{1,2})\/([0-9]{4})/i);
    if (yearMatch1) {
        year_made = parseInt(yearMatch1[2], 10);
    } else {
        const yearMatch2 = d.match(/Năm chế tạo:\s*([0-9]{4})/i);
        if (yearMatch2) {
            year_made = parseInt(yearMatch2[1], 10);
        }
    }

    const manufacturer = extract(/(?:Nhà sản xuất|Đơn vị chế tạo|Đơn vị chế tạo \(Lắp đặt\)|Hãng sản xuất):\s*([^,;|-]+)/i);
    const working_pressure = extract(/Áp suất làm việc:\s*([0-9.,]+)\s*bar/i);
    const capacity_or_rating = extract(/(?:Dung tích|Trọng tải|Tải trọng|Sức nâng).*?:\s*([0-9.,\/ ]+\s*(?:lit|lít|kg|tấn|ton|mm|m)?)/i);

    return { model, serial, year_made, manufacturer, working_pressure, capacity_or_rating };
};

export const generateAssetCode = (site: string, eqType: string, index: number) => {
    const normEq = normalizeHeader(eqType).replace(/[^a-z0-9]/g, '');
    let abbr = 'TB';
    if (normEq.includes('binhchuakhinen')) abbr = 'BCKN';
    else if (normEq.includes('thangmay')) abbr = 'TM';
    else if (normEq.includes('xenang')) abbr = 'XN';
    else if (normEq.includes('hethongduongong') || normEq.includes('duongong')) abbr = 'ODH';

    const padIndex = String(index).padStart(3, '0');
    return `${site}-${abbr}-${padIndex}`;
};

export const validateAndTransformData = (
    rawRows: ParsedRow[],
    mapping: ColumnMapping[],
    options: {
        categories: EquipmentCategory[];
    }
): ValidatedRow[] => {
    const { categories } = options;
    const validatedRows: ValidatedRow[] = [];
    const mapObj = mapping.reduce((acc, curr) => {
        acc[curr.field] = curr.header;
        return acc;
    }, {} as Record<string, string | null>);

    const assetCodesUsed = new Set<string>();

    let runningIndexes: Record<string, number> = {};

    rawRows.forEach((row, i) => {
        const rIndex = row._originalFileRowIndex ?? i;
        const issues: DataIssue[] = [];

        const getVal = (field: string) => {
            const header = mapObj[field];
            return header ? row[header] : undefined;
        };

        const rawSiteId = String(getVal('site_id') || '').trim().toUpperCase();
        let rawEquipmentCategory = String(getVal('equipment_category') || '').trim();
        const rawEquipmentName = String(getVal('equipment_name') || '').trim();
        const rawSerialOrModel = String(getVal('serial_or_model') || '').trim();
        const rawDescription = String(getVal('description') || '').trim();
        const rawIntervalText = String(getVal('interval_text') || '').trim();
        const rawLastInspectionDate = getVal('last_inspection_date');
        const rawNextDueDate = getVal('next_due_date');
        const rawStampNo = String(getVal('stamp_no') || '').trim();
        const rawInspectionAgency = String(getVal('inspection_agency') || '').trim();
        const rawDeclaredStatus = String(getVal('declared_status') || '').trim();
        const rawDeclarationDocNo = String(getVal('declaration_doc_no') || '').trim();
        
        let rawAssetCode = String(getVal('asset_code') || '').trim().toUpperCase();

        // Check missing required
        if (!rawSiteId) issues.push({ message: 'Thiếu Vị trí sử dụng (site_id)', severity: 'error' });
        else if (!['RG1', 'RG2', 'RG3', 'RG5', 'CSVL'].includes(rawSiteId)) {
            issues.push({ message: `Vị trí sử dụng không hợp lệ, phải thuộc (RG1, RG2, RG3, RG5, CSVL)`, severity: 'error' });
        }

        let matchedCategory: EquipmentCategory | undefined;
        if (!rawEquipmentCategory) {
            issues.push({ message: 'Thiếu Loại thiết bị', severity: 'error' });
        } else {
            // Try to match ignoring case and extra spaces
            const normalizedInput = rawEquipmentCategory.toLowerCase().replace(/\s+/g, ' ');
            matchedCategory = categories.find(c => 
                (c.code && c.code.toLowerCase() === normalizedInput) ||
                c.label_short.toLowerCase().replace(/\s+/g, ' ') === normalizedInput ||
                c.label_full.toLowerCase().replace(/\s+/g, ' ') === normalizedInput
            );

            if (!matchedCategory) {
                issues.push({ message: `Loại thiết bị không khớp với bất kỳ mã (code), tên rút gọn hay tên đầy đủ nào trong danh mục: ${rawEquipmentCategory}`, severity: 'error' });
            } else {
                rawEquipmentCategory = matchedCategory.code || matchedCategory.id;
            }
        }

        if (!rawEquipmentName) issues.push({ message: 'Thiếu Tên thiết bị', severity: 'error' });
        
        // Parse dates
        const last_inspection_date = parseDateFlexible(rawLastInspectionDate);
        const next_due_date = parseDateFlexible(rawNextDueDate);

        if (!rawNextDueDate) {
            issues.push({ message: 'Thiếu Hạn kiểm định tiếp theo', severity: 'error' });
        } else if (!next_due_date) {
            issues.push({ message: 'Lỗi định dạng Hạn kiểm định tiếp theo', severity: 'error' });
        }

        // Check warnings
        if (!rawLastInspectionDate) issues.push({ message: 'Thiếu Ngày kiểm định gần nhất (sẽ bỏ qua tạo sự kiện)', severity: 'warning' });
        else if (!last_inspection_date) issues.push({ message: 'Lỗi định dạng Ngày kiểm định gần nhất', severity: 'warning' });

        if (!rawStampNo) issues.push({ message: 'Thiếu Tem kiểm định số', severity: 'warning' });
        if (!rawInspectionAgency) issues.push({ message: 'Thiếu Đơn vị kiểm định', severity: 'warning' });

        // Parse Description & New lines
        const description_raw = rawDescription ? rawDescription.replace(/\r\n/g, '\n') : null;

        // Auto-gen asset code if missing
        if (!rawAssetCode && rawSiteId && rawEquipmentName) {
            let shortHash = removeDiacritics(rawEquipmentName).replace(/[^a-zA-Z]/g, '').substring(0, 3).toUpperCase();
            if (shortHash.length < 2) shortHash = 'TB';
            
            const key = `${rawSiteId}_${shortHash}`;
            if (!runningIndexes[key]) runningIndexes[key] = 1;
            
            const padIndex = String(runningIndexes[key]++).padStart(3, '0');
            rawAssetCode = `${rawSiteId}-${shortHash}-${padIndex}`;
            issues.push({ message: `Đã tự động tạo mã thiết bị: ${rawAssetCode}`, severity: 'info' });
        }

        if (rawAssetCode) {
            if (assetCodesUsed.has(rawAssetCode)) {
                issues.push({ message: `Mã thiết bị bị trùng lặp trong file: ${rawAssetCode}`, severity: 'error' });
            } else {
                assetCodesUsed.add(rawAssetCode);
            }
        } else {
            issues.push({ message: 'Không thể tự tạo Mã thiết bị vì thiếu thông tin', severity: 'error' });
        }

        const hasError = issues.some(iss => iss.severity === 'error');

        validatedRows.push({
            _originalFileRowIndex: rIndex,
            asset_code: rawAssetCode,
            site_id: rawSiteId,
            equipment_category: rawEquipmentCategory || null,
            equipment_name: rawEquipmentName || null,
            serial_or_model: rawSerialOrModel || null,
            description_raw,
            interval_text: rawIntervalText || null,
            last_inspection_date,
            next_due_date,
            stamp_no: rawStampNo || null,
            inspection_agency: rawInspectionAgency || null,
            declared_status: rawDeclaredStatus || null,
            declaration_doc_no: rawDeclarationDocNo || null,
            _category_details: matchedCategory || null,

            // Fallbacks for type / legacy
            equipment_type: rawEquipmentCategory || rawEquipmentName || '',
            department: rawSiteId,
            model: null,
            serial: null,
            year_made: null,
            manufacturer: null,
            working_pressure: null,
            capacity_or_rating: null,
            calibration_date: last_inspection_date,
            interval_months: 12,
            remark: null,
            legal_doc_no: null,
            
            _issues: issues,
            _hasError: hasError,
        });
    });

    return validatedRows;
};
