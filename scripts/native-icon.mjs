// The multi-resolution ICO is generated from the same QX master as the shell and favicon.
// This native build step deliberately needs no graphics libraries, network, or font installation.
import {copyFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const qxNativeIconSource=fileURLToPath(new URL('../brand/qx/windows/Quantum-Office.ico',import.meta.url));
export function stageQxNativeIcon(output=fileURLToPath(new URL('../src-tauri/icons/icon.ico',import.meta.url))){
 mkdirSync(dirname(output),{recursive:true});copyFileSync(qxNativeIconSource,output);return output;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)stageQxNativeIcon();
