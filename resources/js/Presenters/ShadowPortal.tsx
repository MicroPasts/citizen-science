import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface Props {
    css: string;
    className?: string;
    children: React.ReactNode;
}

/**
 * Isolates third-party viewers that bundle their own Tailwind CSS inside a Shadow DOM
 * so their preflight/utility styles never leak into the host application.
 */
export default function ShadowPortal({ css, className = '', children }: Props) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const [mountNode, setMountNode] = useState<HTMLDivElement | null>(null);

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;

        const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
        shadow.innerHTML = '';

        const style = document.createElement('style');
        style.textContent = `:host { display: block; width: 100%; height: 100%; overflow: hidden; position: relative; }\n.shadow-root-inner { width: 100%; height: 100%; overflow: hidden; position: relative; }\n${css}`;
        shadow.appendChild(style);

        const inner = document.createElement('div');
        inner.className = 'shadow-root-inner';
        shadow.appendChild(inner);

        setMountNode(inner);
    }, [css]);

    return (
        <div
            ref={hostRef}
            className={`relative overflow-hidden ${className}`}
            style={{ contain: 'layout style size' }}
        >
            {mountNode ? createPortal(children, mountNode) : null}
        </div>
    );
}
