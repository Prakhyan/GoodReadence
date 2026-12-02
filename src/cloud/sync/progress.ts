import type {BookMetadata,SyncedBook} from '../types/CloudStorageProvider.js';
import {stable,sha} from './merge.js';
export function position(book:BookMetadata){return {last:Number(book.last)||0,scroll:Number(book.scroll)||0,epOffset:Number(book.epOffset)||0,...(book.epAnchor?{epAnchor:book.epAnchor}:{})}}
export function differentPosition(local:BookMetadata,remote:BookMetadata){const a=position(local),b=position(remote);return a.last!==b.last||!!(local.format==='epub'&&(stable(a.epAnchor)!==stable(b.epAnchor)||Math.abs(a.scroll-b.scroll)>100||Math.abs(a.epOffset-b.epOffset)>100))}
export async function progressKey(book:BookMetadata){return sha(stable({id:book.id,position:position(book),clock:book.grClock}))}
export interface ProgressChoice {key:string;bookId:string;title:string;format:string;local:ReturnType<typeof position>;remote:ReturnType<typeof position>;modifiedAt:number;remoteClock:Record<string,number>;remoteBook:SyncedBook;deferred?:boolean}
