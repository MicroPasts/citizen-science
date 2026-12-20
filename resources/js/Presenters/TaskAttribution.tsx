import React from 'react';

export default function TaskAttribution({ info }: { info: unknown }) {
    if (!info || typeof info !== 'object' || !('provider' in info) || info.provider !== 'science_museum') return null;

    const data = info as Record<string, unknown>;
    const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
    const details = [...new Set([
        text(data.title), text(data.image_creator), text(data.date),
        text(data.image_copyright), text(data.credit_line),
    ].filter(Boolean))];
    const source = text(data.source_uri);
    const licenceUrl = text(data.license_url);

    return (
        <p className="text-xs text-slate-600">
            {details.join(' · ')}{' '}
            {/^https:\/\/creativecommons\.org\/(?:licenses\/(?:by|by-sa|by-nc|by-nc-sa)\/(?:3\.0|4\.0)\/|publicdomain\/zero\/1\.0\/)$/.test(licenceUrl)
                ? <a className="underline" href={licenceUrl} target="_blank" rel="noreferrer">{text(data.license)}</a>
                : text(data.license)}
            {' · '}
            {/^https:\/\/collection\.sciencemuseumgroup\.org\.uk\/objects\/co\d+(?:\/[^?#]*)?$/.test(source)
                ? <a className="underline" href={source} target="_blank" rel="noreferrer">Science Museum Group source</a>
                : 'Science Museum Group'}
        </p>
    );
}
