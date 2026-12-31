<script lang="ts">
  import { onMount } from 'svelte';
  type Video = {id:string;url:string;platform:string;quality:string;title:string;status:'queued'|'downloading'|'completed'|'failed';progress:number;error:string|null;bytes:number|null;duration:number|null;created_at:string;completed_at:string|null};
  let items = $state<Video[]>([]);
  let folder = $state('');
  let busy = $state(false);
  let link = $state('');
  let quality = $state('1080');
  let authorized = $state(false);
  let message = $state('');
  let search = $state('');
  let platform = $state('Todas');
  let status = $state('Todos');
  let sending = $state(false);
  let copied = $state(false);
  let errorLoading = $state(false);
  const completed = $derived(items.filter(v=>v.status==='completed'));
  const downloadedBytes = $derived(completed.reduce((acc,v)=>acc+(v.bytes||0),0));
  const filtered = $derived(items.filter(v=>
    (platform==='Todas'||v.platform===platform) &&
    (status==='Todos'||(status==='Descargados'&&v.status==='completed')||(status==='Pendientes'&&['queued','downloading'].includes(v.status))||(status==='Errores'&&v.status==='failed')) &&
    (v.title+' '+v.url).toLowerCase().includes(search.toLowerCase())
  ));
  const current = $derived(items.find(v=>v.status==='queued'||v.status==='downloading'));
  function prettyBytes(n:number|null) { if (!n) return '—'; return n>=1024**3 ? (n/1024**3).toFixed(2)+' GB':(n/1024**2).toFixed(1)+' MB'; }
  function prettyDuration(n:number|null) { if (!n) return ''; const s=Math.floor(n); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); }
  function date(value:string) { return new Date(value).toLocaleString('es-PE',{dateStyle:'medium',timeStyle:'short'}); }
  async function refresh() {
    try {
      const data=await window.vault.list(); items=data.videos; busy=data.busy; folder=data.folder; errorLoading=false;
    } catch { errorLoading=true; }
  }
  onMount(()=>{ void refresh(); const timer=setInterval(refresh,1200); return ()=>clearInterval(timer); });
  async function submit(e:SubmitEvent) {
    e.preventDefault(); sending=true; message='';
    try {
      const data=await window.vault.download({url:link,quality,authorized});
      if(!data.ok) throw new Error(data.error||'No se pudo iniciar.');
      link=''; authorized=false; await refresh();
    } catch (e) { message=e instanceof Error?e.message:'No se pudo iniciar.'; }
    finally { sending=false; }
  }
  async function copyFolder() {
    try { await window.vault.copyFolder(); copied=true; setTimeout(()=>{copied=false;},1500); }
    catch { message='Copia la ruta de la carpeta manualmente.'; }
  }
  async function desktopAction(action: 'open'|'locate'|'source', id:string) {
    const result=await window.vault[action](id); if(!result.ok)message=result.error||'No se pudo abrir.';
  }
  function stateLabel(value:string) { return value==='completed'?'Descargado':value==='failed'?'Error':value==='queued'?'En cola':'Descargando'; }
</script>

<svelte:head><title>Video Vault · Biblioteca local</title><meta name="description" content="Tu biblioteca personal de videos autorizados."/></svelte:head>
<div class="shell">
  <aside>
    <div class="brand"><span class="logo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18m-12 0v3h6v-3m-5 5 4 2-4 2z"/></svg></span><div>Video Vault<small>Biblioteca personal</small></div></div>
    <nav><a href="#descarga" class="navlink active"><span>↓</span> Descargar</a><a href="#biblioteca" class="navlink"><span>▤</span> Biblioteca</a></nav>
    <div class="aside-end"><span class="dot"></span> Almacenamiento local<small>SQLite · Solo en tu PC</small></div>
  </aside>
  <main>
    <header><div><span class="eyebrow">TU ESPACIO PERSONAL</span><h1>Biblioteca de videos</h1><p>Descarga, organiza y vuelve a encontrar tus archivos.</p></div><span class="private"><span class="dot"></span> Privado y local</span></header>
    <section id="descarga" class="panel">
      <div class="section-title"><div class="icon-box">↓</div><div><h2>Nueva descarga</h2><p>Enlaces individuales de YouTube o Instagram.</p></div></div>
      <form onsubmit={submit}>
        <label for="url">Enlace del video</label>
        <div class="form-row"><input id="url" type="url" placeholder="https://www.youtube.com/watch?v=…" bind:value={link} required autocomplete="off" /><select aria-label="Calidad" bind:value={quality}><option value="720">Preferir 720p</option><option value="1080">Preferir 1080p</option><option value="best">Mejor disponible</option></select></div>
        <div class="form-bottom"><label class="consent"><input type="checkbox" bind:checked={authorized}/> Tengo permiso para descargar este video.</label><button type="submit" disabled={busy||sending||!authorized||!link}>↓ Descargar MP4</button></div>
      </form>
      {#if message}<p class="alert" role="alert">{message}</p>{/if}
      {#if current}<div class="progress"><div><strong>{stateLabel(current.status)}</strong><span>{Math.round(current.progress)}%</span></div><progress value={current.progress} max="100"></progress><small>Puede tardar mientras se combina el audio y video.</small></div>{/if}
      {#if errorLoading}<p class="alert" role="alert">No se pudo acceder a la biblioteca local.</p>{/if}
    </section>
    <section class="stats" aria-label="Resumen">
      <article><span>VIDEOS DESCARGADOS</span><strong>{completed.length}</strong><small>En tu biblioteca</small></article>
      <article><span>ESPACIO UTILIZADO</span><strong>{downloadedBytes ? prettyBytes(downloadedBytes) : '0 MB'}</strong><small>Archivos en disco</small></article>
      <article><span>PLATAFORMAS</span><strong>{new Set(completed.map(v=>v.platform)).size}<em>/2</em></strong><small>YouTube e Instagram</small></article>
    </section>
    <section class="panel library" id="biblioteca">
      <div class="section-title"><div><h2>Mis videos</h2><p>Tu historial se conserva cuando cierras la aplicación.</p></div><span class="count">{filtered.length} registros</span></div>
      <div class="filters"><input type="search" aria-label="Buscar videos" placeholder="Buscar por título o enlace…" bind:value={search}/><select aria-label="Plataforma" bind:value={platform}><option>Todas</option><option>YouTube</option><option>Instagram</option></select><select aria-label="Estado" bind:value={status}><option>Todos</option><option>Descargados</option><option>Pendientes</option><option>Errores</option></select></div>
      {#if filtered.length===0}
        <div class="empty"><div class="empty-icon">▤</div><h3>{items.length?'Sin resultados':'Tu biblioteca está vacía'}</h3><p>{items.length?'Prueba con otro término o filtro.':'Tu primera descarga aparecerá aquí.'}</p></div>
      {:else}
        <div class="list">
          {#each filtered as v (v.id)}
            <article class="video-row"><div class={["thumb", {instagram:v.platform==='Instagram'}]}>▶</div><div class="video-info"><h3>{v.title}</h3><p>{v.platform} · {date(v.created_at)}{v.duration?' · '+prettyDuration(v.duration):''}{v.bytes?' · '+prettyBytes(v.bytes):''}</p>{#if v.error}<p class="error-message">{v.error}</p>{/if}</div><span class={["badge", {done:v.status==='completed',failed:v.status==='failed'}]}>{stateLabel(v.status)}</span><div class="row-actions">{#if v.status==='completed'}<button class="secondary" onclick={()=>desktopAction('open',v.id)}>Reproducir</button><button class="secondary" onclick={()=>desktopAction('locate',v.id)}>Carpeta</button>{:else if v.status==='failed'}<button class="secondary" onclick={()=>{link=v.url;quality=v.quality;document.getElementById('url')?.focus();}}>Reintentar</button>{/if}<button class="external" onclick={()=>desktopAction('source',v.id)} aria-label="Ver fuente">↗</button></div></article>
          {/each}
        </div>
      {/if}
      <footer><div><span>Carpeta local</span><code>{folder||'Cargando…'}</code></div><button class="secondary" onclick={()=>copyFolder()} disabled={!folder}>{copied?'Copiada':'Copiar ruta'}</button></footer>
    </section>
    <p class="footnote">Los videos se guardan en tu disco; no se envían a un servicio en la nube.</p>
  </main>
</div>
<style>
  :global(*){box-sizing:border-box} :global(html){scroll-behavior:smooth} :global(body){margin:0;background:#f4f6fa;color:#192438;font:15px/1.5 Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif} :global(button),:global(input),:global(select){font:inherit} :global(a){color:inherit;text-decoration:none} .shell{min-height:100vh;display:grid;grid-template-columns:244px 1fr} aside{background:#1d2a39;color:#dce5f3;padding:28px 20px;display:flex;flex-direction:column;position:sticky;top:0;height:100vh} .brand{display:flex;gap:12px;align-items:center;font-size:17px;font-weight:750;letter-spacing:-.3px}.brand small,.aside-end small{display:block;font-size:12px;color:#9baac0;font-weight:400;letter-spacing:0}.logo{display:grid;place-items:center;width:40px;height:40px;background:#d69c46;color:white;border-radius:11px}.logo svg{width:25px}.navlink{display:flex;align-items:center;gap:12px;padding:12px;margin-top:5px;border-radius:8px;font-size:14px}.navlink.active,.navlink:hover{background:#31445a;color:#fff}.navlink span{font-size:20px;}nav{margin-top:42px}.aside-end{margin-top:auto;font-size:13px}.aside-end small{padding-left:15px}.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#33b988;margin-right:6px}.private{color:#46735e;background:#e7f5ed;border:1px solid #cbe9d9;padding:6px 12px;border-radius:20px;font-size:12px;white-space:nowrap;height:fit-content}main{padding:38px clamp(22px,4vw,64px);max-width:1440px;width:100%;margin:auto;align-self:start}header{display:flex;justify-content:space-between;gap:12px;margin-bottom:27px}.eyebrow{color:#607493;font-size:11px;font-weight:750;letter-spacing:1.3px}h1{font-size:32px;letter-spacing:-1.2px;line-height:1.15;margin:7px 0 8px}h2{font-size:19px;letter-spacing:-.4px;margin:0}h3{margin:0}p{margin:0;color:#65748b;font-size:14px}.panel{border:1px solid #e0e5ed;background:white;border-radius:15px;box-shadow:0 2px 8px #12224206;padding:22px;margin-bottom:20px}.section-title{display:flex;align-items:center;gap:12px;justify-content:space-between;margin-bottom:18px}.section-title .icon-box+div{margin-right:auto}.icon-box{display:grid;place-items:center;height:42px;width:42px;background:#fff0da;color:#a16b27;font-size:27px;border-radius:10px}.form-row,.form-bottom,.filters{display:flex;gap:10px;align-items:center}.form-row input,.filters input{flex:1;min-width:0}form>label{display:block;margin-bottom:6px;font-weight:600;font-size:13px}input:not([type=checkbox]),select{border:1px solid #d8e0ec;background:white;color:#25344b;border-radius:8px;padding:11px 12px;outline-offset:3px}input::placeholder{color:#93a0b1}.form-bottom{justify-content:space-between;margin-top:13px}.consent{display:flex;gap:7px;align-items:center;color:#69788c;font-size:12px}.consent input{accent-color:#a16b27}.form-bottom button{background:#a16b27;border:0;color:white;font-weight:650;padding:10px 18px;border-radius:8px;white-space:nowrap;cursor:pointer}.form-bottom button:disabled{background:#d6bc9b;cursor:not-allowed}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:15px;margin-bottom:20px}.stats article{background:white;border:1px solid #e0e5ed;border-radius:12px;padding:19px}.stats article span{display:block;color:#74839a;font-size:10px;font-weight:700;letter-spacing:.7px}.stats strong{display:block;font-size:27px;letter-spacing:-.8px;margin:4px 0}.stats em{font-size:16px;color:#93a0b1;font-style:normal}.stats small{color:#7b899d;font-size:12px}.count{background:#f5f0e7;padding:5px 10px;border-radius:16px;color:#64738a;font-size:12px;white-space:nowrap}.filters{padding-bottom:15px;border-bottom:1px solid #e7ebf2}.filters input,.filters select{font-size:13px;padding:9px 12px}.empty{padding:38px 8px;text-align:center}.empty-icon{width:52px;height:52px;font-size:26px;background:#eef2f9;border-radius:12px;display:grid;place-items:center;margin:0 auto 12px;color:#70839c}.empty h3{font-size:15px;margin-bottom:3px}.video-row{display:flex;gap:12px;align-items:center;border-bottom:1px solid #eef0f4;padding:14px 0}.thumb{height:47px;width:66px;flex-shrink:0;background:#ffeded;color:#d74242;display:grid;place-items:center;border-radius:8px}.thumb.instagram{background:#fae9f3;color:#aa3988}.video-info{flex:1;min-width:0}.video-info h3{font-size:14px;overflow-wrap:anywhere}.video-info p{font-size:11px}.badge{padding:4px 8px;border-radius:7px;background:#fff4ce;color:#94661e;font-size:11px;white-space:nowrap}.badge.done{background:#e3f4eb;color:#26744e}.badge.failed{background:#ffe7e7;color:#ab4242}.row-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.secondary{display:inline-block;color:#53657f;font-size:12px;background:white;border:1px solid #dce3ee;border-radius:7px;padding:6px 10px;cursor:pointer;text-decoration:none;white-space:nowrap}.secondary:hover{background:#eff3fa}.external{color:#53657f;padding:6px;border:0;background:none;cursor:pointer}.error-message,.alert{color:#b34040!important}.alert{margin-top:12px;background:#ffefef;padding:9px 11px;border-radius:8px}footer{margin-top:15px;display:flex;gap:10px;justify-content:space-between;align-items:center}footer span{display:block;font-size:11px;color:#78879b}footer code{font-size:11px;color:#53657f;overflow-wrap:anywhere}.footnote{font-size:12px;text-align:center;color:#8794a6}.progress{margin-top:16px;background:#fff7e8;padding:12px;border-radius:8px;font-size:13px}.progress div{display:flex;justify-content:space-between}.progress progress{width:100%;accent-color:#a16b27}.progress small{color:#66788e}
  @media(max-width:850px){.shell{grid-template-columns:1fr}aside{position:static;height:auto;flex-direction:row;align-items:center;justify-content:space-between;padding:12px 18px}nav{display:flex;margin:0}.navlink{margin:0;padding:6px;gap:6px}.aside-end{display:none}main{padding:25px 18px}.private{display:none}}@media(max-width:580px){.brand small,.navlink span{display:none}.brand{font-size:14px}.logo{width:32px;height:32px}.form-row,.form-bottom,.filters{flex-wrap:wrap}.form-row input,.filters input{flex-basis:100%}.stats{gap:6px}.stats article{padding:10px}.stats strong{font-size:20px}.stats small{display:none}.video-row{flex-wrap:wrap}.row-actions{margin-left:auto}.panel{padding:15px}h1{font-size:27px}}
</style>
