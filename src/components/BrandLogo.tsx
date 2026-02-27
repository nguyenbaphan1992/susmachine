import React from 'react';
import logoHseRgm from '../assets/logo-hse-rgm.png';

interface BrandLogoProps {
    size?: number;
    showText?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 44, showText = true }) => {
    return (
        <div className="flex items-center gap-3">
            <img
                src={logoHseRgm}
                alt="HSE RGM Logo"
                className="rounded-lg object-contain"
                style={{ width: size, height: size }}
            />
            {showText && (
                <div className="flex flex-col">
                    <span className="text-primary-600 font-bold text-xl leading-tight">HSE RGM</span>
                    <span className="text-slate-500 text-xs font-medium">Quản lý Thiết bị & Máy móc</span>
                </div>
            )}
        </div>
    );
};
