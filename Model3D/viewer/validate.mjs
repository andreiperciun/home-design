import { readFileSync } from 'node:fs';
import validator from 'gltf-validator';

const data = new Uint8Array(readFileSync(new URL('../output/house.glb', import.meta.url)));
const report = await validator.validateBytes(data);
const { numErrors, numWarnings, numInfos, messages } = report.issues;
console.log(`errors: ${numErrors}, warnings: ${numWarnings}, infos: ${numInfos}`);
for (const m of messages.slice(0, 20)) console.log(m.severity, m.code, m.pointer ?? '', m.message);
process.exit(numErrors ? 1 : 0);
