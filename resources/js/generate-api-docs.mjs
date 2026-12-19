import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import converter from 'openapi-to-postmanv2';
import swaggerUi from 'swagger-ui-dist';

const root = fileURLToPath(new URL('../..', import.meta.url));
const specification = JSON.parse(readFileSync(resolve(root, 'resources/api/openapi.json'), 'utf8'));
const output = resolve(root, 'public/api-docs');

const collection = await new Promise((resolveCollection, reject) => {
    converter.convert({ type: 'json', data: structuredClone(specification) }, { folderStrategy: 'Tags' }, (error, result) => {
        if (error) return reject(error);
        if (!result.result) return reject(new Error(result.reason));
        const generated = result.output.find((item) => item.type === 'collection');
        if (!generated) return reject(new Error('Postman converter did not produce a collection.'));
        resolveCollection(generated.data);
    });
});

const baseUrl = collection.variable?.find((variable) => variable.key === 'baseUrl');
if (!baseUrl) throw new Error('Postman collection is missing its baseUrl variable.');
baseUrl.value = 'http://localhost:8080';

mkdirSync(resolve(output, 'vendor'), { recursive: true });
for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js', 'swagger-ui-standalone-preset.js']) {
    copyFileSync(resolve(swaggerUi.getAbsoluteFSPath(), file), resolve(output, 'vendor', file));
}
writeFileSync(resolve(output, 'openapi.json'), `${JSON.stringify(specification, null, 2)}\n`);
writeFileSync(resolve(output, 'postman.json'), `${JSON.stringify(collection, null, 2)}\n`);
