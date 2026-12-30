import { ANIME_PLAYER_ORIGIN } from './animePlayback.js';

export const ANILIST_GRAPHQL = 'https://graphql.anilist.co';
export const MANGA_PAGE_SIZE = 18;
// Only fetch the current page of public metadata; no account, scraping, or bulk storage.
const CATALOG_QUERY = `query MangaCatalog($page:Int!,$search:String,$sort:[MediaSort]){
 Page(page:$page,perPage:18){
  pageInfo{hasNextPage}
  media(type:MANGA,format_in:[MANGA,ONE_SHOT],isAdult:false,search:$search,sort:$sort){
   id type format isAdult title{english romaji native} coverImage{large} startDate{year} status chapters
  }
 }
}`;

const validId = id => Number.isSafeInteger(id) && id > 0;
export function mapManga(media){
 if(!media||!validId(media.id)||media.type!=='MANGA'||media.isAdult!==false||!['MANGA','ONE_SHOT'].includes(media.format))return null;
 const title=[media.title?.english,media.title?.romaji,media.title?.native].find(t=>typeof t==='string'&&t.trim());
 if(!title)return null;
 let cover=null;
 try{const u=new URL(media.coverImage?.large);if(u.protocol==='https:'&&!u.username&&!u.password)cover=u.href;}catch{}
 return {id:media.id,title:title.trim(),cover,year:Number.isInteger(media.startDate?.year)?media.startDate.year:null,
  chapters:validId(media.chapters)?media.chapters:null,status:typeof media.status==='string'?media.status:null,format:media.format};
}

export async function fetchMangaPage({query='',page=1,signal,fetcher=fetch}={}){
 if(!Number.isSafeInteger(page)||page<1||page>Math.floor(5000/MANGA_PAGE_SIZE))throw Error('Invalid catalog page.');
 const search=String(query).trim().slice(0,100);
 const response=await fetcher(ANILIST_GRAPHQL,{
  method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
  credentials:'omit',signal,
  body:JSON.stringify({query:CATALOG_QUERY,variables:{page,search:search||null,sort:[search?'SEARCH_MATCH':'POPULARITY_DESC']}})
 });
 if(response.status===429)throw Error('The manga catalog is temporarily rate-limited. Please wait a minute before trying again.');
 if(!response.ok)throw Error('The manga catalog is unavailable right now. Please try again.');
 const data=await response.json();
 const result=data?.data?.Page;
 if(data?.errors?.length||!Array.isArray(result?.media)||typeof result.pageInfo?.hasNextPage!=='boolean')throw Error('The manga catalog returned an unexpected response. Please try again.');
 const unique=new Map();
 for(const media of result.media){const item=mapManga(media);if(item&&!unique.has(item.id))unique.set(item.id,item);}
 return {items:[...unique.values()],hasMore:result.pageInfo.hasNextPage===true&&page<Math.floor(5000/MANGA_PAGE_SIZE)};
}

// AniList IDs are intentionally separate from all AlanFlix TMDB identities.
// Chapter IDs are provider-specific tokens, not numeric chapter indexes.
// The documented route without a chapter token opens the first chapter.
export function mangaReaderURL(id){
 if(!validId(id))return '';
 const url=new URL('/embed/manga/'+id,ANIME_PLAYER_ORIGIN);
 url.search=new URLSearchParams({next:'1',accent:'e50914'});
 return url.href;
}
