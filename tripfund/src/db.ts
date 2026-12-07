import Dexie,{Table} from 'dexie'
export interface Trip{id?:number;name:string;start:string;end:string;created:number}
export interface Member{id?:number;tripId:number;name:string;organizer:boolean}
export interface Contribution{id?:number;tripId:number;memberId:number;paise:number;date:string;note:string;kind:'initial'|'additional'}
export interface Share{memberId:number;paise:number}
export interface Expense{id?:number;tripId:number;title:string;paise:number;date:string;time:string;note:string;paidBy:number;shares:Share[];split:'equal'|'custom'}
export interface Log{id?:number;tripId:number;ts:number;text:string}
class DB extends Dexie{
 trips!:Table<Trip,number>;members!:Table<Member,number>;contributions!:Table<Contribution,number>
 expenses!:Table<Expense,number>;logs!:Table<Log,number>;meta!:Table<{key:string;value:any},string>
 constructor(){super('tripfund');this.version(1).stores({trips:'++id',members:'++id,tripId',contributions:'++id,tripId,memberId',expenses:'++id,tripId,date',logs:'++id,tripId',meta:'key'})}
}
export const db=new DB()
export const logAct=(tripId:number,text:string)=>db.logs.add({tripId,ts:Date.now(),text})
