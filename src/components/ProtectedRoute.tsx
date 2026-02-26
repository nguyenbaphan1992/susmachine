// Removed unused React import
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export const ProtectedRoute = () => {
    const { session, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-slate-50">
                <div className="flex flex-col items-center">
                    <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-primary-600"></div>
                    <p className="mt-4 text-sm text-slate-500">Đang tải dữ liệu...</p>
                </div>
            </div>
        );
    }

    if (!session) {
        // Redirect to login but save the attempted url
        return <Navigate to="/dang-nhap" state={{ from: location }} replace />;
    }

    return <Outlet />;
};
