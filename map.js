(() => {
 const points=window.AUTUMN_PLACES, $=id=>document.getElementById(id);
 const bounds=L.latLngBounds(points.map(p=>[p.lat,p.lng]));
 const map=L.map('map',{minZoom:9,maxZoom:18,zoomControl:true,zoomSnap:.5,zoomDelta:1,scrollWheelZoom:true,preferCanvas:true,attributionControl:true});
 map.setMaxBounds(bounds.pad(1.8));
 map.attributionControl.addAttribution('<a href="https://openfreemap.org">OpenFreeMap</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>');
 const overviewPane=map.createPane('overview');overviewPane.style.zIndex=180;
 const styles={water:{color:'#a0c5c5',fillColor:'#b6d7d6',fillOpacity:1,weight:.45},park:{color:'#c9d8b7',fillColor:'#dae5cb',weight:.3,fillOpacity:.85},transportation:{color:'#cfb48d',weight:1.1,opacity:.85}};
 L.geoJSON(window.OVERVIEW,{pane:'overview',interactive:false,style:f=>styles[f.properties.k]}).addTo(map);
 const lakeNames=L.layerGroup();
 for(const [name,lat,lng] of [['西湖',30.236,120.148],['湘湖',30.132,120.208],['钱塘江',30.186,120.157]]){
   L.marker([lat,lng],{interactive:false,keyboard:false,icon:L.divIcon({className:'lake-label',html:name,iconSize:[42,18]})}).addTo(lakeNames);
 }
 lakeNames.addTo(map);
 const group=L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:27,disableClusteringAtZoom:15,animate:false,iconCreateFunction:c=>L.divIcon({className:'spot',html:'<span>'+c.getChildCount()+'处</span>',iconSize:[36,36],iconAnchor:[18,18]})});
 const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
 let active=null,opener=null,detailPromise=null,overviewZoom=11;
 $('summary').textContent='杭州五区 · 精选 '+points.length+' 处 · 点图钉看实拍';
 function fullView(){map.fitBounds(bounds,{paddingTopLeft:[46,60],paddingBottomRight:[50,60],maxZoom:13,animate:false});}
 function closeSheet(focus=true){$('sheet').hidden=true;active=null;if(focus&&opener?.isConnected)opener.focus({preventScroll:true});}
 let currentIndex=0,loadId=0,photoTrigger=null;
 function showPhoto(i,retry=false){
   const p=active, photo=p.photos[i], viewer=$('viewer'), large=$('large');
   const request=++loadId;
   currentIndex=i;
   const card=document.querySelectorAll('.photo img')[i];
   large.src=card.complete&&card.naturalWidth?card.currentSrc:photo.preview;
   large.alt=photo.caption;
   large.classList.remove('whole');
   $('fitPhoto').textContent='看全图';
   $('largeText').textContent=p.name+' · '+photo.date+' · '+photo.author;
   $('retryPhoto').hidden=true;
   $('photoIndex').textContent=(i+1)+' / '+p.photos.length;
   $('paging').hidden=p.photos.length<2;
   if(viewer.hidden){photoTrigger=document.activeElement;viewer.hidden=false;$('closePhoto').focus({preventScroll:true});}
   const full=new Image();
   full.onload=()=>{if(request===loadId)large.src=full.src;};
   full.onerror=()=>{if(request===loadId)$('retryPhoto').hidden=false;};
   full.src=photo.src+(retry?'?t='+Date.now():'');
 }
 function closePhoto(){loadId++;$('viewer').hidden=true;$('large').removeAttribute('src');photoTrigger?.focus({preventScroll:true});}
 function stepPhoto(delta){showPhoto((currentIndex+delta+active.photos.length)%active.photos.length);}
 $('nextPhoto').onclick=()=>stepPhoto(1);$('prevPhoto').onclick=()=>stepPhoto(-1);
 $('retryPhoto').onclick=()=>showPhoto(currentIndex,true);
 $('fitPhoto').onclick=()=>{$('fitPhoto').textContent=$('large').classList.toggle('whole')?'铺满屏幕':'看全图';};
 let swipe=null;
 $('viewer').addEventListener('touchstart',e=>{swipe=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});
 $('viewer').addEventListener('touchend',e=>{
   if(!swipe)return;
   const dx=e.changedTouches[0].clientX-swipe[0],dy=e.changedTouches[0].clientY-swipe[1];
   swipe=null;if(Math.abs(dx)>55&&Math.abs(dx)>1.5*Math.abs(dy)&&active.photos.length>1)stepPhoto(dx<0?1:-1);
 },{passive:true});
 $('closePhoto').onclick=closePhoto;
 function openPlace(p,trigger){
   active=p;opener=trigger;
   $('district').textContent=p.district+' · '+p.kind;$('name').textContent=p.name;$('description').textContent=p.description;
   $('precision').textContent=p.precision;$('navigate').href=p.amap;
   const figures=p.photos.map((ph,i)=>{
     const fig=el('figure');fig.className='photo';const btn=el('button');btn.setAttribute('aria-label','放大'+p.name+'照片 '+(i+1));
     const img=el('img');img.alt=ph.caption;img.src=ph.preview;btn.append(img);btn.onclick=()=>showPhoto(i);
     const again=el('button','重新加载照片');again.className='retry-card';again.hidden=true;
     function loadCard(retry){
       again.hidden=true;const card=new Image();
       card.onload=()=>{img.src=card.src;};card.onerror=()=>{again.hidden=false;};
       card.src=ph.thumb+(retry?'?t='+Date.now():'');
     }
     again.onclick=()=>loadCard(true);loadCard(false);
     const cap=el('figcaption',(Number(ph.date.slice(0,4))<2026?'往年实拍 · ':'')+ph.date+' · '+ph.author+' · 图 '+ph.no);
     const src=el('a','小红书找原帖 ↗');src.href=ph.url;src.target='_blank';src.rel='noopener';cap.append(src);
     fig.append(btn,again,cap,el('p',ph.caption.split('。')[0]+'。'));return fig;
   });
   $('photos').replaceChildren(...figures);$('sheet').hidden=false;document.querySelector('.sheet-body').scrollTop=0;$('name').focus({preventScroll:true});
 }
 const marks=[];
 points.forEach((p,i)=>{
   const n=i+1;
   const marker=L.marker([p.lat,p.lng],{title:p.name,alt:p.name,icon:L.divIcon({className:'spot '+(p.kind.includes('银杏')?'gold':''),html:'<span>'+n+'</span>',iconSize:[36,36],iconAnchor:[18,18]})});
   const short={'湘湖罗家坞沿湖步道':'湘湖罗家坞','拱墅运河体育公园':'运河体育公园','朝晖公园银杏林':'朝晖银杏林'};
   const side=p.name.includes('湘湖')?'left':'right';
   marker.bindTooltip(short[p.name]||p.name,{permanent:true,direction:side,offset:[side==='left'?-15:15,0],className:'leaf-label'});
   marker.on('click',()=>openPlace(p,marker.getElement()));marks.push(marker);group.addLayer(marker);
   const b=el('button');b.append(el('b',n),document.createTextNode(p.name));b.onclick=()=>openPlace(p,b);$('picker').append(b);
 });
 map.addLayer(group);fullView();overviewZoom=map.getZoom();
 L.control.scale({imperial:false,maxWidth:70}).addTo(map);
 function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error(src))};document.head.append(s)});}
 function streets(){
   if(detailPromise)return detailPromise;
   $('status').textContent='正在加载街道…';$('status').hidden=false;
   detailPromise=(async()=>{
     await Promise.all([window.AUTUMN_STREET_TILES||script('detail.js?v=4p2'),window.protomapsL||script('assets/street/protomaps-leaflet.js'),window.addAutumnStreetLayer||script('assets/street/streets.js')]);
     window.addAutumnStreetLayer(map,()=>{});$('status').hidden=true;
   })().catch(()=>{detailPromise=null;$('status').textContent='街道加载失败，点此重试';$('status').onclick=streets;});
   return detailPromise;
 }
 map.on('zoomend',()=>{if(map.getZoom()>overviewZoom&&map.getZoom()>=12)streets();if(map.getZoom()>=14)lakeNames.remove();else lakeNames.addTo(map);});
 $('streets').onclick=()=>{const p=active;if(!p)return;closeSheet(false);map.setView([p.lat,p.lng],16,{animate:false});streets();};
 $('close').onclick=()=>closeSheet();$('fit').onclick=()=>{closeSheet(false);fullView();};
 map.on('click',()=>{if(active)closeSheet(false);});document.addEventListener('keydown',event=>{
   if(event.key==='Escape'){if(!$('viewer').hidden)closePhoto();else if(active)closeSheet();}
 });
})();
