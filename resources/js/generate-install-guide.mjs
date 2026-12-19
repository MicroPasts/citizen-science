import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { marked } from 'marked';

const pages = [
    { heading: 'Quick Start (Docker)', file: 'index.html', label: 'Quick start' },
    { heading: 'Production Deployment', file: 'production.html', label: 'Production' },
    { heading: 'Linux Webserver Setup (Nginx + PHP 8.4-FPM)', file: 'linux.html', label: 'Linux server' },
    { heading: 'Updating Code on a Deployed Server', file: 'updating.html', label: 'Updating' },
];

const repository = 'https://github.com/MicroPasts/citizen-science';

function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
}

function headingSlug(text) {
    return text.toLowerCase()
        .replace(/<[^>]*>/g, '')
        .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
        .replace(/ /g, '-');
}

function linkTarget(href, anchors) {
    if (href.startsWith('#')) {
        const page = anchors.get(href.slice(1));
        return page ? `/install-guide/${page}${href}` : `${repository}/blob/main/README.md${href}`;
    }

    if (/^(?:[a-z][a-z\d+.-]*:|\/)/i.test(href)) {
        return href;
    }

    const type = href.endsWith('/') ? 'tree' : 'blob';
    return `${repository}/${type}/main/${href.replace(/^\.\//, '')}`;
}

export function generateInstallGuide(markdown) {
    const tokens = marked.lexer(markdown);
    const sections = new Map();
    const slugCounts = new Map();
    const anchors = new Map();
    let currentPage;

    for (const token of tokens) {
        if (token.type === 'heading') {
            const base = headingSlug(token.text);
            const count = slugCounts.get(base) ?? 0;
            slugCounts.set(base, count + 1);
            token.guideId = count ? `${base}-${count}` : base;

            if (token.depth <= 2) {
                currentPage = token.depth === 2 ? pages.find((page) => page.heading === token.text) : undefined;
                if (currentPage) {
                    if (sections.has(currentPage.file)) {
                        throw new Error(`Duplicate README section: ${currentPage.heading}`);
                    }
                    sections.set(currentPage.file, []);
                }
            }
            if (currentPage) {
                anchors.set(token.guideId, currentPage.file);
            }
        }
        if (currentPage) {
            sections.get(currentPage.file).push(token);
        }
    }

    for (const page of pages) {
        if (!sections.has(page.file)) {
            throw new Error(`Missing README section: ${page.heading}`);
        }
    }

    const renderer = new marked.Renderer();
    const renderLink = renderer.link;
    renderer.heading = function (token) {
        const depth = Math.max(1, token.depth - 1);
        return `<h${depth} id="${escapeHtml(token.guideId)}">${this.parser.parseInline(token.tokens)}</h${depth}>\n`;
    };
    renderer.link = function (token) {
        return renderLink.call(this, { ...token, href: linkTarget(token.href, anchors) });
    };

    return new Map(pages.map((page) => {
        const section = sections.get(page.file);
        const navigation = pages.map((item) => (
            `<a href="/install-guide/${item.file}"${item.file === page.file ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`
        )).join('');
        const contents = section
            .filter((token) => token.type === 'heading' && token.depth === 3)
            .map((token) => `<li><a href="#${escapeHtml(token.guideId)}">${escapeHtml(token.text.replace(/`/g, ''))}</a></li>`)
            .join('');
        const article = marked.parser(section, { renderer });
        const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="MicroPasts installation and deployment guide.">
<title>${escapeHtml(page.heading)} | MicroPasts installation guide</title>
<style>
:root{font-family:system-ui,-apple-system,sans-serif;color:#202b30;background:#f5f7f6;line-height:1.6}
*{box-sizing:border-box}body{margin:0}a{color:#075b69}a:hover{text-decoration-thickness:2px}
header{background:#123a42;color:#fff;padding:1.5rem max(1.5rem,calc((100% - 76rem)/2))}
header a{color:inherit}header p{margin:0;font-size:.9rem}header strong{font-size:1.35rem}
nav{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1rem}nav a{padding:.35rem .7rem;border-radius:.25rem}
nav a[aria-current]{background:#fff;color:#123a42;font-weight:700}
main{max-width:76rem;margin:auto;padding:2rem 1.5rem 4rem;display:grid;grid-template-columns:minmax(0,1fr) 15rem;gap:3rem}
article{min-width:0}h1,h2,h3,h4{line-height:1.25;scroll-margin-top:1rem}h1{font-size:2rem}h2{margin-top:2rem}
aside{border-left:1px solid #c9d6d3;padding-left:1.25rem}aside ul{padding-left:1.2rem}
pre{background:#1b2b30;color:#f5f7f6;overflow:auto;padding:1rem;border-radius:.35rem}
code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.9em}
:not(pre)>code{background:#e5ecea;padding:.1rem .25rem;border-radius:.2rem}
table{display:block;max-width:100%;overflow-x:auto;border-collapse:collapse}
th,td{border:1px solid #c9d6d3;padding:.5rem;text-align:left;vertical-align:top}
blockquote{border-left:.25rem solid #44818a;margin-left:0;padding-left:1rem}
@media(max-width:800px){main{display:block}aside{border-left:0;border-top:1px solid #c9d6d3;margin-top:2rem;padding:1rem 0}}
</style>
</head>
<body>
<header><p><a href="/">MicroPasts CitSci</a></p><strong>Installation guide</strong><nav aria-label="Guide sections">${navigation}</nav></header>
<main><article>${article}</article>${contents ? `<aside><strong>On this page</strong><ul>${contents}</ul></aside>` : ''}</main>
</body>
</html>
`;
        return [page.file, html];
    }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const output = resolve(root, 'public/install-guide');
    const guide = generateInstallGuide(readFileSync(resolve(root, 'README.md'), 'utf8'));
    mkdirSync(output, { recursive: true });
    for (const [file, html] of guide) {
        writeFileSync(resolve(output, file), html);
    }
    console.log(`Generated ${guide.size} installation guide pages in ${output}`);
}
