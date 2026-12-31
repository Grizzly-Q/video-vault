import { spawnSync } from 'node:child_process';
const py=process.platform==='win32'?'python':'python3';
const result=spawnSync(py,['scripts/package-win.py',...process.argv.slice(2)],{stdio:'inherit'});
if(result.error)throw result.error;
process.exitCode=result.status??1;
