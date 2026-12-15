import React from 'react';

export interface PartnerLogo {
    name: string;
    src: string;
    href?: string;
}

export interface PartnersConfig {
    heading?: string;
    logos: PartnerLogo[];
}

export default function PartnerStrip({ partners }: { partners?: PartnersConfig | null }) {
    if (!partners || !partners.logos || partners.logos.length === 0) {
        return null;
    }

    return (
        <section className="bg-white border-t border-slate-200 py-14 px-6">
            <div className="max-w-5xl mx-auto space-y-10">
                {partners.heading && (
                    <h2 className="text-2xl sm:text-3xl font-bold text-center text-[#f59e0b] tracking-tight">
                        {partners.heading}
                    </h2>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-8 items-center justify-items-center">
                    {partners.logos.map((logo) => {
                        const img = (
                            <img
                                src={logo.src}
                                alt={logo.name}
                                title={logo.name}
                                className="max-h-14 w-auto object-contain rounded-none grayscale opacity-80 hover:grayscale-0 hover:opacity-100 transition duration-200"
                            />
                        );
                        return logo.href ? (
                            <a
                                key={logo.name}
                                href={logo.href}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-center p-2"
                            >
                                {img}
                            </a>
                        ) : (
                            <div key={logo.name} className="flex items-center justify-center p-2">
                                {img}
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
