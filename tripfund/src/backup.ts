import {db} from './db'
import {Capacitor} from '@capacitor/core'
import {Filesystem,Directory} from '@capacitor/filesystem'
import {Share} from '@capacitor/share'
const b64=(b:Blob)=>new Promise<string>(r=>{const f=new FileReader();f.onload=()=>r((f.result as string).split(',')[1]);f.readAsDataURL(b)})
/** In the Android app the WebView can't download blobs, so files go to cache and the system share sheet (Save to Files/Drive/WhatsApp). */
async function nativeShare(b:Blob,name:string){const w=await Filesystem.writeFile({path:name,data:await b64(b),directory:Directory.Cache});await Share.share({title:name,url:w.uri})}
export async function saveBlob(b:Blob,name:string){
 if(Capacitor.isNativePlatform()){try{await nativeShare(b,name)}catch{};return}
 const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
export async function shareBlob(b:Blob,name:string,type:string){
 if(Capacitor.isNativePlatform()){await nativeShare(b,name);return true}
 const f=new File([b],name,{type});if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f],title:name});return true};return false}
export async function exportBackup(id:number){const [trip,members,contributions,expenses,logs]=await Promise.all([db.trips.get(id),db.members.where('tripId').equals(id).toArray(),db.contributions.where('tripId').equals(id).toArray(),db.expenses.where('tripId').equals(id).toArray(),db.logs.where('tripId').equals(id).toArray()])
 return new Blob([JSON.stringify({app:'TripFund',version:1,exported:new Date().toISOString(),trip,members,contributions,expenses,logs},null,1)],{type:'application/json'})}
/** Imports as a NEW trip (ids remapped) so an existing trip is never overwritten. */
export async function importBackup(text:string){const d=JSON.parse(text)
 if(d?.app!=='TripFund'||!d.trip||![d.members,d.contributions,d.expenses].every(Array.isArray))throw new Error('This is not a TripFund backup file.')
 const ints=[...d.contributions.map((c:any)=>c.paise),...d.expenses.flatMap((e:any)=>[e.paise,...e.shares.map((s:any)=>s.paise)])]
 if(!ints.every(Number.isInteger))throw new Error('Backup contains invalid amounts.')
 for(const e of d.expenses)if(e.shares.reduce((a:number,s:any)=>a+s.paise,0)!==e.paise)throw new Error(`Expense "${e.title}" shares do not add up.`)
 return db.transaction('rw',[db.trips,db.members,db.contributions,db.expenses,db.logs,db.meta],async()=>{
  const {id:_o,...t}=d.trip;const tid=await db.trips.add({...t,name:t.name});const map:Record<number,number>={}
  for(const m of d.members){const {id,...r}=m;map[id]=await db.members.add({...r,tripId:tid})}
  for(const c of d.contributions){const {id,...r}=c;await db.contributions.add({...r,tripId:tid,memberId:map[c.memberId]})}
  for(const e of d.expenses){const {id,...r}=e;await db.expenses.add({...r,tripId:tid,paidBy:map[e.paidBy],shares:e.shares.map((s:any)=>({...s,memberId:map[s.memberId]}))})}
  for(const l of d.logs??[]){const {id,...r}=l;await db.logs.add({...r,tripId:tid})}
  await db.meta.put({key:'active',value:tid});return tid})}
