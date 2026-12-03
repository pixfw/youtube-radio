const API_BASE="";
const statusEl=document.querySelector("#api-status");
const channelsEl=document.querySelector("#channels");
const refreshButton=document.querySelector("#refresh-button");
const searchForm=document.querySelector("#search-form");
const searchInput=document.querySelector("#search-input");
const searchButton=document.querySelector("#search-button");
const searchMessage=document.querySelector("#search-message");
const searchResults=document.querySelector("#search-results");
const videosEl=document.querySelector("#recent-videos");
const playerEl=document.querySelector("#player");
let currentChannelId=null;
let currentUploadsPlaylist=null;
let currentChannelTitle="";

async function loadChannels(){
 statusEl.textContent="Consultando API…";
 try{const response=await fetch(API_BASE+"/api/channels");if(!response.ok)throw new Error("HTTP "+response.status);
 const data=await response.json();statusEl.textContent="API conectada";renderChannels(data.channels||[]);}
 catch{statusEl.textContent="API no disponible";channelsEl.innerHTML='<p class="empty">No se pudo consultar la biblioteca. Verifica el Worker y D1.</p>';}
}
function makeChannelCard(channel,label,onAction){
 const card=document.createElement("article");card.className="channel";
 const image=document.createElement("img");image.alt="";image.src=channel.thumbnail_url||"";image.loading="lazy";
 const copy=document.createElement("span");copy.className="channel-copy";
 const title=document.createElement("strong");title.textContent=channel.title;
 const description=document.createElement("small");description.textContent=channel.description||"Canal de YouTube";
 copy.append(title,description);
 const button=document.createElement("button");button.className="add-channel";button.type="button";button.textContent=label;button.addEventListener("click",onAction);
 card.append(image,copy,button);return card;
}
function renderChannels(channels){
 channelsEl.replaceChildren();
 if(!channels.length){channelsEl.innerHTML='<p class="empty">Todavía no hay canales. Busca uno arriba para agregarlo.</p>';return;}
 for(const channel of channels)channelsEl.append(makeChannelCard(channel,"Reproducir",()=>playChannel(channel)));
}
function playVideo(video){
 if(!currentUploadsPlaylist)return;
 const frame=document.createElement("iframe");
 frame.src="https://www.youtube.com/embed/"+encodeURIComponent(video.video_id)+"?autoplay=1&list="+encodeURIComponent(currentUploadsPlaylist);
 frame.title=video.title+" — "+currentChannelTitle;
 frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
 frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";
 playerEl.replaceChildren(frame);
 document.querySelector("#now-playing").textContent=video.title;
 document.querySelector("#player-help").textContent="Reproduciendo un video de "+currentChannelTitle+". Puedes elegir otro en la lista; YouTube conserva la lista del canal para continuar.";
}
async function playChannel(channel){
 currentChannelId=channel.id;currentUploadsPlaylist=null;currentChannelTitle=channel.title;
 document.querySelector("#now-playing").textContent=channel.title;
 document.querySelector("#player-help").textContent="Cargando los videos recientes del canal…";
 videosEl.innerHTML='<p class="empty">Consultando videos…</p>';
 playerEl.innerHTML='<div class="player-placeholder">▶</div>';
 try{
  const response=await fetch(API_BASE+"/api/channels/"+encodeURIComponent(channel.id)+"/videos");
  const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudieron cargar los videos.");
  if(currentChannelId!==channel.id)return;
  if(!data.videos?.length){videosEl.innerHTML='<p class="empty">Este canal no tiene videos públicos disponibles.</p>';document.querySelector("#player-help").textContent="No hay videos disponibles para reproducir.";return;}
  currentUploadsPlaylist=data.uploads_playlist_id;
  document.querySelector("#player-help").textContent="Selecciona cualquier video de la lista para reproducirlo. Al terminar, YouTube puede continuar con los siguientes videos del canal.";
  videosEl.replaceChildren();
  for(const video of data.videos){
   const item=document.createElement("button");item.type="button";item.className="video-item";item.addEventListener("click",()=>playVideo(video));
   const thumb=document.createElement("img");thumb.src=video.thumbnail_url||"";thumb.alt="";thumb.loading="lazy";
   const info=document.createElement("span");info.className="video-info";
   const title=document.createElement("strong");title.textContent=video.title;
   const date=document.createElement("small");date.textContent=video.published_at?new Date(video.published_at).toLocaleDateString("es-EC"):"";
   info.append(title,date);item.append(thumb,info);videosEl.append(item);
  }
  playVideo(data.videos[0]);
 }catch(error){videosEl.innerHTML='<p class="empty"></p>';videosEl.firstChild.textContent=error.message;document.querySelector("#player-help").textContent="No se pudo iniciar la lista de reproducción.";}
}
async function searchYouTube(event){
 event.preventDefault();const query=searchInput.value.trim();if(query.length<2)return;
 searchButton.disabled=true;searchButton.textContent="Buscando…";searchMessage.textContent="Consultando YouTube…";searchResults.replaceChildren();
 try{const response=await fetch(API_BASE+"/api/search?q="+encodeURIComponent(query));const data=await response.json();if(!response.ok)throw new Error(data.error||"Error al buscar.");
 const channels=data.channels||[];if(!channels.length){searchMessage.textContent="No se encontraron canales. Prueba con otro nombre o URL.";return;}
 searchMessage.textContent="Se encontraron "+channels.length+" canales:";
 for(const channel of channels){let card;card=makeChannelCard(channel,"Agregar",()=>saveChannel(channel.youtube_channel_id,card));searchResults.append(card);}
 }catch(error){searchMessage.textContent=error.message;}
 finally{searchButton.disabled=false;searchButton.textContent="Buscar";}
}
async function saveChannel(channelId,card){
 const button=card.querySelector("button");button.disabled=true;button.textContent="Guardando…";
 try{const response=await fetch(API_BASE+"/api/channels",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({youtube_channel_id:channelId})});
 const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo guardar.");
 button.textContent="Agregado";searchMessage.textContent="Canal agregado: "+data.channel.title;await loadChannels();}
 catch(error){button.disabled=false;button.textContent="Reintentar";searchMessage.textContent=error.message;}
}
searchForm.addEventListener("submit",searchYouTube);
refreshButton.addEventListener("click",loadChannels);
loadChannels();
