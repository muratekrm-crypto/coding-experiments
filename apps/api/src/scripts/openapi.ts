import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateOpenApiDocument, OPENAPI_DOCUMENT_PATH } from '../http/openapi-spec.js';

/*
 * Regenerates the committed OpenAPI document:
 *   pnpm --filter @nexus/api openapi
 * The contract test (test/unit/openapi.test.ts) fails when the committed copy is stale,
 * so API changes always show up as a reviewable diff of docs/api/openapi.json.
 */

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const target = join(root, OPENAPI_DOCUMENT_PATH);
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, `${JSON.stringify(generateOpenApiDocument(), null, 2)}\n`);
console.log(`wrote ${OPENAPI_DOCUMENT_PATH}`);
