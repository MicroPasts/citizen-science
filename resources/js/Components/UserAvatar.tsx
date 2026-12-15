import React, { useEffect, useState } from 'react';

interface UserAvatarProps {
    src?: string | null;
    name: string;
    size?: 'xs' | 'sm' | 'md' | 'lg';
    expandable?: boolean;
    className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
    xs: 'w-6 h-6 text-[11px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-12 h-12 text-sm',
    lg: 'w-16 h-16 text-xl',
};

export default function UserAvatar({
    src,
    name,
    size = 'sm',
    expandable = true,
    className = '',
}: UserAvatarProps) {
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const sizeCls = SIZE_CLASSES[size];
    const circleStyle: React.CSSProperties = { borderRadius: '9999px' };

    const content = src ? (
        <img
            src={src}
            alt={name}
            style={circleStyle}
            className={`${sizeCls} object-cover bg-white border border-slate-300 shrink-0 ${className}`}
        />
    ) : (
        <span
            style={circleStyle}
            className={`${sizeCls} bg-[#f59e0b] text-[#0f172b] font-bold flex items-center justify-center uppercase shrink-0 ${className}`}
        >
            {(name || '?').slice(0, 1)}
        </span>
    );

    if (!expandable || !src) {
        return content;
    }

    return (
        <>
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    setOpen(true);
                }}
                title={`View ${name} avatar`}
                style={circleStyle}
                className="inline-flex cursor-pointer hover:ring-2 hover:ring-[#f59e0b] transition focus:outline-none"
            >
                {content}
            </button>

            {open && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${name} avatar`}
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xs flex items-center justify-center p-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative flex flex-col items-center gap-4 max-w-sm w-full"
                    >
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            aria-label="Close avatar preview"
                            className="self-end px-3 py-1 text-xs font-bold uppercase tracking-wider bg-white/15 text-white hover:bg-white/25 border border-white/25 cursor-pointer transition"
                        >
                            Close ×
                        </button>
                        <img
                            src={src}
                            alt={name}
                            style={circleStyle}
                            className="w-64 h-64 sm:w-72 sm:h-72 object-cover bg-white border-4 border-white shadow-2xl"
                        />
                        <p className="text-sm font-semibold text-white tracking-wide">{name}</p>
                    </div>
                </div>
            )}
        </>
    );
}
