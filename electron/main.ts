import { app, BrowserWindow, ipcMain, shell, clipboard, dialog, session } from 'electron';
import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
app.setName('Video Vault');
app.setAppUserModelId('com.grizzly.video-vault');

let mainWindow:BrowserWindow|null=null;
let jobs:typeof import('../src/lib/server/jobs')|undefined;
let quitting=false;
if(!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{ if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.focus();}});
  void app.whenReady().then(start).catch(e=>{ dialog.showErrorBox('Video Vault',e instanceof Error?e.message:String(e));app.quit();});
}
async function start(){
  // Persistent data is never stored under Program Files or inside application files.
  process.env.VIDEO_DATA_DIR ??= join(app.getPath('userData'),'library');
  const toolsDir=app.isPackaged?join(process.resourcesPath,'tools'):join(here,'..','..','tools');
  const exe=process.platform==='win32'?'.exe':'';
  const yt=join(toolsDir,'yt-dlp'+exe);
  if(existsSync(yt))process.env.YTDLP_BIN=yt;
  if(existsSync(join(toolsDir,'ffmpeg'+exe)))process.env.FFMPEG_DIR=toolsDir;
  const node=join(toolsDir,'node'+exe);
  if(existsSync(node))process.env.YTDLP_JS_RUNTIME='node:'+node;
  else {
    // Electron ships its own Node runtime; the published portable bundle uses
    // a standalone Node executable when available.
    process.env.YTDLP_JS_RUNTIME ??= 'node';
  }

  jobs=await import('../src/lib/server/jobs');
  const db=await import('../src/lib/server/db');
  const {validateVideoURL}=await import('../src/lib/server/url');
  function own(event:Electron.IpcMainInvokeEvent){
    if(!mainWindow||event.sender!==mainWindow.webContents||!event.senderFrame||event.senderFrame!==event.sender.mainFrame)throw new Error('Solicitud no permitida.');
  }
  async function guarded(event:Electron.IpcMainInvokeEvent,fn:()=>Promise<void>|void){
    try{own(event);await fn();return {ok:true};}catch(e){return {ok:false,error:e instanceof Error?e.message:String(e)};}
  }
  function getItem(id:unknown){
    if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new Error('Video no encontrado.');
    const item=db.video(id);if(!item)throw new Error('Video no encontrado.');return item;
  }
  async function getFile(id:unknown){
    const item=getItem(id);
    if(item.status!=='completed'||item.filename!=='video.mp4')throw new Error('Video no disponible.');
    const path=join(db.downloadsDir,item.id,item.filename);
    if(!(await stat(path).catch(()=>null))?.isFile())throw new Error('El archivo ya no existe en el disco.');
    return path;
  }
  ipcMain.handle('vault:list', event=>{own(event);return {videos:db.videos(),busy:jobs!.isBusy(),folder:db.downloadsDir};});
  ipcMain.handle('vault:download',(e,input)=>guarded(e,()=>{if(input?.authorized!==true)throw new Error('Confirma que tienes permiso para descargar el video.'); jobs!.enqueue(input.url,input.quality);}));
  ipcMain.handle('vault:open',(e,id)=>guarded(e,async()=>{const failure=await shell.openPath(await getFile(id));if(failure)throw new Error(failure);}));
  ipcMain.handle('vault:locate',(e,id)=>guarded(e,async()=>{shell.showItemInFolder(await getFile(id));}));
  ipcMain.handle('vault:source',(e,id)=>guarded(e,async()=>{await shell.openExternal(validateVideoURL(getItem(id).url).url);}));
  ipcMain.handle('vault:copyFolder',e=>{own(e);clipboard.writeText(db.downloadsDir);});
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  mainWindow=new BrowserWindow({
    width:1200,height:850,minWidth:780,minHeight:540,show:false,title:'Video Vault',backgroundColor:'#f4f6fa',
    autoHideMenuBar:true,icon:join(here,'..','renderer','icon.png'),webPreferences:{preload:join(here,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}
  });
  mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  mainWindow.webContents.on('will-navigate',event=>event.preventDefault());
  mainWindow.once('ready-to-show',()=>mainWindow?.show());
  mainWindow.on('close',event=>{
    if(!quitting&&jobs?.isBusy()){
      const choice=dialog.showMessageBoxSync(mainWindow!,{type:'question',buttons:['Seguir descargando','Salir'],defaultId:0,cancelId:0,message:'Hay una descarga en curso. ¿Quieres interrumpirla y salir?'});
      if(choice===0){event.preventDefault();return;}
      jobs.stopActive();quitting=true;
    }
  });
  mainWindow.on('closed',()=>{mainWindow=null;});
  await mainWindow.loadFile(join(here,'..','renderer','index.html'));
}
app.on('before-quit',e=>{
  if(!quitting&&jobs?.isBusy()){
    const choice=dialog.showMessageBoxSync({type:'question',buttons:['Seguir descargando','Salir'],defaultId:0,cancelId:0,message:'Hay una descarga en curso. ¿Quieres interrumpirla y salir?'});
    if(choice===0){e.preventDefault();return;}
    jobs.stopActive();
  }
  quitting=true;
});
app.on('window-all-closed',()=>app.quit());
