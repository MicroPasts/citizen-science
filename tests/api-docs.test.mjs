import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import converter from 'openapi-to-postmanv2';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const specification = readJson('../resources/api/openapi.json');
const collection = readJson('../public/api-docs/postman.json');
const requests = (items) => items.flatMap((item) => item.item ? requests(item.item) : [item.request]);

test('OpenAPI describes every registered v1 API method and its authentication requirement', () => {
    const validation = converter.validate({ type: 'json', data: specification });
    assert.equal(validation.result, true, validation.reason);

    const routes = JSON.parse(execFileSync('php', ['artisan', 'route:list', '--path=api/v1', '--json', '--no-interaction'], { encoding: 'utf8' }));
    const actual = routes.flatMap((route) => route.method.split('|')
        .filter((method) => method !== 'HEAD')
        .map((method) => `${method} /${route.uri.replace(/:([^}]+)(?=})/g, '')}`));
    const documented = Object.entries(specification.paths).flatMap(([path, operations]) => (
        Object.keys(operations).filter((key) => ['get', 'post', 'put', 'patch', 'delete'].includes(key))
            .map((method) => `${method.toUpperCase()} ${path}`)
    ));
    assert.deepEqual(documented.sort(), actual.sort());

    for (const [path, operations] of Object.entries(specification.paths)) {
        for (const [method, operation] of Object.entries(operations)) {
            if (['get', 'post', 'put', 'patch', 'delete'].includes(method)) {
                assert.equal(operation.responses['429']?.$ref, '#/components/responses/RateLimited', `${method} ${path}`);
            }
        }
    }

    for (const route of routes.filter((item) => item.middleware.some((middleware) => middleware.includes('Authenticate:sanctum')))) {
        const path = `/${route.uri.replace(/:([^}]+)(?=})/g, '')}`;
        assert.deepEqual(specification.paths[path][route.method.toLowerCase()].security, [{ bearerAuth: [] }, { sessionAuth: [] }]);
    }
});

test('generated collection contains every operation with usable authentication and upload settings', () => {
    const generated = requests(collection.item);
    const methods = Object.values(specification.paths).reduce((count, path) => count + Object.keys(path).filter((key) => ['get', 'post', 'put', 'patch', 'delete'].includes(key)).length, 0);
    assert.equal(generated.length, methods);
    assert.equal(collection.variable.find((variable) => variable.key === 'baseUrl').value, 'http://localhost:8080');
    const upload = generated.find((request) => request.name === 'Queue a CSV task import');
    assert.equal(upload.auth.type, 'bearer');
    assert.equal(upload.body.mode, 'formdata');
    assert.equal(upload.body.formdata.find((field) => field.key === 'file').type, 'file');
    assert.deepEqual(readJson('../public/api-docs/openapi.json'), specification);
});

async function loadSandboxReference({ available = true, availableAfterLoad = available } = {}) {
    let onLoad;
    let options;
    const calls = [];
    const status = { textContent: '' };
    const error = { hidden: true, textContent: '' };
    const bundle = (value) => { options = value; };
    bundle.presets = { apis: {} };
    const window = {
        location: { href: 'https://example.test/api-docs/', origin: 'https://example.test' },
        addEventListener: (_event, listener) => { onLoad = listener; },
        SwaggerUIBundle: bundle,
    };
    const fetch = async (url, init) => {
        calls.push({ url, init });
        if (url === '/api-docs/openapi.json') {
            return { ok: true, json: async () => structuredClone(specification) };
        }
        const tokenRequest = calls.filter((call) => call.url === '/api-sandbox/demo-token').length;
        return { ok: tokenRequest === 1 ? available : availableAfterLoad, text: async () => '1|publicSandboxToken' };
    };
    runInNewContext(readFileSync(new URL('../public/api-docs/swagger-init.js', import.meta.url), 'utf8'), {
        window, document: { getElementById: (id) => id === 'sandbox-status' ? status : error }, fetch, URL, Error,
    });
    await onLoad();
    return { options, status, calls };
}

test('Swagger requests use only the demo token and omit live credentials', async () => {
    const { options, status, calls } = await loadSandboxReference();
    assert.equal(options.spec.servers[0].url, '/api-sandbox');
    assert.match(status.textContent, /sandbox ready/i);

    const request = await options.requestInterceptor({
        url: 'https://example.test/api-sandbox/api/v1/projects',
        headers: { authorization: 'Bearer live-token', Cookie: 'live-session', 'X-XSRF-TOKEN': 'live-csrf' },
    });
    assert.equal(request.headers.Authorization, 'Bearer 1|publicSandboxToken');
    assert.equal(request.headers.authorization, undefined);
    assert.equal(request.headers.Cookie, undefined);
    assert.equal(request.headers['X-XSRF-TOKEN'], undefined);
    assert.equal(request.credentials, 'omit');
    assert.equal(request.withCredentials, false);
    assert.equal(request.redirect, 'error');
    assert.equal(calls.at(-1).init.credentials, 'omit');
});

test('Swagger refuses live, external and encoded path-escape requests', async () => {
    const { options } = await loadSandboxReference();
    for (const url of [
        'https://example.test/api/v1/projects',
        'https://other.test/api-sandbox/api/v1/projects',
        'https://example.test/api-sandbox/api/v1/%2f..%2f..%2fapi/v1/projects',
        'https://example.test/api-sandbox/api/v1/%252fprojects',
    ]) {
        await assert.rejects(options.requestInterceptor({ url, headers: {} }), /Only sandbox API/);
    }
});

test('Swagger disables interactive requests when the sandbox is unavailable', async () => {
    const { options, status } = await loadSandboxReference({ available: false });
    assert.equal(options.supportedSubmitMethods.length, 0);
    assert.match(status.textContent, /unavailable/i);
    await assert.rejects(options.requestInterceptor({
        url: 'https://example.test/api-sandbox/api/v1/projects', headers: {},
    }), /unavailable/i);
});

test('Swagger blocks requests if the sandbox disappears after loading', async () => {
    const { options, status } = await loadSandboxReference({ available: true, availableAfterLoad: false });
    await assert.rejects(options.requestInterceptor({
        url: 'https://example.test/api-sandbox/api/v1/projects', headers: {},
    }), /unavailable/i);
    assert.match(status.textContent, /request was blocked/i);
});
