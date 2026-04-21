#!/usr/bin/env bun
/**
 * Post-build patch for svelte-adapter-bun@0.5.2.
 *
 * The adapter injects `handleWebsocket: module.handleWebsocket || null`
 * into the compiled Server's hooks initialisation, but the SvelteKit
 * `get_hooks()` helper destructures a fixed set of known exports and
 * does not include handleWebsocket. We edit the built internal.js to
 * also expose handleWebsocket from the dynamic hooks import.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const target = 'build/server/chunks/internal.js';
if (!existsSync(target)) {
	console.error(`patch-ws-hook: ${target} not found — did build succeed?`);
	process.exit(1);
}

let src = readFileSync(target, 'utf8');

const already = src.includes('handleWebsocket,\n    handle,');
if (already) {
	console.log('patch-ws-hook: already patched');
	process.exit(0);
}

// Step 1: declare the variable inside get_hooks().
src = src.replace(
	/let handle;\n {2}let handleFetch;/,
	'let handleWebsocket;\n  let handle;\n  let handleFetch;'
);

// Step 2: include it in the destructuring assignment.
src = src.replace(
	/\(\{ handle, handleFetch, handleError, handleValidationError, init \} = await import\("\.\.\/entries\/hooks\.server\.js"\)\);/,
	'({ handleWebsocket, handle, handleFetch, handleError, handleValidationError, init } = await import("../entries/hooks.server.js"));'
);

// Step 3: return it from get_hooks().
src = src.replace(
	/return \{\n {4}handle,\n {4}handleFetch,/,
	'return {\n    handleWebsocket,\n    handle,\n    handleFetch,'
);

writeFileSync(target, src, 'utf8');
console.log('patch-ws-hook: patched handleWebsocket into get_hooks()');
