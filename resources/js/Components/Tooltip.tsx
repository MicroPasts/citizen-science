import React, { useId, useState } from 'react';

interface TooltipProps {
    content: string;
    children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
    position?: 'top' | 'bottom';
    className?: string;
}

/**
 * Accessible WAI-ARIA Tooltip (WCAG 1.4.13 / 2.1.1):
 * - Opens on pointer hover and keyboard focus.
 * - Remains open while pointer is over trigger or tooltip (hoverable).
 * - Dismisses on Escape without moving focus away from trigger.
 * - Linked to trigger via aria-describedby.
 */
export default function Tooltip({
    content,
    children,
    position = 'top',
    className = '',
}: TooltipProps) {
    const tooltipId = useId();
    const [open, setOpen] = useState(false);

    const existingDescribedBy = children.props['aria-describedby'];
    const describedBy = open
        ? [existingDescribedBy, tooltipId].filter(Boolean).join(' ')
        : existingDescribedBy;

    const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Escape' && open) {
            e.stopPropagation();
            setOpen(false);
        }
        children.props.onKeyDown?.(e);
    };

    const trigger = React.cloneElement(children, {
        'aria-describedby': describedBy || undefined,
        onFocus: (e: React.FocusEvent<HTMLElement>) => {
            setOpen(true);
            children.props.onFocus?.(e);
        },
        onBlur: (e: React.FocusEvent<HTMLElement>) => {
            setOpen(false);
            children.props.onBlur?.(e);
        },
        onKeyDown: handleKeyDown,
    });

    const posClass =
        position === 'bottom'
            ? 'top-full left-1/2 -translate-x-1/2 mt-1.5'
            : 'bottom-full left-1/2 -translate-x-1/2 mb-1.5';

    return (
        <span
            className={`relative inline-flex ${className}`}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
        >
            {trigger}
            {open && (
                <span
                    id={tooltipId}
                    role="tooltip"
                    className={`pointer-events-auto absolute z-50 whitespace-nowrap px-2 py-1 text-[11px] font-medium bg-[#0f172a] text-white border border-white/20 shadow-md ${posClass}`}
                >
                    {content}
                </span>
            )}
        </span>
    );
}
