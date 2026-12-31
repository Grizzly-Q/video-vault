type VaultVideo = {id:string;url:string;platform:string;quality:string;title:string;status:'queued'|'downloading'|'completed'|'failed';progress:number;error:string|null;bytes:number|null;duration:number|null;created_at:string;completed_at:string|null};
type VaultResult = {ok:boolean;error?:string};
interface Window {
  vault: {
    list():Promise<{videos:VaultVideo[];busy:boolean;folder:string}>;
    download(input:{url:string;quality:string;authorized:boolean}):Promise<VaultResult>;
    copyFolder():Promise<void>;
    open(id:string):Promise<VaultResult>;
    locate(id:string):Promise<VaultResult>;
    source(id:string):Promise<VaultResult>;
  }
}
