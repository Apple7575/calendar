import {assertScope,validId} from './dailyLookModel';
export type DailyLookFilePorts={cacheRoot:string;documentRoot:string;stat:(uri:string)=>{exists:boolean;size:number};ensureDirectory:(uri:string)=>void;copy:(source:string,target:string)=>void};
const slash=(uri:string)=>uri.endsWith('/')?uri:uri+'/';
export function dailyLookFileName(fileName:string):void{
 const match=/^([0-9a-f-]{36})-(face|outfit)-([0-9a-f-]{36})\.jpg$/.exec(fileName);
 if(!match||!validId(match[1])||!validId(match[3]))throw new Error('invalid file name');
}
export function freshDailyLookCache(uri:string,ports:DailyLookFilePorts):{exists:boolean;size:number}{
 const root=slash(ports.cacheRoot);
 if(!uri.startsWith(root)||/[?#%\\]/.test(uri)||uri.slice(root.length).split('/').some(x=>x==='.'||x==='..'||!x))throw new Error('invalid fresh capture');
 const file=ports.stat(uri);if(!file.exists||file.size<=0||file.size>30_000_000)throw new Error('invalid capture size');return file;
}
export function dailyLookDirectory(scope:string,ports:DailyLookFilePorts):string{assertScope(scope);return `${slash(ports.documentRoot)}daily-look/${scope}/`;}
/** Same path/collision/size algorithm is exercised by fake file ports; Expo IO remains device-unverified. */
export function copyDailyLookPhoto(scope:string,source:string,fileName:string,ports:DailyLookFilePorts):void{
 dailyLookFileName(fileName);const input=freshDailyLookCache(source,ports),directory=dailyLookDirectory(scope,ports),target=directory+fileName;
 ports.ensureDirectory(directory);if(ports.stat(target).exists)throw new Error('destination exists');
 ports.copy(source,target);const copied=ports.stat(target);
 if(!copied.exists||copied.size!==input.size)throw new Error('copy failed');
}
