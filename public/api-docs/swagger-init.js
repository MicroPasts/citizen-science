window.addEventListener('load', async () => {
    const status = document.getElementById('sandbox-status');
    const error = document.getElementById('reference-error');
    const sandboxToken = async () => {
        const response = await fetch('/api-sandbox/demo-token', {
            credentials: 'omit',
            cache: 'no-store',
            redirect: 'error',
        });
        if (!response.ok) {
            throw new Error('The demo sandbox is unavailable.');
        }
        const token = (await response.text()).trim();
        if (!/^\d+\|[A-Za-z0-9]+$/.test(token)) {
            throw new Error('The demo sandbox returned an invalid token.');
        }
        return token;
    };

    try {
        const response = await fetch('/api-docs/openapi.json', { credentials: 'omit', redirect: 'error' });
        if (!response.ok) {
            throw new Error('The API specification could not be loaded.');
        }
        const spec = await response.json();
        spec.servers = [{ url: '/api-sandbox' }];
        delete spec.security;
        if (spec.components) {
            delete spec.components.securitySchemes;
        }
        for (const path of Object.values(spec.paths)) {
            for (const operation of Object.values(path)) {
                if (operation && typeof operation === 'object') {
                    delete operation.security;
                }
            }
        }

        let sandboxAvailable = false;
        try {
            await sandboxToken();
            sandboxAvailable = true;
            status.textContent = 'Demo sandbox ready. Requests use a shared demo account, not your account.';
        } catch {
            status.textContent = 'Demo sandbox unavailable. Try it out is disabled; reload after it is configured.';
        }

        window.SwaggerUIBundle({
            spec,
            dom_id: '#swagger-ui',
            presets: [window.SwaggerUIBundle.presets.apis],
            layout: 'BaseLayout',
            deepLinking: true,
            validatorUrl: null,
            persistAuthorization: false,
            supportedSubmitMethods: sandboxAvailable ? ['get', 'put', 'post', 'delete', 'patch', 'options', 'head'] : [],
            requestInterceptor: async (request) => {
                const target = new URL(request.url, window.location.href);
                if (target.origin !== window.location.origin
                    || target.username || target.password
                    || !target.pathname.startsWith('/api-sandbox/api/v1/')
                    || /%(?:25|2f|5c)/i.test(target.pathname)) {
                    throw new Error('Only sandbox API requests are permitted.');
                }
                let token;
                try {
                    token = await sandboxToken();
                } catch (reason) {
                    status.textContent = 'Demo sandbox unavailable. The request was blocked; reload after it is restored.';
                    throw reason;
                }
                request.headers ??= {};
                for (const name of Object.keys(request.headers)) {
                    if (['authorization', 'cookie', 'x-xsrf-token', 'x-csrf-token'].includes(name.toLowerCase())) {
                        delete request.headers[name];
                    }
                }
                request.headers.Authorization = `Bearer ${token}`;
                request.credentials = 'omit';
                request.withCredentials = false;
                request.redirect = 'error';
                return request;
            },
        });
    } catch (reason) {
        error.hidden = false;
        error.textContent = reason instanceof Error ? reason.message : 'The API reference could not be loaded.';
        status.textContent = 'The API reference is unavailable.';
    }
});
