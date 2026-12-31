"""Build a per-user Windows x64 installer from the package-win.py payload.

Requires Python 3 and NSIS 3.x (makensis). Works on Windows and Linux.
The installer and uninstaller never remove user media or SQLite data.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import os
import shutil
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--payload", type=Path, default=ROOT / "release" / "Video Vault")
parser.add_argument("--output", type=Path, default=ROOT / "release" / "Video-Vault-0.2.0-Setup-x64.exe")
parser.add_argument("--makensis", default=os.environ.get("MAKENSIS", "makensis"))
opts = parser.parse_args()
payload = opts.payload.resolve()
output = opts.output.resolve()
output.parent.mkdir(parents=True, exist_ok=True)

required = [
    "Video Vault.exe",
    "resources/app/dist/main/index.js",
    "resources/app/dist/renderer/index.html",
    "resources/app/dist/renderer/icon.png",
    "resources/tools/yt-dlp.exe",
    "resources/tools/ffmpeg.exe",
    "resources/tools/ffprobe.exe",
    "resources/tools/node.exe",
]
for path in required:
    if not (payload / path).is_file():
        raise SystemExit("Missing payload: " + path)
files = sorted(p for p in payload.rglob("*") if p.is_file())
dirs = sorted((p for p in payload.rglob("*") if p.is_dir()), key=lambda p: len(p.parts), reverse=True)

def nsis_quote(p):
    s = str(p)
    if any(c in s for c in ('"', '$', '\n', '\r')):
        raise ValueError("Unsupported path: " + s)
    return '"' + s + '"'

def win_rel(p):
    return str(p.relative_to(payload)).replace("/", "\\")

# Single PNG-compressed 256x256 icon in a standard Windows ICO container.
# The existing artwork is used for both desktop and Start-menu shortcuts.
png = (payload / "resources/app/dist/renderer/icon.png").read_bytes()
if png[:8] != b"\x89PNG\r\n\x1a\n" or struct.unpack(">II", png[16:24]) != (256, 256):
    raise SystemExit("Expected 256 x 256 PNG payload icon.")

with TemporaryDirectory(prefix="video-vault-nsis-") as temp:
    temp = Path(temp)
    ico = temp / "Video Vault.ico"
    ico.write_bytes(struct.pack("<HHHBBBBHHII", 0, 1, 1, 0, 0, 0, 0, 1, 32, len(png), 22) + png)
    # The install tree is fixed, and uninstall deletes only known files. Never
    # use RMDir /r or touch APPDATA, where Electron stores the user's library.
    deletions = "\n".join('  Delete "$INSTDIR\\' + win_rel(p) + '"' for p in files)
    removals = "\n".join('  RMDir "$INSTDIR\\' + win_rel(p) + '"' for p in dirs)
    estimated_size = (sum(p.stat().st_size for p in files) + ico.stat().st_size + 1023) // 1024
    script = r'''
Unicode true
Name "Video Vault"
OutFile @OUTPUT@
InstallDir "$LOCALAPPDATA\Programs\Video Vault"
RequestExecutionLevel user
SetCompressor /SOLID zlib
CRCCheck force
BrandingText "Video Vault 0.2.0"
VIProductVersion "0.2.0.0"
VIAddVersionKey /LANG=1033 "ProductName" "Video Vault"
VIAddVersionKey /LANG=1033 "FileDescription" "Video Vault Windows x64 Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "0.2.0"
VIAddVersionKey /LANG=1033 "ProductVersion" "0.2.0"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Video Vault - Grizzly-Q"

!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!include "StrFunc.nsh"
${StrStr}
${UnStrStr}

!define MUI_ICON @ICON@
!define MUI_UNICON @ICON@
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Instalar Video Vault"
!define MUI_WELCOMEPAGE_TEXT "Este asistente instalará Video Vault para tu usuario. No necesitas privilegios de administrador ni instalar dependencias por separado.$\r$\n$\r$\nTus videos y la base de datos se guardan fuera de la carpeta del programa."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Video Vault.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Video Vault"
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Se quitará el programa y sus accesos directos. Tus descargas y la biblioteca local se conservarán."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Function .onInit
  SetShellVarContext current
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Este instalador requiere Windows de 64 bits."
    Abort
  ${EndIf}
  SetRegView 64
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Video Vault"
  nsExec::ExecToStack 'tasklist /FI "IMAGENAME eq Video Vault.exe" /NH'
  Pop $0
  Pop $1
  ${StrStr} $2 $1 "Video Vault.exe"
  StrCmp $2 "" +3
  MessageBox MB_OK|MB_ICONEXCLAMATION "Cierra Video Vault antes de instalar o actualizar."
  Abort
FunctionEnd

Function un.onInit
  SetShellVarContext current
  SetRegView 64
  StrCmp $INSTDIR "$LOCALAPPDATA\Programs\Video Vault" +3
  MessageBox MB_OK|MB_ICONSTOP "No se reconoce la ubicación de instalación."
  Abort
  nsExec::ExecToStack 'tasklist /FI "IMAGENAME eq Video Vault.exe" /NH'
  Pop $0
  Pop $1
  ${UnStrStr} $2 $1 "Video Vault.exe"
  StrCmp $2 "" +3
  MessageBox MB_OK|MB_ICONEXCLAMATION "Cierra Video Vault antes de desinstalar."
  Abort
FunctionEnd

Section "Video Vault"
  SetShellVarContext current
  SetRegView 64
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /r @PAYLOAD@
  File "/oname=Video Vault.ico" @ICON@
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  SetOutPath "$INSTDIR"
  CreateDirectory "$SMPROGRAMS\Video Vault"
  CreateShortCut "$SMPROGRAMS\Video Vault\Video Vault.lnk" "$INSTDIR\Video Vault.exe" "" "$INSTDIR\Video Vault.ico"
  CreateShortCut "$DESKTOP\Video Vault.lnk" "$INSTDIR\Video Vault.exe" "" "$INSTDIR\Video Vault.ico"

  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "DisplayName" "Video Vault"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "DisplayVersion" "0.2.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "Publisher" "Grizzly-Q"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "DisplayIcon" "$INSTDIR\Video Vault.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "EstimatedSize" @SIZE@
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  SetRegView 64
  Delete "$DESKTOP\Video Vault.lnk"
  Delete "$SMPROGRAMS\Video Vault\Video Vault.lnk"
  RMDir "$SMPROGRAMS\Video Vault"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\GrizzlyQ.VideoVault"
@DELETIONS@
  Delete "$INSTDIR\Video Vault.ico"
  Delete "$INSTDIR\Uninstall.exe"
@REMOVALS@
  RMDir "$INSTDIR"
SectionEnd
'''
    script = (script.replace("@OUTPUT@", nsis_quote(output))
              .replace("@PAYLOAD@", nsis_quote(payload / "*"))
              .replace("@ICON@", nsis_quote(ico))
              .replace("@SIZE@", str(estimated_size))
              .replace("@DELETIONS@", deletions)
              .replace("@REMOVALS@", removals))
    nsi = temp / "setup.nsi"
    nsi.write_text(script, encoding="utf-8")
    subprocess.run([opts.makensis, "-V3" if os.name != "nt" else "/V3", str(nsi)], check=True)
print(output, output.stat().st_size)
