import React from 'react';
import { Head, usePage } from '@inertiajs/react';

interface Metadata {
    title: string;
    description: string;
    image: string;
    url: string | null;
    siteName: string;
}

export default function PageHead() {
    const { seo } = usePage<{ seo: Metadata }>().props;

    return (
        <Head>
            <title>{seo.title}</title>
            <meta head-key="description" name="description" content={seo.description} />
            {seo.url && <link head-key="canonical" rel="canonical" href={seo.url} />}
            <meta head-key="og:title" property="og:title" content={seo.title} />
            <meta head-key="og:description" property="og:description" content={seo.description} />
            <meta head-key="og:type" property="og:type" content="website" />
            <meta head-key="og:site_name" property="og:site_name" content={seo.siteName} />
            {seo.url && <meta head-key="og:url" property="og:url" content={seo.url} />}
            <meta head-key="og:image" property="og:image" content={seo.image} />
            <meta head-key="twitter:card" name="twitter:card" content="summary_large_image" />
            <meta head-key="twitter:title" name="twitter:title" content={seo.title} />
            <meta head-key="twitter:description" name="twitter:description" content={seo.description} />
            <meta head-key="twitter:image" name="twitter:image" content={seo.image} />
        </Head>
    );
}
