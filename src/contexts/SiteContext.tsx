import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';

export type Site = { id: string; name: string };

type SiteContextType = {
    allowedSites: Site[];
    selectedSite: string;
    setSelectedSite: (site: string) => void;
    isLoadingSites: boolean;
    userRole: string | null;
};

const SiteContext = createContext<SiteContextType>({
    allowedSites: [],
    selectedSite: '',
    setSelectedSite: () => { },
    isLoadingSites: true,
    userRole: null,
});

export const SiteProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuth();
    const [allowedSites, setAllowedSites] = useState<Site[]>([]);
    const [selectedSite, setSelectedSite] = useState<string>('');
    const [isLoadingSites, setIsLoadingSites] = useState(true);
    const [userRole, setUserRole] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        if (!user) {
            setAllowedSites([]);
            if (isMounted) setIsLoadingSites(false);
            if (isMounted) setUserRole(null);
            return;
        }

        const fetchSites = async () => {
            try {
                // 1. Lấy profile để biết role và fallback site
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('site_id, role')
                    .eq('id', user.id)
                    .single();

                if (!profile) {
                    if (isMounted) setIsLoadingSites(false);
                    return;
                }

                if (isMounted) setUserRole(profile.role);

                const isAdminOrHse = ['admin', 'hse'].includes(profile.role);

                // 2. Fetch danh sách sites
                let sites: Site[] = [];

                if (isAdminOrHse) {
                    const { data: allSites } = await supabase.from('sites').select('id, name').order('id');
                    sites = allSites || [];
                } else {
                    const { data: profileSites } = await supabase
                        .from('profile_sites')
                        .select('site_id, is_default, sites!inner(id, name)')
                        .eq('profile_id', user.id);

                    if (profileSites && profileSites.length > 0) {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        sites = profileSites.map((ps: any) => ps.sites);
                    } else {
                        // Fallback
                        const { data: fallbackSite } = await supabase
                            .from('sites')
                            .select('id, name')
                            .eq('id', profile.site_id)
                            .single();
                        if (fallbackSite) sites = [fallbackSite];
                    }
                }

                if (!isMounted) return;
                setAllowedSites(sites);

                // 3. Khôi phục lựa chọn từ localStorage
                const saved = localStorage.getItem('selected_site');

                if (isAdminOrHse) {
                    // admin/hse can select 'ALL'
                    if (saved === 'ALL' || sites.find(s => s.id === saved)) {
                        setSelectedSite(saved || 'ALL');
                    } else {
                        setSelectedSite('ALL');
                        localStorage.setItem('selected_site', 'ALL');
                    }
                } else {
                    // regular users cannot select 'ALL'
                    if (saved && saved !== 'ALL' && sites.find(s => s.id === saved)) {
                        setSelectedSite(saved);
                    } else if (sites.length > 0) {
                        setSelectedSite(sites[0].id);
                        localStorage.setItem('selected_site', sites[0].id);
                    }
                }
            } catch (error) {
                console.error('Lỗi khi tải danh sách nhà máy:', error);
            } finally {
                if (isMounted) setIsLoadingSites(false);
            }
        };

        fetchSites();

        return () => {
            isMounted = false;
        };
    }, [user]);

    const handleSetSelectedSite = (site: string) => {
        setSelectedSite(site);
        localStorage.setItem('selected_site', site);
    };

    return (
        <SiteContext.Provider value={{ allowedSites, selectedSite, setSelectedSite: handleSetSelectedSite, isLoadingSites, userRole }}>
            {children}
        </SiteContext.Provider>
    );
};

export const useSiteContext = () => useContext(SiteContext);
