import React from 'react';

export const Watermark: React.FC = () => {
    return (
        <div className="fixed bottom-3 right-3 z-50 pointer-events-none px-3 py-1.5 rounded-full border border-slate-200/60 bg-white/80 backdrop-blur text-xs font-medium text-slate-500 shadow-sm flex flex-col items-end">
            <span>Sản phẩm của RG SUS team</span>
            <span className="text-[10px] text-slate-400">© {new Date().getFullYear()} Regent SUS team</span>
        </div>
    );
};
