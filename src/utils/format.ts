export const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) return '-';

    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '-';

        return new Intl.DateTimeFormat('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        }).format(date);
    } catch {
        return '-';
    }
};

export const formatStatus = (status: string | null | undefined): { label: string, color: string } => {
    switch (status) {
        case 'in_service':
            return { label: 'Đang hoạt động', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
        case 'out_of_service':
            return { label: 'Ngừng hoạt động', color: 'bg-slate-100 text-slate-700 border-slate-200' };
        case 'locked':
            return { label: 'Đã khóa', color: 'bg-red-100 text-red-700 border-red-200' };
        case 'scrapped':
            return { label: 'Đã thanh lý', color: 'bg-orange-100 text-orange-700 border-orange-200' };
        default:
            return { label: status || 'Không xác định', color: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
};
