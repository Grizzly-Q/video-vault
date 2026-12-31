# Video Vault

Aplicación de escritorio **local y personal** para descargar videos propios o autorizados de YouTube e Instagram y buscarlos después. Electron + Svelte + TypeScript, yt-dlp, FFmpeg y SQLite. No necesita servidor web, cuentas ni base de datos externa.

## Windows x64: para usar la aplicación

Descarga el instalador **`Video-Vault-0.2.0-Setup-x64.exe`** desde [Releases](https://github.com/Grizzly-Q/video-vault/releases/tag/v0.2.0), ábrelo y sigue el asistente. La instalación por usuario crea accesos directos en el escritorio y el menú Inicio; no requiere permisos de administrador. La desinstalación conserva los videos y la base local.

Si prefieres la versión portable, descarga y extrae todo el ZIP de distribución y abre **Video Vault.exe**. No muevas el ejecutable fuera de su carpeta. Ambas opciones incluyen Node, yt-dlp y FFmpeg, y no requieren ejecutar comandos.

Esta es una versión preliminar sin firma digital. La compilación y el contenido del paquete se verificaron, pero falta probar el instalador y la ejecución real en Windows.

Pega un enlace individual a un video, Short, Reel o publicación con video; elige una calidad preferida, confirma tu autorización y descarga. El historial guarda título, URL de origen, fecha, estado, tamaño y duración. El dashboard ofrece búsqueda, filtros, reproducción con tu reproductor predeterminado y apertura de la carpeta del video en el Explorador.

La biblioteca se guarda en el perfil local de Windows (la ruta exacta aparece en la interfaz). Conserva toda la carpeta de datos si haces copia de seguridad. Las descargas, la base local y las credenciales no se incluyen en Git.

Límites: una descarga a la vez, 500 MiB por archivo final, 2 horas cuando se conoce la duración, sin listas, directos, cookies ni credenciales. Algunas plataformas pueden bloquear o cambiar la compatibilidad.

## Para desarrollo

Requiere Node.js 24, npm, yt-dlp y FFmpeg en PATH (o prepara las dependencias de distribución); Python 3 y curl para generar el ZIP de Windows.

```powershell
npm ci
npm run check
npm test
npm run dev
```

Generar el ZIP de Windows x64 (también desde Linux): `npm run package:win`.
El script descarga versiones fijadas de las dependencias y verifica sus hashes SHA-256. El ZIP queda en `release/`. Las versiones de yt-dlp pueden actualizarse en el script, junto a su hash oficial. El ZIP generado lleva avisos y licencias de terceros.

Generar el instalador `.exe` a partir de la carpeta `release/Video Vault`: instala [NSIS 3.x](https://nsis.sourceforge.io/Download) para desarrollo, comprueba que `makensis` esté en PATH y ejecuta `python scripts/package-installer.py` (en Linux, `python3`). El instalador se genera en `release/` y no modifica el código de la aplicación.

Si probaste Video Vault 0.1, puedes copiar su carpeta `data` cuando ambas aplicaciones estén cerradas a la carpeta de biblioteca de Video Vault, respetando `library.sqlite` y `downloads/`.

No se descargaron videos reales de terceros para verificar el proyecto; usa contenido propio o autorizado, conforme a las condiciones de las plataformas.
