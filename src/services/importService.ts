import { parse as dateFnsParse, isValid, format } from 'date-fns';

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
    equipment_type: string;
    department: string;
    model: string | null;
    serial: string | null;
    year_made: number | null;
    manufacturer: string | null;
    working_pressure: string | null;
    capacity_or_rating: string | null;
    calibration_date: string | null;
    next_due_date: string | null;
    interval_months: number;
    stamp_no: string | null;
    agency: string | null;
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
        { field: 'department', required: true, keywords: ['department', 'vitri', 'vitrisudung', 'department/vitrisudung', 'phongban'] },
        { field: 'equipment_type', required: true, keywords: ['equipment', 'thietbi', 'equipment/thietbi', 'loai', 'loaithietbi'] },
        { field: 'description', required: true, keywords: ['brandname', 'model', 'mieuta', 'brandname/model', 'brandname/modelmieuta', 'description'] },
        { field: 'interval', required: false, keywords: ['interval', 'thoihan', 'intervalofvalidity', 'thoihankiemdinh'] },
        { field: 'calibration_date', required: true, keywords: ['calibrationdate', 'ngaykiemdinh', 'ngaykiem'] },
        { field: 'next_due_date', required: true, keywords: ['nextduedate', 'hankiemdinh', 'hankiemdinhtieptheo', 'ngayhethan'] },
        { field: 'stamp_no', required: false, keywords: ['calibrationstamp', 'temkiemdinh', 'temkiemdinhso'] },
        { field: 'agency', required: false, keywords: ['calibrationagency', 'donvikiemdinh'] },
        { field: 'remark', required: false, keywords: ['remark', 'ghichu'] },
        { field: 'legal_doc_no', required: false, keywords: ['socv', 'xacnhan', 'socvxacnhankhaibao'] },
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
    if (!input) return null;
    if (input instanceof Date) {
        if (isValid(input)) return format(input, 'yyyy-MM-dd');
        return null;
    }
    let str = String(input).trim();
    if (!str) return null;

    // Xử lý các dạng khác nhau
    const formatsToTry = [
        'dd/MM/yyyy', 'd/M/yyyy', 'dd/M/yyyy', 'd/MM/yyyy',
        'dd-MM-yyyy', 'd-M-yyyy', 'dd-M-yyyy', 'd-MM-yyyy',
        'dd/MM/yy', 'd/M/yy', 'dd-MM-yy', 'd-M-yy',
        'yyyy-MM-dd'
    ];

    for (const fmt of formatsToTry) {
        const parsedDate = dateFnsParse(str, fmt, new Date());
        if (isValid(parsedDate)) {
            // Rule 2 số năm
            if (fmt.endsWith('yy') && !fmt.endsWith('yyyy')) {
                let year = parsedDate.getFullYear();
                if (year < 100) {
                    year = year <= 40 ? 2000 + year : 1900 + year;
                    parsedDate.setFullYear(year);
                }
            }
            return format(parsedDate, 'yyyy-MM-dd');
        }
    }

    // Fallback try standard JS Date
    const jsDate = new Date(str);
    if (isValid(jsDate)) {
        return format(jsDate, 'yyyy-MM-dd');
    }

    return null;
};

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
    mapping: ColumnMapping[]
): ValidatedRow[] => {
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

        const rawDepartment = String(getVal('department') || '').trim();
        const rawEquipmentType = String(getVal('equipment_type') || '').trim();
        const rawDescription = String(getVal('description') || '').trim();
        const rawCalibrationDate = getVal('calibration_date');
        const rawNextDueDate = getVal('next_due_date');
        const rawInterval = getVal('interval');
        let rawAssetCode = String(getVal('asset_code') || '').trim().toUpperCase();

        // Check missing required
        if (!rawDepartment) issues.push({ message: 'Thiếu thông tin Vị trí (Department)', severity: 'error' });
        if (!rawEquipmentType) issues.push({ message: 'Thiếu Loại thiết bị (Equipment)', severity: 'error' });

        const calibration_date = parseDateFlexible(rawCalibrationDate);
        if (!calibration_date) issues.push({ message: 'Lỗi định dạng Ngày kiểm định', severity: 'error' });

        const next_due_date = parseDateFlexible(rawNextDueDate);
        if (!next_due_date) issues.push({ message: 'Lỗi định dạng Hạn kiểm định (Next due date)', severity: 'error' });

        // Parse Description
        const parsedDesc = parseDescriptionFields(rawDescription);
        if (!parsedDesc.model) issues.push({ message: 'Không trích xuất được Model', severity: 'warning' });
        if (!parsedDesc.serial) issues.push({ message: 'Không trích xuất được Số chế tạo (Serial)', severity: 'warning' });
        if (!parsedDesc.year_made) issues.push({ message: 'Không trích xuất được Năm chế tạo', severity: 'warning' });

        // Auto-gen asset code if missing
        let site = 'RG1';
        const siteMatch = rawDepartment.match(/(RG\d|AKT)/i);
        if (siteMatch) site = siteMatch[1].toUpperCase();

        if (!rawAssetCode) {
            if (rawEquipmentType) {
                const key = `${site}_${rawEquipmentType.substring(0, 2)}`;
                if (!runningIndexes[key]) runningIndexes[key] = 1;
                rawAssetCode = generateAssetCode(site, rawEquipmentType, runningIndexes[key]++);
                issues.push({ message: `Đã tự động tạo mã thiết bị: ${rawAssetCode}`, severity: 'info' });
            }
        }

        if (rawAssetCode) {
            if (assetCodesUsed.has(rawAssetCode)) {
                issues.push({ message: `Mã thiết bị bị trùng lặp trong file: ${rawAssetCode}`, severity: 'error' });
            } else {
                assetCodesUsed.add(rawAssetCode);
            }
        } else {
            issues.push({ message: 'Mã thiết bị trống và không thể tự tạo', severity: 'error' });
        }

        const interval_months = parseIntervalMonths(rawInterval);

        const rawRemark = String(getVal('remark') || '').toLowerCase();
        if (!rawRemark) issues.push({ message: 'Cột Remark trống, kết quả kiểm định mặc định: Unknown', severity: 'warning' });

        const hasError = issues.some(iss => iss.severity === 'error');

        validatedRows.push({
            _originalFileRowIndex: rIndex,
            asset_code: rawAssetCode,
            equipment_type: rawEquipmentType,
            department: rawDepartment,
            model: parsedDesc.model,
            serial: parsedDesc.serial,
            year_made: parsedDesc.year_made,
            manufacturer: parsedDesc.manufacturer,
            working_pressure: parsedDesc.working_pressure,
            capacity_or_rating: parsedDesc.capacity_or_rating,
            calibration_date,
            next_due_date,
            interval_months,
            stamp_no: String(getVal('stamp_no') || '').trim() || null,
            agency: String(getVal('agency') || '').trim() || null,
            remark: rawRemark || null,
            legal_doc_no: String(getVal('legal_doc_no') || '').trim() || null,
            _issues: issues,
            _hasError: hasError,
        });
    });

    return validatedRows;
};
