import React from 'react';

interface Props {
    label: string;
    taskId: number;
    done: number;
    total: number;
}

/**
 * Graphical SVG radial progress ring + linear bar with exact task count.
 */
export default function TaskProgressIndicator({ label, taskId, done, total }: Props) {
    const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
    const radius = 18;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (pct / 100) * circumference;

    return (
        <div className="p-4 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
                {/* Circular SVG Progress Ring */}
                <svg
                    width="46"
                    height="46"
                    viewBox="0 0 46 46"
                    className="shrink-0"
                    aria-label={`${pct}% complete`}
                >
                    <circle
                        cx="23"
                        cy="23"
                        r={radius}
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth="4"
                    />
                    <circle
                        cx="23"
                        cy="23"
                        r={radius}
                        fill="none"
                        stroke={pct >= 100 ? '#15803d' : '#2c1f6d'}
                        strokeWidth="4"
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        strokeLinecap="butt"
                        transform="rotate(-90 23 23)"
                        style={{ transition: 'stroke-dashoffset 300ms ease' }}
                    />
                    <text
                        x="23"
                        y="26.5"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#192036"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                        {pct}%
                    </text>
                </svg>

                <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        {label}
                    </div>
                    <div className="text-sm font-bold text-[#192036]">
                        Task #{taskId}
                    </div>
                </div>
            </div>

            {/* Linear SVG Progress Bar + Count */}
            <div className="flex-1 min-w-[180px] max-w-xs space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-500 uppercase tracking-wider font-sans font-semibold text-[11px]">
                        Your Progress
                    </span>
                    <span className="font-bold text-[#192036]">
                        {done} / {total} tasks
                    </span>
                </div>
                <svg
                    width="100%"
                    height="8"
                    viewBox="0 0 200 8"
                    preserveAspectRatio="none"
                    className="block w-full"
                    role="progressbar"
                    aria-valuenow={done}
                    aria-valuemin={0}
                    aria-valuemax={total}
                >
                    <rect x="0" y="0" width="200" height="8" fill="#e2e8f0" />
                    <rect
                        x="0"
                        y="0"
                        width={Math.max(pct > 0 ? 4 : 0, (pct / 100) * 200)}
                        height="8"
                        fill={pct >= 100 ? '#15803d' : '#f59e0b'}
                        style={{ transition: 'width 300ms ease' }}
                    />
                </svg>
            </div>
        </div>
    );
}
