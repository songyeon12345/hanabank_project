import {mkdir, copyFile, readFile, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
// Store the exact browser validation rules and fictional examples with each server release.
if (existsSync('../board.js')) await copyFile('../board.js', 'worker/board.js');
for (const path of ['dist/server','dist/.openai']) await mkdir(path,{recursive:true});
const rules = await readFile('worker/board.js','utf8');
const handler = await readFile('worker/index.js','utf8');
await writeFile('dist/server/index.js', rules + '\n' + handler);
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
