// OpenMapTiles vectors are drawn in the same Web Mercator coordinates as Leaflet
// markers. Using Canvas 2D keeps local files usable without GPU acceleration.
window.addAutumnStreetLayer = function(map, onLoad) {
  const P = window.protomapsL;
  const pack = window.AUTUMN_STREET_TILES;
  const land = (name, fill, filter, minzoom) => ({
    dataLayer:name, filter, minzoom, symbolizer:new P.PolygonSymbolizer({fill})
  });
  const line = (name, color, width, filter, minzoom) => ({
    dataLayer:name, filter, minzoom, symbolizer:new P.LineSymbolizer({color,width,lineCap:"round",lineJoin:"round"})
  });
  const hasClass = (...classes) => (z, feature) => classes.includes(feature.props.class);
  const isPath = hasClass("path","track","pedestrian","cycleway","footway","steps");
  const isRail = hasClass("rail","transit");
  const isMain = hasClass("motorway","trunk","primary","secondary","tertiary");
  const regular = (z,f) => !isPath(z,f) && !isRail(z,f);
  const expand = base => z => Math.min(base*2.7, base*Math.pow(1.16,z-14));
  const paints = [
    land("landuse","#eae6dd",hasClass("residential","commercial","industrial","retail")),
    land("landuse","#dbe9d0",hasClass("park","recreation_ground","grass","cemetery","allotments","national_park")),
    land("landcover","#c4dcb5",hasClass("wood","forest")),
    land("landcover","#dce9cf",hasClass("grass","farmland","wetland")),
    land("park","#d2e5c5"),
    land("water","#a9d5e1"),
    line("waterway","#94c8d8",expand(1.8)),
    land("building","#d6d1c8",undefined,15),
    line("transportation","#a99b85",expand(1.35),isPath),
    line("transportation","#aaa6a0",expand(1.3),isRail),
    line("transportation","#c6c0af",expand(3.4),regular),
    line("transportation","#fffdf3",expand(2.35),regular),
    line("transportation","#cba86a",expand(5),isMain),
    line("transportation","#ffe1a0",expand(3.6),isMain)
  ];
  const font = {fontFamily:'"Microsoft YaHei UI","Microsoft YaHei",sans-serif',labelProps:["name:zh-Hans","name:zh","name","name:latin"],stroke:"#fffdf4",width:2.2};
  const labels = [
    {dataLayer:"water_name", symbolizer:new P.CenteredTextSymbolizer({...font,fontSize:13,fill:"#356a80"})},
    {dataLayer:"transportation_name",symbolizer:new P.LineLabelSymbolizer({...font,fontSize:12,fill:"#554e42",repeatDistance:210})},
    {dataLayer:"poi",minzoom:15,filter:(z,f)=>isNaN(Number(f.props.rank)) || Number(f.props.rank)<(z>=17 ? 14 : 6),
      symbolizer:new P.CenteredTextSymbolizer({...font,fontSize:11,fill:"#47614e"})},
    {dataLayer:"place",symbolizer:new P.CenteredTextSymbolizer({...font,fontSize:13,fill:"#475249"})}
  ];
  const attribution = '<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
  const layer = P.leafletLayer({
    url:pack.template, maxDataZoom:14, levelDiff:1, minZoom:12, maxZoom:18,
    paintRules:paints, labelRules:labels, backgroundColor:"#f3efe5", attribution, noWrap:true,
    updateWhenIdle:true, lang:"zh-CN"
  });
  const stats = new Map();
  let liveTemplate;
  function currentTemplate() {
    if (!liveTemplate) {
      liveTemplate = fetch("https://tiles.openfreemap.org/backup_planet")
        .then(r => r.ok ? r.json() : Promise.reject())
        .then(meta => meta.tiles[0])
        .catch(() => {liveTemplate = undefined; return pack.template;});
    }
    return liveTemplate;
  }
  const source = {
    async get(c, tileSize) {
      const key = [c.z,c.x,c.y].join("/");
      const packed = pack.tiles[key];
      let blobUrl;
      try {
        let tileUrl;
        if (packed) {
          const compressed = Uint8Array.from(atob(packed), ch => ch.charCodeAt(0));
          const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
          blobUrl = URL.createObjectURL(await new Response(stream).blob());
          tileUrl = blobUrl;
        } else {
          tileUrl = await currentTemplate();
        }
        const features = await new P.ZxySource(tileUrl,false).get(c,tileSize);
        const roads = features.get("transportation") || [];
        const names = (features.get("transportation_name") || []).map(f => f.props.name).filter(Boolean);
        stats.set(key, {roads:roads.length, water:(features.get("water") || []).length,
          labels:[...new Set(names)].slice(0,16).join("、"), local:!!packed});
        return features;
      } finally {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
      }
    }
  };
  const view = new P.View(new P.TileCache(source,512),14,1);
  layer.views.set("",view);
  layer.on("tileload", event => {
    const {dataTile:c} = view.dataTileForDisplayTile(event.coords);
    const detail = stats.get([c.z,c.x,c.y].join("/"));
    if (!detail) {
      event.tile.style.visibility="hidden";
      return;
    }
    event.tile.classList.add("street-tile");
    event.tile.dataset.zoom = event.coords.z;
    event.tile.dataset.roads = detail.roads;
    event.tile.dataset.water = detail.water;
    event.tile.dataset.names = detail.labels;
    event.tile.dataset.local = String(detail.local);
    onLoad();
  });
  layer.addTo(map);
};
