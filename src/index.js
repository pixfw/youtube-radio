const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: {
    "content-type":"application/json; charset=utf-8","cache-control":"no-store",
    "access-control-allow-origin":"*","access-control-allow-methods":"GET, POST, OPTIONS",
    "access-control-allow-headers":"Content-Type"
  }
});
async function youtubeRequest(path, params, apiKey) {
  const url = new URL("https://www.googleapis.com/youtube/v3/" + path);
  for (const [key,value] of Object.entries(params)) if(value!==undefined&&value!==null&&value!=="") url.searchParams.set(key,String(value));
  url.searchParams.set("key",apiKey);
  const response=await fetch(url); const data=await response.json();
  if(!response.ok) throw new Error(data?.error?.errors?.[0]?.reason||"youtube_api_error");
  return data;
}
function formatChannel(item) {
  return {youtube_channel_id:item.id?.channelId||item.id,title:item.snippet?.title||"",description:item.snippet?.description||"",thumbnail_url:item.snippet?.thumbnails?.medium?.url||item.snippet?.thumbnails?.default?.url||""};
}
async function searchChannels(query,apiKey) {
  const input=query.trim();
  const idMatch=input.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{20,})/i);
  const handleMatch=input.match(/(?:youtube\.com\/)?@([a-zA-Z0-9._-]+)/i);
  if(idMatch){const data=await youtubeRequest("channels",{part:"snippet",id:idMatch[1]},apiKey);return(data.items||[]).map(formatChannel);}
  if(handleMatch){const data=await youtubeRequest("channels",{part:"snippet",forHandle:handleMatch[1]},apiKey);if(data.items?.length)return data.items.map(formatChannel);}
  const data=await youtubeRequest("search",{part:"snippet",type:"channel",q:input,maxResults:10},apiKey);
  return(data.items||[]).map(formatChannel).filter(item=>item.youtube_channel_id);
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(request.method==="OPTIONS")return new Response(null,{headers:{"access-control-allow-origin":"*","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"Content-Type","access-control-max-age":"86400"}});
  if(url.pathname==="/api/health"&&request.method==="GET")return json({ok:true,service:"youtube-radio-api",database:Boolean(env.DB),youtube:Boolean(env.YOUTUBE_API_KEY)});
  if(url.pathname==="/api/channels"&&request.method==="GET"){
   if(!env.DB)return json({error:"D1 binding DB is not configured"},503);
   try{const result=await env.DB.prepare("SELECT id,youtube_channel_id,title,description,thumbnail_url,category,created_at FROM channels WHERE is_active=1 ORDER BY title COLLATE NOCASE").all();return json({channels:result.results||[]});}
   catch{return json({error:"Database query failed"},500);}
  }
  const videosMatch=url.pathname.match(/^\/api\/channels\/(\d+)\/videos$/);
  if(videosMatch&&request.method==="GET"){
   if(!env.DB)return json({error:"D1 binding DB is not configured"},503);
   if(!env.YOUTUBE_API_KEY)return json({error:"Falta configurar YOUTUBE_API_KEY."},503);
   try{
    const channel=await env.DB.prepare("SELECT id,youtube_channel_id,title FROM channels WHERE id=? AND is_active=1").bind(Number(videosMatch[1])).first();
    if(!channel)return json({error:"Canal no encontrado."},404);
    const details=await youtubeRequest("channels",{part:"contentDetails",id:channel.youtube_channel_id},env.YOUTUBE_API_KEY);
    const uploads=details.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if(!uploads)return json({error:"No se encontró la lista de videos del canal."},404);
    const list=await youtubeRequest("playlistItems",{part:"snippet,contentDetails",playlistId:uploads,maxResults:25},env.YOUTUBE_API_KEY);
    const videos=(list.items||[]).map(item=>({
      video_id:item.contentDetails?.videoId,
      title:item.snippet?.title||"Video sin título",
      description:item.snippet?.description||"",
      thumbnail_url:item.snippet?.thumbnails?.medium?.url||item.snippet?.thumbnails?.default?.url||"",
      published_at:item.contentDetails?.videoPublishedAt||item.snippet?.publishedAt||""
    })).filter(video=>video.video_id);
    return json({channel,uploads_playlist_id:uploads,videos});
   }catch(error){return json({error:"No se pudo obtener la lista de videos.",detail:error.message},502);}
  }
  if(url.pathname==="/api/search"&&request.method==="GET"){
   if(!env.YOUTUBE_API_KEY)return json({error:"Falta configurar el secreto YOUTUBE_API_KEY en el Worker."},503);
   const q=(url.searchParams.get("q")||"").trim();
   if(q.length<2||q.length>150)return json({error:"Escribe al menos 2 caracteres (máximo 150)."},400);
   try{return json({channels:await searchChannels(q,env.YOUTUBE_API_KEY)});}
   catch(error){return json({error:"No se pudo consultar YouTube.",detail:error.message},502);}
  }
  if(url.pathname==="/api/channels"&&request.method==="POST"){
   if(!env.DB)return json({error:"D1 binding DB is not configured"},503);
   if(!env.YOUTUBE_API_KEY)return json({error:"Falta configurar YOUTUBE_API_KEY."},503);
   let body;try{body=await request.json();}catch{return json({error:"JSON inválido."},400);}
   const id=String(body?.youtube_channel_id||"").trim();
   if(!/^UC[a-zA-Z0-9_-]{20,}$/.test(id))return json({error:"Identificador de canal no válido."},400);
   try{
    const data=await youtubeRequest("channels",{part:"snippet",id},env.YOUTUBE_API_KEY);
    if(!data.items?.length)return json({error:"Canal no encontrado."},404);
    const channel=formatChannel(data.items[0]);
    await env.DB.prepare("INSERT INTO channels (youtube_channel_id,title,description,thumbnail_url) VALUES (?,?,?,?) ON CONFLICT(youtube_channel_id) DO UPDATE SET title=excluded.title,description=excluded.description,thumbnail_url=excluded.thumbnail_url,is_active=1,updated_at=datetime('now')").bind(channel.youtube_channel_id,channel.title,channel.description,channel.thumbnail_url).run();
    return json({ok:true,channel},201);
   }catch(error){return json({error:"No se pudo guardar el canal.",detail:error.message},502);}
  }
  if(url.pathname.startsWith("/api/"))return json({error:"Not found"},404);
  if(env.ASSETS)return env.ASSETS.fetch(request);
  return json({error:"Static assets binding is not configured"},503);
 }
};
