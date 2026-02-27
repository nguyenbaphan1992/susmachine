-- Migration script: 20260227014000_equipment_categories_code.sql

-- 1) Thêm cột vào bảng equipment_categories
ALTER TABLE public.equipment_categories
ADD COLUMN code text NULL UNIQUE,
ADD COLUMN label_short text NOT NULL DEFAULT '',
ADD COLUMN label_full text NOT NULL DEFAULT '';

-- 2) Migrate dữ liệu equipment_categories
DO $$
DECLARE
    rec RECORD;
    v_code TEXT;
    v_label_short TEXT;
BEGIN
    FOR rec IN SELECT id FROM public.equipment_categories LOOP
        v_code := NULL;
        v_label_short := rec.id; -- default
        
        -- Nếu bắt đầu bằng số và dấu chấm (ví dụ: "1. Nồi hơi...")
        IF rec.id ~ '^\d+\.' THEN
            -- Lấy số và pad với 0 nếu cần (ví dụ "1." -> "01")
            v_code := lpad(substring(rec.id from '^(\d+)\.'), 2, '0');
            -- Lấy phần chữ, bỏ số và dấu "..." ở cuối
            v_label_short := trim(regexp_replace(substring(rec.id from '^\d+\.\s*(.*)'), '\.\.\.$', ''));
            
        -- Nếu bắt đầu bằng CAxx hoặc QSxx
        ELSIF rec.id ~ '^(CA|QS)\d+' THEN
            v_code := substring(rec.id from '^((CA|QS)\d+)');
            -- Nếu có dấu "-" thì lấy phần sau dấu "-"
            IF rec.id LIKE '%-%' THEN
                 v_label_short := trim(substring(rec.id from '-\s*(.*)'));
            END IF;
        END IF;
        
        -- Update the values
        UPDATE public.equipment_categories
        SET label_full = rec.id,
            label_short = v_label_short,
            code = v_code
        WHERE id = rec.id;
    END LOOP;
END
$$;

-- 3) Migrate bảng assets (chỉ update nếu có data hiện tại đang lưu dưới dạng full text)
UPDATE public.assets
SET equipment_category = ec.code
FROM public.equipment_categories ec
WHERE public.assets.equipment_category = ec.label_full
  AND ec.code IS NOT NULL;
