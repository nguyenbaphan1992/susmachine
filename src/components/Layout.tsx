import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSiteContext } from '../contexts/SiteContext';
import {
    LayoutDashboard,
    Wrench,
    AlertTriangle,
    Upload,
    LogOut,
    Menu,
    X,
    Settings,
    MapPin,
    Globe,
    FileText,
    BookOpen
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export const Layout = () => {
    const { signOut, user } = useAuth();
    const { allowedSites, selectedSite, setSelectedSite, userRole } = useSiteContext();
    const navigate = useNavigate();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const handleSignOut = async () => {
        await signOut();
        navigate('/dang-nhap');
    };

    const navItems = [
        { name: 'Tổng quan', path: '/tong-quan', icon: <LayoutDashboard size={20} /> },
        { name: 'Thiết bị', path: '/thiet-bi', icon: <Wrench size={20} /> },
        { name: 'Quá hạn', path: '/qua-han', icon: <AlertTriangle size={20} /> },
        { name: 'Nhập dữ liệu', path: '/nhap-du-lieu', icon: <Upload size={20} /> },
        { name: 'Cài đặt cảnh báo', path: '/cai-dat-canh-bao', icon: <Settings size={20} /> },
    ];

    const declarationItems = [
        { name: 'Cổng dịch vụ công', path: '/khai-bao/cong-dich-vu-cong', icon: <Globe size={20} /> },
        { name: 'Biểu mẫu', path: '/khai-bao/bieu-mau', icon: <FileText size={20} /> },
        { name: 'TL tham khảo', path: '/khai-bao/tai-lieu-tham-khao', icon: <BookOpen size={20} /> },
    ];

    return (
        <div className="flex h-screen w-full bg-slate-50 overflow-hidden text-slate-900">
            {/* Mobile overlay */}
            {isMobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden transition-opacity"
                    onClick={() => setIsMobileMenuOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0 flex flex-col ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
            >
                <div className="flex items-center justify-between h-16 px-6 border-b border-slate-200">
                    <BrandLogo size={32} showText={true} />
                    <button
                        className="lg:hidden text-slate-500 hover:text-slate-700"
                        onClick={() => setIsMobileMenuOpen(false)}
                    >
                        <X size={24} />
                    </button>
                </div>

                <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={({ isActive }) =>
                                `flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-colors ${isActive
                                    ? 'bg-primary-50 text-primary-700'
                                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                }`
                            }
                        >
                            <span className="shrink-0">{item.icon}</span>
                            {item.name}
                        </NavLink>
                    ))}
                    <div className="pt-4 mt-4 border-t border-slate-200">
                        <p className="px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            Khai báo/Tài liệu
                        </p>
                        <div className="space-y-1">
                            {declarationItems.map((item) => (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className={({ isActive }) =>
                                        `flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-colors ${isActive
                                            ? 'bg-primary-50 text-primary-700'
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                        }`
                                    }
                                >
                                    <span className="shrink-0">{item.icon}</span>
                                    {item.name}
                                </NavLink>
                            ))}
                        </div>
                    </div>
                </nav>

                <div className="p-4 border-t border-slate-200">
                    <button
                        onClick={handleSignOut}
                        className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg font-medium text-red-600 hover:bg-red-50 transition-colors"
                    >
                        <LogOut size={20} />
                        Đăng xuất
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Topbar */}
                <header className="h-16 flex items-center justify-between px-4 sm:px-6 bg-white border-b border-slate-200 z-10 shrink-0">
                    <div className="flex items-center gap-4">
                        <button
                            className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                            onClick={() => setIsMobileMenuOpen(true)}
                        >
                            <Menu size={24} />
                        </button>

                        {/* Site Selector */}
                        <div className="hidden sm:flex items-center gap-2">
                            <span className="mr-2"><BrandLogo size={28} showText={false} /></span>
                            <MapPin size={20} className="text-slate-400" />
                            <select
                                value={selectedSite}
                                onChange={(e) => setSelectedSite(e.target.value)}
                                className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2"
                            >
                                {userRole && ['admin', 'hse'].includes(userRole) && (
                                    <option value="ALL">Tất cả nhà máy</option>
                                )}
                                {allowedSites.map(site => (
                                    <option key={site.id} value={site.id}>{site.name}</option>
                                ))}
                            </select>
                            {selectedSite !== 'ALL' && (
                                <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 whitespace-nowrap">
                                    Đang xem: {allowedSites.find(s => s.id === selectedSite)?.name || selectedSite}
                                </span>
                            )}
                            {selectedSite === 'ALL' && (
                                <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 whitespace-nowrap">
                                    Hiển thị tất cả
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="hidden sm:flex flex-col items-end">
                            <span className="text-sm font-medium text-slate-900">{user?.email || 'Người dùng'}</span>
                            <span className="text-xs text-slate-500">Quản trị viên</span>
                        </div>
                        <div className="w-9 h-9 flex items-center justify-center bg-primary-100 text-primary-700 rounded-full font-bold">
                            {user?.email?.charAt(0).toUpperCase() || 'U'}
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
                    <div className="mx-auto max-w-7xl">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
};
