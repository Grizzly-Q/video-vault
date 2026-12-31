import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, stat, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { addVideo, downloadsDir, failVideo, finishVideo, recoverInterrupted, updateProgress, video } from './db';
import { validateVideoURL, validateQuality } from './url';

const state = globalThis as typeof globalThis & { activeVideoJob?: string; videoJobsInitialized?: boolean; activeChild?: ChildProcess };
if (!state.videoJobsInitialized) { recoverInterrupted(); state.videoJobsInitialized = true; }

export function stopActive(){state.activeChild?.kill();if(state.activeVideoJob)failVideo(state.activeVideoJob,'Descarga interrumpida al cerrar Video Vault.');}
export function isBusy() { return Boolean(state.activeVideoJob); }
export function enqueue(input: unknown, q: unknown) {
  const { url, platform } = validateVideoURL(input);
  const quality = validateQuality(q);
  if (state.activeVideoJob) throw new Error('Espera a que termine la descarga actual.');
  const id = randomUUID();
  addVideo(id, url, platform, quality);
  state.activeVideoJob = id;
  void download(id, url, quality).finally(() => { state.activeVideoJob = undefined; });
  return video(id);
}
async function download(id: string, url: string, quality: string) {
  const dir = join(downloadsDir, id);
  try {
    await mkdir(dir, { recursive: true });
    updateProgress(id, 0);
    const format = 'bv[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv+ba/b';
    const qualityArgs = quality === 'best' ? [] : ['--format-sort','res:'+quality];
    const args = [
      '--ignore-config', '--js-runtimes',process.env.YTDLP_JS_RUNTIME || 'node', ...(process.env.FFMPEG_DIR ? ['--ffmpeg-location',process.env.FFMPEG_DIR] : []), '--no-playlist', '--max-downloads','1',
      '--no-overwrites', '--no-continue', '--newline', '--progress', '--no-colors',
      '--socket-timeout','20', '--retries','2', '--fragment-retries','2',
      '--max-filesize','500M', '--match-filter','!is_live & duration <=? 7200',
      '--format',format,...qualityArgs,'--merge-output-format','mp4','--recode-video','mp4',
      '--write-info-json','--output',join(dir,'video.%(ext)s'),
      '--',url
    ];
    await new Promise<void>((resolve,reject) => {
      const child = spawn(process.env.YTDLP_BIN || 'yt-dlp', args, { shell:false, windowsHide:true, stdio:['ignore','pipe','pipe'] });
      state.activeChild=child;
      let diagnostics = '';
      const timer = setTimeout(() => { child.kill(); }, 30*60*1000);
      child.stdout.on('data', chunk => {
        const line = String(chunk); const matches = [...line.matchAll(/\[download\]\s+(\d+(?:\.\d+)?)%/g)];
        if (matches.length) updateProgress(id,Math.min(99,Number(matches.at(-1)![1])));
      });
      child.stderr.on('data', chunk => { diagnostics = (diagnostics + String(chunk)).slice(-1500); });
      child.once('error', err => { clearTimeout(timer); state.activeChild=undefined; reject(new Error(err.message.includes('ENOENT') ? 'No se encontró yt-dlp. Instálalo y verifica que esté en PATH.' : 'No se pudo ejecutar yt-dlp.')); });
      child.once('close', code => {
        clearTimeout(timer); state.activeChild=undefined;
        if (code === 0 || code === 101) resolve();
        else reject(new Error(diagnostics.trim() ? 'No se pudo descargar: ' + diagnostics.trim().split('\n').at(-1)?.slice(0,360) : 'La descarga no pudo completarse.'));
      });
    });
    const files = await readdir(dir);
    const filename = files.find(n => n === 'video.mp4');
    if (!filename) throw new Error('La plataforma no devolvió un archivo MP4 válido.');
    const meta = JSON.parse(await readFile(join(dir,'video.info.json'),'utf8')) as {title?:string;duration?:number};
    const file = await stat(join(dir,filename));
    if (file.size > 500*1024*1024) throw new Error('El archivo supera el límite de 500 MiB.');
    finishVideo(id,meta.title || 'Video',filename,file.size,typeof meta.duration==='number'?meta.duration:null);
    // Preserve only the media; SQLite holds the useful metadata.
    await Promise.all(files.filter(n=>n!==filename).map(n=>rm(join(dir,n),{force:true}))).catch(()=>{});
  } catch (error) {
    failVideo(id,error instanceof Error ? error.message : 'No se pudo descargar.');
    await rm(dir,{recursive:true,force:true}).catch(()=>{});
  }
}
