import React from 'react';

export default function BadgeIcon({ icon, name, className = 'w-16 h-16 object-contain' }: {
    icon: string | null;
    name: string;
    className?: string;
}) {
    if (!icon) return null;

    if ((icon.startsWith('/') && !icon.startsWith('//')) || /^https?:\/\//i.test(icon)) {
        return <img src={icon} alt={name} className={className} />;
    }

    return <span className="text-3xl" aria-label={name}>{icon}</span>;
}
