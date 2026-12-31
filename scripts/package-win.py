"""Produce an offline Windows x64 app from official, pinned dependencies.
Run after npm run build. Requires Python 3 and curl (only to build)."""
from pathlib import Path
import argparse, hashlib, json, shutil, subprocess, zipfile
ROOT=Path(__file__).resolve().parents[1]
args=argparse.ArgumentParser()
args.add_argument('--cache',type=Path,default=ROOT/'release'/'cache')
opts=args.parse_args()
cache=opts.cache.resolve(); cache.mkdir(parents=True,exist_ok=True)
assets={
 'electron-win.zip':('https://github.com/electron/electron/releases/download/v45.8.3/electron-v45.8.3-win32-x64.zip','ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600'),
 'yt-dlp.exe':('https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp.exe','4ecf269cf8d492df9a1e5c8b52658a2b531bb18cb7739045229707fa3d8c76b6'),
 'node.exe':('https://nodejs.org/dist/v24.24.0/win-x64/node.exe','48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'),
 'ffmpeg-win-pinned.zip':('https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/autobuild-2026-12-30-12-43/ffmpeg-n8.1.4-54-gc9f829d653-win64-lgpl-shared-8.1.zip','49bb8e697667f0373ece75c10996d8ee6702017eda3c00d30167641a59c8efcc')
}
def sha(p):
 with p.open('rb') as h:return hashlib.file_digest(h,'sha256').hexdigest()
def download(name,url,digest=None):
 p=cache/name
 if not p.exists() or (digest and sha(p)!=digest):
  temp=p.with_suffix(p.suffix+'.partial')
  subprocess.run(['curl','-fL','--retry','2','--max-time','300','-o',str(temp),url],check=True)
  if digest and sha(temp)!=digest:raise RuntimeError('Checksum incorrecto: '+name)
  temp.replace(p)
 if digest and sha(p)!=digest:raise RuntimeError('Checksum incorrecto: '+name)
 return p
for name,(url,digest) in assets.items():download(name,url,digest)
release=ROOT/'release';release.mkdir(exist_ok=True)
folder=release/'Video Vault'
if folder.exists():shutil.rmtree(folder)
folder.mkdir()
with zipfile.ZipFile(cache/'electron-win.zip') as z:z.extractall(folder)
(folder/'electron.exe').rename(folder/'Video Vault.exe')
appdir=folder/'resources'/'app'
appdir.mkdir()
meta=json.loads((ROOT/'package.json').read_text())
(appdir/'package.json').write_text(json.dumps({k:meta[k] for k in ['name','productName','version','main','type','description']},indent=2),encoding='utf-8')
shutil.copytree(ROOT/'dist',appdir/'dist')
tools=folder/'resources'/'tools';tools.mkdir()
shutil.copy2(cache/'yt-dlp.exe',tools/'yt-dlp.exe')
shutil.copy2(cache/'node.exe',tools/'node.exe')
notices=folder/'licenses';notices.mkdir()
# Include executable/DLL files from the shared FFmpeg LGPL build and its license.
with zipfile.ZipFile(cache/'ffmpeg-win-pinned.zip') as z:
 for name in z.namelist():
  p=Path(name)
  if len(p.parts)==3 and p.parts[1]=='bin' and p.suffix.lower() in ['.dll','.exe'] and p.name!='ffplay.exe':
   with z.open(name) as f, (tools/p.name).open('wb') as out:shutil.copyfileobj(f,out)
  if p.name in ['LICENSE.txt','README.txt','COPYING.LGPLv2.1','COPYING.LGPLv3','COPYING.GPLv2','COPYING.GPLv3'] and len(p.parts)==2:
   (notices/('FFmpeg-'+p.name)).write_bytes(z.read(name))
for name,url in {
 'Node-LICENSE.txt':'https://raw.githubusercontent.com/nodejs/node/v24.24.0/LICENSE',
 'yt-dlp-LICENSE.txt':'https://raw.githubusercontent.com/yt-dlp/yt-dlp/2026.12.12/LICENSE',
 'yt-dlp-THIRD_PARTY_LICENSES.txt':'https://raw.githubusercontent.com/yt-dlp/yt-dlp/2026.12.12/THIRD_PARTY_LICENSES.txt'
}.items():shutil.copy2(download(name,url),notices/name)
(notices/'FUENTES.txt').write_text('''Dependencias de terceros, sin modificar:
Electron 45.8.3: https://github.com/electron/electron/tree/v45.8.3
Node.js 24.24.0: https://github.com/nodejs/node/tree/v24.24.0
yt-dlp 2026.12.12 (incluye los componentes de su ejecutable): https://github.com/yt-dlp/yt-dlp/tree/2026.12.12
Fuentes de sus dependencias: véanse THC/THIRD_PARTY_LICENSES.txt y https://github.com/yt-dlp/yt-dlp/blob/2026.12.12/pyproject.toml
FFmpeg LGPL 8.1.4-54-gc9f829d653 (compilación compartida): https://github.com/FFmpeg/FFmpeg/tree/c9f829d653
Compilación y fuentes de dependencias: https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/tag/autobuild-2026-12-30-12-43
Electron y Chromium incluyen además LICENSE y LICENSES.chromium.html en la carpeta principal.
'''.replace('THC/',''),encoding='utf-8')
(folder/'LEEME.txt').write_text('''VIDEO VAULT 0.2 — Windows x64
1. Extrae TODO el ZIP en una carpeta (por ejemplo Documentos).
2. Haz doble clic en Video Vault.exe. No requiere Node, FFmpeg ni yt-dlp instalados.
3. Puedes crear un acceso directo a ese archivo; conserva la carpeta completa.
La aplicación no está firmada digitalmente. Windows puede mostrar una advertencia de SmartScreen.
Los videos y SQLite se guardan en tu perfil de Windows, independientemente de esta carpeta.
Usa únicamente enlaces individuales propios o autorizados y que se puedan descargar.
''',encoding='utf-8')
required=['yt-dlp.exe','ffmpeg.exe','ffprobe.exe','node.exe']
for name in required:
 if not (tools/name).is_file():raise RuntimeError('Falta '+name)
# Nothing from the user's library, caches, Git metadata or environment is bundled.
target=release/'Video-Vault-0.2-Windows-x64.zip'
with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 for f in sorted(folder.rglob('*')):
  if f.is_file():z.write(f,f.relative_to(release).as_posix())
with zipfile.ZipFile(target) as z:
 if z.testzip():raise RuntimeError('ZIP corrupto')
print(target, target.stat().st_size, sha(target))
