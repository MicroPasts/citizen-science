import React, { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { inputClass, primaryBtnClass } from './types';
import NhleImportForm from './NhleImportForm';

type ImportTab =
    | 'museum'
    | 'nhle'
    | 'iiif'
    | 'change_discovery'
    | 'linked_art'
    | 'flickr'
    | 'csv'
    | 'json'
    | 'google'
    | 'url_list'
    | 'api';

const IMPORT_TABS: readonly [ImportTab, string][] = [
    ['museum', 'Museum APIs'],
    ['nhle', 'Historic England NHLE'],
    ['iiif', 'IIIF Manifest'],
    ['change_discovery', 'IIIF Discovery'],
    ['linked_art', 'Linked Art'],
    ['flickr', 'Flickr / Commons'],
    ['csv', 'CSV'],
    ['json', 'JSON'],
    ['google', 'Google Docs / Sheets'],
    ['url_list', 'URL List'],
    ['api', 'REST API'],
];

export default function ImportSection({ shortName }: { shortName: string }) {
    const [importTab, setImportTab] = useState<ImportTab>('museum');

    return (
        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold tracking-tight">Import Tasks</h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                        All imports run asynchronously in the background queue.
                    </p>
                </div>
                <Link
                    href="/docs"
                    className="px-3.5 py-2 border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 transition"
                >
                    Field Mapping &amp; Sample Templates →
                </Link>
            </div>

            <div className="flex flex-wrap gap-1.5 bg-[#fafbf9] p-2 border border-slate-200 text-xs">
                {IMPORT_TABS.map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setImportTab(key)}
                        className={`px-3 py-1.5 font-semibold cursor-pointer transition border ${
                            importTab === key
                                ? 'bg-[#192036] text-[#fcbb00] border-[#192036]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-[#2c1f6d] hover:text-[#2c1f6d]'
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {importTab === 'museum' && <MuseumImportForm shortName={shortName} />}
            {importTab === 'nhle' && <NhleImportForm shortName={shortName} />}
            {importTab === 'change_discovery' && <ChangeDiscoveryImportForm shortName={shortName} />}
            {importTab === 'flickr' && <FlickrImportForm shortName={shortName} />}
            {importTab === 'csv' && <CsvImportForm shortName={shortName} />}
            {importTab === 'json' && <JsonImportForm shortName={shortName} />}
            {importTab === 'google' && <GoogleImportForm shortName={shortName} />}
            {importTab === 'iiif' && <IiifImportForm shortName={shortName} />}
            {importTab === 'linked_art' && <LinkedArtImportForm shortName={shortName} />}
            {importTab === 'url_list' && <UrlListImportForm shortName={shortName} />}
            {importTab === 'api' && <ApiImportForm shortName={shortName} />}
        </section>
    );
}

function MuseumImportForm({ shortName }: { shortName: string }) {
    const museumForm = useForm({
        provider: 'vna' as 'vna' | 'aic' | 'cleveland' | 'rijksmuseum' | 'smithsonian' | 'europeana',
        query: '',
        limit: 25,
        api_key: '',
        question: '',
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                museumForm.post(`/projects/${shortName}/import/museum-api`);
            }}
            className="space-y-4 max-w-xl"
        >
            <div className="grid sm:grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-semibold mb-1.5">Museum Provider</label>
                    <select
                        value={museumForm.data.provider}
                        onChange={(e) =>
                            museumForm.setData(
                                'provider',
                                e.target.value as typeof museumForm.data.provider
                            )
                        }
                        className={inputClass}
                    >
                        <option value="vna">V&amp;A (No key needed)</option>
                        <option value="aic">Art Institute of Chicago (No key)</option>
                        <option value="cleveland">Cleveland Museum of Art (No key)</option>
                        <option value="rijksmuseum">Rijksmuseum (API key)</option>
                        <option value="smithsonian">Smithsonian Open Access (API key)</option>
                        <option value="europeana">Europeana (API key)</option>
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-semibold mb-1.5">Max Items</label>
                    <input
                        type="number"
                        min={1}
                        max={100}
                        value={museumForm.data.limit}
                        onChange={(e) => museumForm.setData('limit', Number(e.target.value))}
                        className={inputClass}
                    />
                </div>
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">Search Query</label>
                <input
                    type="text"
                    value={museumForm.data.query}
                    onChange={(e) => museumForm.setData('query', e.target.value)}
                    placeholder="e.g. Bronze Age axe, Roman coin, Petra"
                    className={inputClass}
                    required
                />
            </div>
            {['rijksmuseum', 'smithsonian', 'europeana'].includes(museumForm.data.provider) && (
                <div>
                    <label className="block text-sm font-semibold mb-1.5">API Key</label>
                    <input
                        type="password"
                        value={museumForm.data.api_key}
                        onChange={(e) => museumForm.setData('api_key', e.target.value)}
                        placeholder="Optional if set in server .env"
                        className={inputClass}
                    />
                </div>
            )}
            <button type="submit" disabled={museumForm.processing} className={primaryBtnClass}>
                {museumForm.processing ? 'Queuing…' : 'Queue Museum API Sync'}
            </button>
        </form>
    );
}

function ChangeDiscoveryImportForm({ shortName }: { shortName: string }) {
    const discoveryForm = useForm({
        stream_url: '',
        max_manifests: 10,
        question: '',
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                discoveryForm.post(`/projects/${shortName}/import/change-discovery`);
            }}
            className="space-y-4 max-w-xl"
        >
            <div>
                <label className="block text-sm font-semibold mb-1.5">
                    IIIF Change Discovery Stream URL
                </label>
                <input
                    type="url"
                    value={discoveryForm.data.stream_url}
                    onChange={(e) => discoveryForm.setData('stream_url', e.target.value)}
                    placeholder="https://example.org/activity/all"
                    className={inputClass}
                    required
                />
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">Max Manifests to Harvest</label>
                <input
                    type="number"
                    min={1}
                    max={50}
                    value={discoveryForm.data.max_manifests}
                    onChange={(e) => discoveryForm.setData('max_manifests', Number(e.target.value))}
                    className={inputClass}
                />
            </div>
            <button type="submit" disabled={discoveryForm.processing} className={primaryBtnClass}>
                {discoveryForm.processing ? 'Queuing…' : 'Queue Discovery Sync'}
            </button>
        </form>
    );
}

function FlickrImportForm({ shortName }: { shortName: string }) {
    const flickrForm = useForm({
        api_key: '',
        album_url: '',
        commons_query: '',
        limit: 50,
        question: '',
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                flickrForm.post(`/projects/${shortName}/import/flickr`, {
                    preserveScroll: true,
                });
            }}
            className="space-y-4 max-w-xl"
        >
            <p className="text-xs text-slate-600">
                Import photos from a <strong>Flickr Album / Photoset</strong> or search <strong>Flickr Commons</strong> institutions. Provide your personal Flickr API key below (never stored in the database; falls back to <code>FLICKR_API_KEY</code> in <code>.env</code> if configured).
            </p>
            <div>
                <label className="block text-sm font-semibold mb-1.5">Your Flickr API Key</label>
                <input
                    type="password"
                    value={flickrForm.data.api_key}
                    onChange={(e) => flickrForm.setData('api_key', e.target.value)}
                    placeholder="Paste your personal Flickr API key (optional if server key is set)"
                    className={inputClass}
                />
                {flickrForm.errors.api_key && (
                    <p className="text-xs text-red-600 mt-1">{flickrForm.errors.api_key}</p>
                )}
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">
                    Flickr Album / Photoset URL (or ID)
                </label>
                <input
                    type="text"
                    value={flickrForm.data.album_url}
                    onChange={(e) => flickrForm.setData('album_url', e.target.value)}
                    placeholder="https://www.flickr.com/photos/britishlibrary/albums/72157638589589015"
                    className={inputClass}
                />
                {flickrForm.errors.album_url && (
                    <p className="text-xs text-red-600 mt-1">{flickrForm.errors.album_url}</p>
                )}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
                <div>
                    <label className="block text-sm font-semibold mb-1.5">
                        Or Flickr Commons Search Query
                    </label>
                    <input
                        type="text"
                        value={flickrForm.data.commons_query}
                        onChange={(e) => flickrForm.setData('commons_query', e.target.value)}
                        placeholder="e.g. archaeology, roman coin, herbarium"
                        className={inputClass}
                    />
                </div>
                <div>
                    <label className="block text-sm font-semibold mb-1.5">Max Photos (1–250)</label>
                    <input
                        type="number"
                        min={1}
                        max={250}
                        value={flickrForm.data.limit}
                        onChange={(e) => flickrForm.setData('limit', Number(e.target.value))}
                        className={inputClass}
                    />
                </div>
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">Optional Question Prompt</label>
                <input
                    type="text"
                    value={flickrForm.data.question}
                    onChange={(e) => flickrForm.setData('question', e.target.value)}
                    placeholder="Describe or tag this archival photograph"
                    className={inputClass}
                />
            </div>
            <button type="submit" disabled={flickrForm.processing} className={primaryBtnClass}>
                {flickrForm.processing ? 'Queuing…' : 'Queue Flickr / Commons Import'}
            </button>
        </form>
    );
}

function CsvImportForm({ shortName }: { shortName: string }) {
    const csvForm = useForm<{ file: File | null; n_answers: string }>({ file: null, n_answers: '' });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                csvForm.post(`/projects/${shortName}/import/csv`, { forceFormData: true });
            }}
            className="space-y-4 max-w-xl"
        >
            <label className="block p-6 rounded-xl border-2 border-dashed border-slate-200 hover:border-[var(--theme-accent)]/50 bg-slate-50/70 text-center cursor-pointer transition">
                <span className="block text-sm font-semibold mb-1">
                    {csvForm.data.file ? csvForm.data.file.name : 'Choose a CSV file'}
                </span>
                <span className="block text-xs text-slate-500">
                    First row should contain column headers (e.g. question, image_url)
                </span>
                <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => csvForm.setData('file', e.target.files?.[0] ?? null)}
                    required
                />
            </label>
            <button type="submit" disabled={csvForm.processing} className={primaryBtnClass}>
                {csvForm.processing ? 'Uploading…' : 'Queue CSV Import'}
            </button>
        </form>
    );
}

function JsonImportForm({ shortName }: { shortName: string }) {
    const jsonForm = useForm<{ file: File | null; n_answers: string }>({ file: null, n_answers: '' });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                jsonForm.post(`/projects/${shortName}/import/json`, { forceFormData: true });
            }}
            className="space-y-4 max-w-xl"
        >
            <label className="block p-6 rounded-xl border-2 border-dashed border-slate-200 hover:border-[var(--theme-accent)]/50 bg-slate-50/70 text-center cursor-pointer transition">
                <span className="block text-sm font-semibold mb-1">
                    {jsonForm.data.file ? jsonForm.data.file.name : 'Choose a JSON file'}
                </span>
                <span className="block text-xs text-slate-500">Expects a JSON array of task objects</span>
                <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => jsonForm.setData('file', e.target.files?.[0] ?? null)}
                    required
                />
            </label>
            <button type="submit" disabled={jsonForm.processing} className={primaryBtnClass}>
                {jsonForm.processing ? 'Uploading…' : 'Queue JSON Import'}
            </button>
        </form>
    );
}

function GoogleImportForm({ shortName }: { shortName: string }) {
    const googleForm = useForm({
        source_type: 'sheet' as 'sheet' | 'doc',
        document_id: '',
        gid: '',
        access_token: '',
        n_answers: '',
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                googleForm.post(`/projects/${shortName}/import/google`);
            }}
            className="space-y-4 max-w-xl"
        >
            <div>
                <label className="block text-sm font-semibold mb-1.5">Source Type</label>
                <select
                    value={googleForm.data.source_type}
                    onChange={(e) =>
                        googleForm.setData('source_type', e.target.value as 'sheet' | 'doc')
                    }
                    className={inputClass}
                >
                    <option value="sheet">Google Sheet</option>
                    <option value="doc">Google Doc</option>
                </select>
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">
                    Google Document / Sheet ID
                </label>
                <input
                    type="text"
                    value={googleForm.data.document_id}
                    onChange={(e) => googleForm.setData('document_id', e.target.value)}
                    placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                    className={inputClass}
                    required
                />
            </div>
            {googleForm.data.source_type === 'sheet' && (
                <div>
                    <label className="block text-sm font-semibold mb-1.5">
                        Sheet Tab GID (optional)
                    </label>
                    <input
                        type="text"
                        value={googleForm.data.gid}
                        onChange={(e) => googleForm.setData('gid', e.target.value)}
                        placeholder="0"
                        className={inputClass}
                    />
                </div>
            )}
            <button type="submit" disabled={googleForm.processing} className={primaryBtnClass}>
                {googleForm.processing ? 'Queuing…' : 'Queue Google Import'}
            </button>
        </form>
    );
}

function IiifImportForm({ shortName }: { shortName: string }) {
    const iiifForm = useForm({ manifest_url: '', question: '' });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                iiifForm.post(`/projects/${shortName}/import/iiif`);
            }}
            className="space-y-4 max-w-xl"
        >
            <div>
                <label className="block text-sm font-semibold mb-1.5">
                    IIIF Manifest URL (v2 or v3)
                </label>
                <input
                    type="url"
                    value={iiifForm.data.manifest_url}
                    onChange={(e) => iiifForm.setData('manifest_url', e.target.value)}
                    placeholder="https://iiif.io/api/cookbook/recipe/0001-mvm-image/manifest.json"
                    className={inputClass}
                    required
                />
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">
                    Default Question (optional)
                </label>
                <input
                    type="text"
                    value={iiifForm.data.question}
                    onChange={(e) => iiifForm.setData('question', e.target.value)}
                    placeholder="Annotate or classify this canvas"
                    className={inputClass}
                />
            </div>
            <button type="submit" disabled={iiifForm.processing} className={primaryBtnClass}>
                {iiifForm.processing ? 'Queuing…' : 'Queue IIIF Import'}
            </button>
        </form>
    );
}

function LinkedArtImportForm({ shortName }: { shortName: string }) {
    const linkedArtForm = useForm<{ url: string; files: File[]; question: string }>({
        url: '',
        files: [],
        question: '',
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                linkedArtForm.post(`/projects/${shortName}/import/linked-art`, {
                    forceFormData: true,
                });
            }}
            className="space-y-4 max-w-xl"
        >
            <div>
                <label className="block text-sm font-semibold mb-1.5">
                    Linked Art JSON-LD URL (Set or Object)
                </label>
                <input
                    type="url"
                    value={linkedArtForm.data.url}
                    onChange={(e) => linkedArtForm.setData('url', e.target.value)}
                    placeholder="https://linked.art/example/object/0.json"
                    className={inputClass}
                />
            </div>
            <label className="block p-6 rounded-xl border-2 border-dashed border-slate-200 hover:border-[var(--theme-accent)]/50 bg-slate-50/70 text-center cursor-pointer transition">
                <span className="block text-sm font-semibold mb-1">
                    {linkedArtForm.data.files.length > 0
                        ? `${linkedArtForm.data.files.length} Linked Art file(s) selected`
                        : 'Or batch upload Linked Art JSON-LD files'}
                </span>
                <span className="block text-xs text-slate-500">
                    Select one or multiple .json / .jsonld files
                </span>
                <input
                    type="file"
                    multiple
                    accept=".json,.jsonld,application/json"
                    className="hidden"
                    onChange={(e) =>
                        linkedArtForm.setData('files', Array.from(e.target.files ?? []))
                    }
                />
            </label>
            <button type="submit" disabled={linkedArtForm.processing} className={primaryBtnClass}>
                {linkedArtForm.processing ? 'Queuing…' : 'Queue Linked Art Import'}
            </button>
        </form>
    );
}

function UrlListImportForm({ shortName }: { shortName: string }) {
    const urlListForm = useForm({ urls: '', question: '' });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                urlListForm.post(`/projects/${shortName}/import/url-list`);
            }}
            className="space-y-4 max-w-xl"
        >
            <div>
                <label className="block text-sm font-semibold mb-1.5">
                    Image URLs (one per line)
                </label>
                <textarea
                    rows={5}
                    value={urlListForm.data.urls}
                    onChange={(e) => urlListForm.setData('urls', e.target.value)}
                    placeholder={'https://example.org/item-1.jpg\nhttps://example.org/item-2.jpg'}
                    className={`${inputClass} font-mono text-xs`}
                    required
                />
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">
                    Default Question (optional)
                </label>
                <input
                    type="text"
                    value={urlListForm.data.question}
                    onChange={(e) => urlListForm.setData('question', e.target.value)}
                    className={inputClass}
                />
            </div>
            <button type="submit" disabled={urlListForm.processing} className={primaryBtnClass}>
                {urlListForm.processing ? 'Queuing…' : 'Queue URL List Import'}
            </button>
        </form>
    );
}

function ApiImportForm({ shortName }: { shortName: string }) {
    const apiForm = useForm({ url: '', items_path: '', auth_header: '', question: '' });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                apiForm.post(`/projects/${shortName}/import/api`);
            }}
            className="space-y-4 max-w-xl"
        >
            <div>
                <label className="block text-sm font-semibold mb-1.5">JSON API Endpoint URL</label>
                <input
                    type="url"
                    value={apiForm.data.url}
                    onChange={(e) => apiForm.setData('url', e.target.value)}
                    placeholder="https://api.example.org/v1/objects?limit=100"
                    className={inputClass}
                    required
                />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-semibold mb-1.5">
                        Items Path (dot notation)
                    </label>
                    <input
                        type="text"
                        value={apiForm.data.items_path}
                        onChange={(e) => apiForm.setData('items_path', e.target.value)}
                        placeholder="data.objects"
                        className={inputClass}
                    />
                </div>
                <div>
                    <label className="block text-sm font-semibold mb-1.5">Authorization Header</label>
                    <input
                        type="text"
                        value={apiForm.data.auth_header}
                        onChange={(e) => apiForm.setData('auth_header', e.target.value)}
                        placeholder="Bearer ..."
                        className={inputClass}
                    />
                </div>
            </div>
            <button type="submit" disabled={apiForm.processing} className={primaryBtnClass}>
                {apiForm.processing ? 'Queuing…' : 'Queue REST API Import'}
            </button>
        </form>
    );
}
