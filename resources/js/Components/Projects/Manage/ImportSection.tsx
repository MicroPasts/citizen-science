import React, { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { inputClass, primaryBtnClass } from './types';
import NhleImportForm from './NhleImportForm';
import TaskAttribution from '../../../Presenters/TaskAttribution';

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
        provider: 'vna' as 'vna' | 'aic' | 'cleveland' | 'met' | 'science_museum' | 'rijksmuseum' | 'smithsonian' | 'europeana' | 'custom',
        query: '',
        limit: 25,
        api_key: '',
        question: '',
        custom_api_url: '',
        items_path: '',
        total_path: '',
        auth_header: '',
        field_map_text: '',
    });
    const [preview, setPreview] = useState<{
        records: Array<{ title?: string; image_url?: string; source_uri?: string; license?: string }>;
        page: number;
        has_more: boolean;
        total: number | null;
        total_is_exact: boolean | null;
        remaining: number;
        token: string;
    } | null>(null);
    const [selected, setSelected] = useState<number[]>([]);
    const [busy, setBusy] = useState(false);
    const [bulkStarted, setBulkStarted] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    const post = async (path: string, data: object) => {
        const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
        const response = await fetch(`/projects/${shortName}/import/museum-api${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf ?? '' },
            body: JSON.stringify(data),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Museum request failed.');
        return result;
    };

    const museumPayload = () => {
        let field_map = {};
        if (museumForm.data.field_map_text.trim()) {
            try {
                field_map = JSON.parse(museumForm.data.field_map_text);
                if (!field_map || typeof field_map !== 'object' || Array.isArray(field_map)) throw new Error();
                if (Object.values(field_map).some((value) => typeof value !== 'string')) throw new Error();
            } catch {
                throw new Error('Field map must be a JSON object of task info key to source dot path.');
            }
        }
        const { field_map_text, ...data } = museumForm.data;
        return { ...data, field_map };
    };

    const search = async (page: number, newSearch: boolean) => {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            const selection = !newSearch && preview?.token ? { selection_token: preview.token, selected } : {};
            const result = await post('/preview', { ...museumPayload(), page, new_search: newSearch, ...selection });
            setPreview(result);
            setSelected(result.selected);
            setBulkStarted(false);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Museum search failed.');
        } finally {
            setBusy(false);
        }
    };

    const approve = async () => {
        if (!preview) return;
        setBusy(true);
        setError('');
        try {
            const result = await post('', { token: preview.token, selected });
            setMessage(`${result.queued} ${result.queued === 1 ? 'record' : 'records'} queued for import.`);
            setPreview({ ...preview, records: result.records, token: result.token ?? '', remaining: result.remaining });
            setSelected([]);
            if (preview.has_more && result.remaining > 0) {
                try {
                    const next = await post('/preview', { ...museumPayload(), page: preview.page + 1, new_search: false });
                    setPreview(next);
                    setSelected(next.selected);
                } catch (reason) {
                    setError(reason instanceof Error ? `Import queued, but the next page could not be loaded: ${reason.message}` : 'Import queued, but the next page could not be loaded.');
                }
            }
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not queue this page.');
        } finally {
            setBusy(false);
        }
    };

    const importAll = async () => {
        if (!preview) return;
        setBusy(true);
        setError('');
        try {
            const result = await post('/all', { ...museumPayload(), token: preview.token, selected });
            setMessage(`Import all queued: up to ${result.remaining} more records, within the limit of ${result.limit}. Unchecked records remain excluded.`);
            setPreview({ ...preview, token: '' });
            setBulkStarted(true);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not queue the bulk import.');
        } finally {
            setBusy(false);
        }
    };

    const clearPreview = () => {
        setPreview(null);
        setSelected([]);
        setBulkStarted(false);
        setError('');
        setMessage('');
    };

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                void search(0, true);
            }}
            className="space-y-4 max-w-xl"
        >
            <fieldset disabled={busy} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-semibold mb-1.5">Museum Provider</label>
                    <select
                        value={museumForm.data.provider}
                        onChange={(e) => {
                            clearPreview();
                            museumForm.setData(
                                'provider',
                                e.target.value as typeof museumForm.data.provider
                            );
                        }}
                        className={inputClass}
                    >
                        <option value="vna">V&amp;A (No key needed)</option>
                        <option value="aic">Art Institute of Chicago (No key)</option>
                        <option value="cleveland">Cleveland Museum of Art (No key)</option>
                        <option value="met">The Metropolitan Museum of Art (No key)</option>
                        <option value="science_museum">Science Museum Group (No key)</option>
                        <option value="rijksmuseum">Rijksmuseum (API key)</option>
                        <option value="smithsonian">Smithsonian Open Access (API key)</option>
                        <option value="europeana">Europeana (API key)</option>
                        <option value="custom">Custom public JSON API (use at your own risk)</option>
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-semibold mb-1.5">Max Items</label>
                    <input
                        type="number"
                        min={1}
                        max={500}
                        value={museumForm.data.limit}
                        onChange={(e) => { clearPreview(); museumForm.setData('limit', Number(e.target.value)); }}
                        className={inputClass}
                    />
                </div>
            </div>
            {museumForm.data.provider === 'science_museum' && (
                <p className="text-xs text-slate-600">Includes non-commercial and share-alike images. Ensure your project and reuse comply with each image’s licence.</p>
            )}
            {museumForm.data.provider === 'custom' && (
                <div className="space-y-3 border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs text-amber-900">Use only APIs you are authorised to query. Public-address SSRF protection still applies.</p>
                    <div>
                        <label className="block text-sm font-semibold mb-1.5">Custom API URL Template</label>
                        <input type="text" value={museumForm.data.custom_api_url} onChange={(e) => museumForm.setData('custom_api_url', e.target.value)}
                            placeholder="https://api.example.org/search?q={query}&page={page}&limit={limit}" className={inputClass} required />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                        <div><label className="block text-sm font-semibold mb-1.5">Items Path</label><input type="text" value={museumForm.data.items_path}
                            onChange={(e) => museumForm.setData('items_path', e.target.value)} placeholder="data.results" className={inputClass} /></div>
                        <div><label className="block text-sm font-semibold mb-1.5">Total Path</label><input type="text" value={museumForm.data.total_path}
                            onChange={(e) => museumForm.setData('total_path', e.target.value)} placeholder="pagination.total" className={inputClass} /></div>
                    </div>
                    <div><label className="block text-sm font-semibold mb-1.5">Authorization Header</label><input type="password" value={museumForm.data.auth_header}
                        onChange={(e) => museumForm.setData('auth_header', e.target.value)} placeholder="Bearer …" className={inputClass} /></div>
                </div>
            )}
            <div>
                <label className="block text-sm font-semibold mb-1.5">Task Info Field Map (optional JSON)</label>
                <textarea rows={4} value={museumForm.data.field_map_text} onChange={(e) => museumForm.setData('field_map_text', e.target.value)}
                    placeholder={'{"title":"title","image_url":"images.0.url","source_uri":"links.self"}'} className={`${inputClass} font-mono text-xs`} />
                <p className="mt-1 text-xs text-slate-500">Keys become fields in task.info; values are source dot paths. Leave blank to retain the provider’s normal fields.</p>
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">Search Query</label>
                <input
                    type="text"
                    value={museumForm.data.query}
                    onChange={(e) => { clearPreview(); museumForm.setData('query', e.target.value); }}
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
                        onChange={(e) => { clearPreview(); museumForm.setData('api_key', e.target.value); }}
                        placeholder="Optional if set in server .env"
                        className={inputClass}
                    />
                </div>
            )}
            <button type="submit" disabled={busy} className={primaryBtnClass}>
                {busy ? 'Working…' : 'Search museum'}
            </button>
            </fieldset>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            {message && <p role="status" className="text-sm text-green-700">{message}</p>}
            {preview && <div className="space-y-3 border border-slate-200 p-4">
                <h3 className="font-semibold">Search results: page {preview.page + 1}{preview.total !== null && preview.total > 0 && preview.total_is_exact === true && ` of ${Math.ceil(preview.total / 10)}`}</h3>
                <p className="text-xs text-slate-600">
                    {preview.total === null ? 'Total search matches unavailable.' : `${preview.total_is_exact === false ? 'Approximate: ' : preview.total_is_exact === null ? 'Reported: ' : ''}${preview.total.toLocaleString()} search matches.`}
                    {' '}{preview.remaining} {preview.remaining === 1 ? 'record' : 'records'} remaining in this search’s import limit. Search matches may include results omitted by the provider’s image or licence filters.
                </p>
                <p className="text-xs text-slate-600">Import all searches every page, up to {preview.remaining} more records (hard limit: {museumForm.data.limit} for this search). Unchecked records stay excluded.</p>
                {preview.records.length === 0 ? <p className="text-sm">No importable records on this page.</p> : (
                    <>
                    <label className="flex items-center gap-2 text-sm font-semibold">
                        <input type="checkbox" disabled={busy || !preview.token} checked={selected.length === preview.records.length}
                            onChange={(event) => setSelected(event.target.checked ? preview.records.map((_, index) => index) : [])} />
                        Select all on this page ({selected.length} selected)
                    </label>
                    {selected.length > preview.remaining && <p role="alert" className="text-xs text-red-600">Select no more than {preview.remaining} records to stay within the import limit.</p>}
                    <ul className="space-y-3">
                        {preview.records.map((record, index) => <li key={`${record.source_uri ?? ''}-${index}`} className="flex gap-3 text-sm">
                            {record.image_url && /^https?:\/\//i.test(record.image_url) && <img src={record.image_url} alt="" className="h-16 w-16 object-contain" />}
                            <div>
                                <label className="flex items-center gap-2 font-semibold">
                                    <input type="checkbox" disabled={busy || !preview.token} checked={selected.includes(index)}
                                        onChange={(event) => setSelected(event.target.checked ? [...selected, index] : selected.filter((item) => item !== index))} />
                                    {record.title || 'Untitled'}
                                </label>
                                {record.license && <p>Licence: {record.license}</p>}
                                <TaskAttribution info={record} />
                                {record.source_uri && /^https?:\/\//i.test(record.source_uri) && <a className="underline" href={record.source_uri} target="_blank" rel="noreferrer">View source</a>}
                            </div>
                        </li>)}
                    </ul>
                    </>
                )}
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={primaryBtnClass} disabled={busy || !preview.token || selected.length === 0 || selected.length > preview.remaining} onClick={() => void approve()}>
                        Approve and import selected ({selected.length})
                    </button>
                    <button type="button" className="border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={busy || bulkStarted || !preview.token || preview.remaining <= 0} onClick={() => void importAll()}>Import all matches</button>
                    <button type="button" className="border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={busy || bulkStarted || preview.page === 0} onClick={() => void search(preview.page - 1, false)}>Previous page</button>
                    <button type="button" className="border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={busy || bulkStarted || !preview.has_more || preview.remaining <= 0} onClick={() => void search(preview.page + 1, false)}>Next page</button>
                </div>
            </div>}
        </form>
    );
}

function ChangeDiscoveryImportForm({ shortName }: { shortName: string }) {
    const discoveryForm = useForm({
        stream_url: '',
        max_manifests: 10,
        question: '',
        max_records: 500,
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
            <MaxRecordsInput value={discoveryForm.data.max_records} onChange={(value) => discoveryForm.setData('max_records', value)} />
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
    const csvForm = useForm<{ file: File | null; n_answers: string; max_records: number; field_map_text: string; image_path: string }>({ file: null, n_answers: '', max_records: 500, field_map_text: '', image_path: '' });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                csvForm.transform((data) => ({ ...data, field_map: parseFieldMap(data.field_map_text) }));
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
            <MaxRecordsInput value={csvForm.data.max_records} onChange={(value) => csvForm.setData('max_records', value)} />
            <FieldMappingInputs fieldMap={csvForm.data.field_map_text} imagePath={csvForm.data.image_path}
                onFieldMap={(value) => csvForm.setData('field_map_text', value)} onImagePath={(value) => csvForm.setData('image_path', value)} />
            <button type="submit" disabled={csvForm.processing} className={primaryBtnClass}>
                {csvForm.processing ? 'Uploading…' : 'Queue CSV Import'}
            </button>
        </form>
    );
}

function JsonImportForm({ shortName }: { shortName: string }) {
    const jsonForm = useForm<{ file: File | null; n_answers: string; max_records: number; field_map_text: string; image_path: string }>({ file: null, n_answers: '', max_records: 500, field_map_text: '', image_path: '' });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                jsonForm.transform((data) => ({ ...data, field_map: parseFieldMap(data.field_map_text) }));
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
            <MaxRecordsInput value={jsonForm.data.max_records} onChange={(value) => jsonForm.setData('max_records', value)} />
            <FieldMappingInputs fieldMap={jsonForm.data.field_map_text} imagePath={jsonForm.data.image_path}
                onFieldMap={(value) => jsonForm.setData('field_map_text', value)} onImagePath={(value) => jsonForm.setData('image_path', value)} />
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
        max_records: 500,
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
            <MaxRecordsInput value={googleForm.data.max_records} onChange={(value) => googleForm.setData('max_records', value)} />
            <button type="submit" disabled={googleForm.processing} className={primaryBtnClass}>
                {googleForm.processing ? 'Queuing…' : 'Queue Google Import'}
            </button>
        </form>
    );
}

function IiifImportForm({ shortName }: { shortName: string }) {
    const iiifForm = useForm({ manifest_url: '', question: '', max_records: 500 });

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
            <MaxRecordsInput value={iiifForm.data.max_records} onChange={(value) => iiifForm.setData('max_records', value)} />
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
    const linkedArtForm = useForm<{ url: string; files: File[]; question: string; max_records: number; field_map_text: string; image_path: string }>({
        url: '',
        files: [],
        question: '',
        max_records: 500,
        field_map_text: '',
        image_path: '',
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                linkedArtForm.transform((data) => ({ ...data, field_map: parseFieldMap(data.field_map_text) }));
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
                <MaxRecordsInput value={linkedArtForm.data.max_records} onChange={(value) => linkedArtForm.setData('max_records', value)} />
                <FieldMappingInputs fieldMap={linkedArtForm.data.field_map_text} imagePath={linkedArtForm.data.image_path}
                    onFieldMap={(value) => linkedArtForm.setData('field_map_text', value)} onImagePath={(value) => linkedArtForm.setData('image_path', value)}
                    imagePlaceholder="representation.0.digitally_shown_by.0.access_point.0.id" />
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
    const urlListForm = useForm({ urls: '', question: '', max_records: 500 });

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
            <MaxRecordsInput value={urlListForm.data.max_records} onChange={(value) => urlListForm.setData('max_records', value)} />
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
    const apiForm = useForm({ url: '', items_path: '', auth_header: '', question: '', max_records: 500 });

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
                <MaxRecordsInput value={apiForm.data.max_records} onChange={(value) => apiForm.setData('max_records', value)} />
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

function MaxRecordsInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
    return (
        <div>
            <label className="block text-sm font-semibold mb-1.5">Maximum Records to Import</label>
            <input type="number" min={1} max={100000} value={value} onChange={(event) => onChange(Number(event.target.value))} className={inputClass} />
            <p className="mt-1 text-xs text-slate-500">The import stops after this many newly created tasks.</p>
        </div>
    );
}

function parseFieldMap(value: string): Record<string, string> {
    if (!value.trim()) return {};
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.values(parsed).some((item) => typeof item !== 'string')) {
        throw new Error('Field map must be a JSON object of task field to source path.');
    }
    return parsed as Record<string, string>;
}

function FieldMappingInputs({ fieldMap, imagePath, onFieldMap, onImagePath, imagePlaceholder = 'media.primary.url' }: {
    fieldMap: string;
    imagePath: string;
    onFieldMap: (value: string) => void;
    onImagePath: (value: string) => void;
    imagePlaceholder?: string;
}) {
    return (
        <div className="space-y-3 border border-slate-200 p-3">
            <div>
                <label className="block text-sm font-semibold mb-1.5">Task Info Field Map (optional JSON)</label>
                <textarea rows={4} value={fieldMap} onChange={(event) => onFieldMap(event.target.value)}
                    placeholder={'{"title":"name","description":"notes","source_uri":"id"}'} className={`${inputClass} font-mono text-xs`} />
                <p className="mt-1 text-xs text-slate-500">Keys become task.info fields; values are source dot paths.</p>
            </div>
            <div>
                <label className="block text-sm font-semibold mb-1.5">Custom Image URL Path</label>
                <input type="text" value={imagePath} onChange={(event) => onImagePath(event.target.value)}
                    placeholder={imagePlaceholder} className={inputClass} />
            </div>
        </div>
    );
}
