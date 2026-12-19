import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { generateInstallGuide } from '../resources/js/generate-install-guide.mjs';

const readme = `# Example

## Unrelated
Do not include this text.

## Quick Start (Docker)
First instructions.

### Setup & Configuration
See [deployment](#production-deployment) and [the example](.env.production.example).

\`\`\`bash
## This is not a section
echo "<safe>"
\`\`\`

## Production Deployment
Deploy safely.

### Shared Storage
Keep files.

## Linux Webserver Setup (Nginx + PHP 8.4-FPM)
Linux instructions.

## Updating Code on a Deployed Server
See [storage](#shared-storage).
`;

test('builds standalone pages from installation sections and preserves Markdown', () => {
    const guide = generateInstallGuide(readme);
    assert.deepEqual([...guide.keys()], ['index.html', 'production.html', 'linux.html', 'updating.html']);
    const quickStart = guide.get('index.html');
    assert.match(quickStart, /<h1 id="quick-start-docker">Quick Start \(Docker\)<\/h1>/);
    assert.match(quickStart, /<h2 id="setup--configuration">Setup &amp; Configuration<\/h2>/);
    assert.match(quickStart, /href="\/install-guide\/production\.html#production-deployment"/);
    assert.match(quickStart, /href="https:\/\/github\.com\/MicroPasts\/citizen-science\/blob\/main\/\.env\.production\.example"/);
    assert.match(quickStart, /## This is not a section/);
    assert.match(quickStart, /echo &quot;&lt;safe&gt;&quot;/);
    assert.doesNotMatch(quickStart, /Do not include this text/);
    assert.match(guide.get('updating.html'), /href="\/install-guide\/production\.html#shared-storage"/);
});

test('regenerates content from the input and rejects missing or duplicate sections', () => {
    const changed = generateInstallGuide(readme.replace('Deploy safely.', 'Deploy with a backup.'));
    assert.match(changed.get('production.html'), /Deploy with a backup/);
    assert.throws(() => generateInstallGuide(readme.replace('## Production Deployment', '## Deployment')), /Missing README section/);
    assert.throws(() => generateInstallGuide(`${readme}\n## Production Deployment\nAgain.`), /Duplicate README section/);
});

test('generates the current README including its deployment migration guide', () => {
    const guide = generateInstallGuide(readFileSync(new URL('../README.md', import.meta.url), 'utf8'));
    assert.match(guide.get('production.html'), /id="migrating-an-existing-production-installation-to-persistent-storage"/);
    assert.match(guide.get('updating.html'), /href="\/install-guide\/production\.html#production-deployment"/);

    for (const [file, html] of guide) {
        for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
            if ((!href.startsWith('#') && !href.startsWith('/install-guide/')) || href === '/install-guide/') continue;
            const [target, fragment] = href.split('#');
            const destination = guide.get(target.replace('/install-guide/', '') || file);
            assert.ok(destination, `Missing guide page for ${href}`);
            if (fragment) assert.ok(destination.includes(`id="${fragment}"`), `Missing guide anchor for ${href}`);
        }
    }
});
