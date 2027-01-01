// The page's own script, run in node. No packages needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const script = readFileSync(new URL('index.html', import.meta.url), 'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const module = { exports: {} };
new Function('module', script)(module);
const { toEnv, toAws } = module.exports;
const opts = { escapeDollar: true, sort: false, keepEmpty: true };
const aws = (t, o) => { const r = toAws(t, { ...opts, ...o }); return { ...r, json: r.text ? JSON.parse(r.text) : null }; };

// every value is a string, and nothing is lost on the way
const list = '- name: A\n  value: "true"\n- name: B\n  value: 3000\n- name: C\n  value: pa$$"w\\ord\n- name: D\n  value: ""\n';
assert.deepEqual(aws(list).json, { A: 'true', B: '3000', C: 'pa$$"w\\ord', D: '' });
assert.equal(aws(list).text.split('\n')[1], '  "A": "true",');
assert.deepEqual(Object.keys(aws(list, { keepEmpty: false }).json), ['A', 'B', 'C']);
assert.equal(aws('').text, '');

// block text and a reference
const more = 'env:\n  - name: PEM\n    value: |\n      one\n      two\n  - name: REF\n    valueFrom:\n      secretKeyRef:\n        name: s\n        key: k\n';
assert.deepEqual(aws(more).json, { PEM: 'one\ntwo' });
assert.match(aws(more).warnings.join(), /REF comes from a reference/);

// build arguments, base and environment pasted one after the other
const all = aws('X=1\nURL=https://a.b/c?d=e\n\n- name: Y\n  value: base\n- name: X\n  value: "1"\nY: environment\nZ: "z z"\n{\n  "OLD": "kept",\n  "LAST": "q\\"q"\n}\n');
assert.deepEqual(all.json, { X: '1', URL: 'https://a.b/c?d=e', Y: 'environment', Z: 'z z', OLD: 'kept', LAST: 'q"q' });
assert.equal(all.warnings.length, 1, all.warnings.join());
assert.match(all.warnings[0], /^Y appears twice with different values/);

// build arguments copied from the screen: the value is under its name, and it is taken as it is
const screen = aws('\nAUTH_SECRET\nab12cd\n\nAUTH_URL\nhttps://a.b/c\n\nBACKEND\nredis\n\nENABLED\ntrue\n\nODD\nx: y #z "q"\n\nPAIR\nK=v\n\nHASH\n#fff\n\nLIST\n- name: q\n');
assert.deepEqual(screen.json, { AUTH_SECRET: 'ab12cd', AUTH_URL: 'https://a.b/c', BACKEND: 'redis', ENABLED: 'true', ODD: 'x: y #z "q"', PAIR: 'K=v', HASH: '#fff', LIST: '- name: q' });
assert.deepEqual(screen.warnings, []);
// without empty lines between them, and with the other blocks after it
const mixed = aws('A_URL\r\nhttps://a.b\r\nB\r\n1\r\n- name: B\r\n  value: base\r\nC_D: environment\r\nLAST\r\nZ\r\n');
assert.deepEqual(mixed.json, { A_URL: 'https://a.b', B: 'base', C_D: 'environment', LAST: 'Z' });
assert.equal(mixed.warnings.length, 1, mixed.warnings.join());
// a value that is not there is said, and does not move the ones after it
const gap = aws('EMPTY\n\nNEXT\nv\n\nLOST\nTHE_NEXT\nw\n');
assert.equal(gap.json.EMPTY, '');
assert.equal(gap.json.NEXT, 'v');
assert.match(gap.warnings.join('\n'), /EMPTY has no value[\s\S]*THE_NEXT, which looks like a name[\s\S]*not understood: w/);

// AWS JSON goes in and comes out the same
assert.deepEqual(aws(aws(list).text).json, aws(list).json);

// a secret copied as one line, with more settings under it
assert.deepEqual(aws('{"A":"1","B":"x"}\nB=2\n').json, { A: '1', B: '2' });

// what a static store does not use is named, and left out only when asked. What it needs stays
const old = 'REDIS_URL=redis://a\nCACHE_BACKEND=redis\nNEXT_PUBLIC_SITE_URL=https://a.b\nYOULEAP_SERVE=on\nAWS_REGION=x\nYOULEAP_ACTIONS_KEY=k\nSAF_CDN_BASE_URL=s\nINDEXABLE=false\nAWS_BUCKET=b\nNEXT_PUBLIC_IMAGE_CDN_HOST=h\nYOULEAP_MEDIA_ORIGIN=m\n';
const gone = ['REDIS_URL', 'CACHE_BACKEND', 'NEXT_PUBLIC_SITE_URL', 'YOULEAP_SERVE', 'AWS_REGION'];
assert.equal(aws(old).count, 11);
assert.deepEqual(aws(old).unused, gone);
assert.deepEqual(Object.keys(aws(old, { static: true }).json), ['YOULEAP_ACTIONS_KEY', 'SAF_CDN_BASE_URL', 'INDEXABLE', 'AWS_BUCKET', 'NEXT_PUBLIC_IMAGE_CDN_HOST', 'YOULEAP_MEDIA_ORIGIN']);
assert.deepEqual(aws(old, { static: true }).unused, gone);

// .env is as it was
assert.equal(toEnv(list, opts).text, 'A=true\nB=3000\nC=\'pa\\$\\$"w\\ord\'\nD=\n');
assert.match(toEnv(more, opts).text, /^PEM="one\\ntwo"\n# REF=  \(valueFrom: /);
console.log('all passed');
