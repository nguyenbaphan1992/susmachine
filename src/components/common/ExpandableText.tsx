import { useState } from 'react';

interface ExpandableTextProps {
    text?: string | null;
    maxLines?: number;
}

export const ExpandableText = ({ text, maxLines = 3 }: ExpandableTextProps) => {
    const [isExpanded, setIsExpanded] = useState(false);

    if (!text || text.trim() === '') {
        return <span className="text-slate-400 italic">Chưa có mô tả</span>;
    }

    const isLong = text.length > 100 || (text.match(/\n/g) || []).length >= maxLines;

    // Tailwind safelist mapping for common clamps
    const clampClass =
        maxLines === 2 ? 'line-clamp-2' :
            maxLines === 3 ? 'line-clamp-3' :
                maxLines === 4 ? 'line-clamp-4' : 'line-clamp-none';

    return (
        <div className="flex flex-col items-start text-sm">
            <div
                className={`whitespace-pre-line text-slate-600 ${!isExpanded && isLong ? clampClass : ''}`}
            >
                {text}
            </div>
            {isLong && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsExpanded(!isExpanded);
                    }}
                    className="mt-1 text-primary-600 hover:text-primary-700 font-medium text-xs focus:outline-none transition-colors"
                >
                    {isExpanded ? 'Thu gọn' : 'Xem thêm'}
                </button>
            )}
        </div>
    );
};
