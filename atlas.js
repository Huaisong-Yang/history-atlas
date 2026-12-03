"use strict";

const $ = (id) => document.getElementById(id);
const svg = (tag, attributes = {}, content) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  if (content !== undefined) el.textContent = content;
  return el;
};
const html = (tag, content, className) => {
  const el = document.createElement(tag);
  if (content !== undefined) el.textContent = content;
  if (className) el.className = className;
  return el;
};
const ATLASES = {
  world: {
    kicker:"WORLD HISTORY", title:["世界","历史"], intro:"从早期文明到当代，沿时间轴对照不同地区的政权、交流与转折。",
    periods:WORLD_HISTORY, eras:WORLD_ERAS, initial:1500, projection:[-180,2.5,84,2.92], graticule:[30,20],
    land:WORLD_LAND, admin:WORLD_ADMIN, showAdmin:false, reference:"现代国界参照", credit:"陆地及现代参照：Natural Earth · 历史色块只展示部分代表性政权",
    marks:[[-3000,"前3000"],[117,"罗马"],[750,"中古"],[1500,"跨洋交流"],[1914,"世界大战"],[2020,"2020"]],
    geography:[[-145,10,"太 平 洋"],[-43,8,"大 西 洋"],[77,-26,"印 度 洋"],[158,16,"太 平 洋"]],
  },
  china: {
    kicker:"CHINESE HISTORY", title:["中国","历史"], intro:"从史前文化到当代，细看历代政权的疆域变迁、都城和关键事件。",
    periods:HISTORY, eras:ERAS, initial:742, projection:[68,12.5,56.5,10], graticule:[5,5],
    land:LAND, admin:PROVINCES.map(([code,name,,anchor,polygons])=>[code,name,anchor,polygons]), showAdmin:true, reference:"现代省级参照",
    credit:"底图：Natural Earth · 现代区划：DataV · 历史疆域：教学示意",
    marks:[[-3000,"前3000"],[-260,"战国"],[229,"三国"],[742,"盛唐"],[1421,"明"],[2020,"2020"]],
    geography:[[93,49,"阿尔泰山脉"],[83,35,"青藏高原"],[98,27,"横断山脉"],[115.6,26,"长江"],[127,36,"黄海"],[126.5,25,"东海"],[112.8,17.3,"南海"],[132,41,"日本海"]],
  },
  japan: {
    kicker:"JAPANESE HISTORY", title:["日本","历史"], intro:"从绳文聚落到幕府与战后日本，沿着列岛地图追踪都城和权力的变迁。",
    periods:JAPAN_HISTORY, eras:JAPAN_ERAS, initial:1575, projection:[116,22,48,17], graticule:[5,5],
    land:LAND, admin:JAPAN_ADMIN, showAdmin:true, reference:"都道府县参照",
    credit:"底图：Natural Earth · 都道府县：日本国土地理院「地球地図日本」／Data of Japan",
    marks:[[-3000,"绳文"],[710,"奈良"],[1185,"镰仓"],[1575,"战国"],[1869,"明治"],[2019,"2019"]],
    geography:[[132,40,"日本海"],[144,30,"太平洋"],[125,28,"东海"],[127,35,"朝鲜半岛"]],
  },
};
const requestedEdition = new URLSearchParams(location.search).get("atlas");
const edition = Object.hasOwn(ATLASES,requestedEdition) ? requestedEdition : "world";
const atlas = ATLASES[edition];
const periods = atlas.periods, eras = atlas.eras;
const [x0,xScale,y0,yScale] = atlas.projection;
const x = (longitude) => (longitude - x0) * xScale;
const y = (latitude) => (y0 - latitude) * yScale;
const points = (text) => text.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
const line = (coordinates) => coordinates.map(([lon, lat], i) =>
  `${i ? "L" : "M"}${x(lon).toFixed(2)},${y(lat).toFixed(2)}`).join("");
const geoPath = (polygons) => polygons.flatMap((polygon) => polygon.map((ring) => line(ring) + "Z")).join("");
const adminByCode = new Map(atlas.admin.map(([code,,,polygons])=>[code,polygons]));
const shape = (outline) => Array.isArray(outline) ? geoPath(outline.flatMap((code)=>adminByCode.get(code) ?? [])) :
  outline.split("|").map((ring) => line(points(ring)) + "Z").join("");
const last = periods.length - 1;
const firstOfEra = eras.map((_, era) => periods.findIndex((period) => period.era === era));
const speeds = [1, 1.5, 2, 0.5];
const abbrevs = new Map([
  ["唐在西域的都护府影响区", "西域都护府"],["西域都护府影响区", "西域都护府"],
  ["中华民国（大陆主要范围）", "中华民国"],["日军占领与伪政权区", "日军占领等"],
  ["大顺等过渡势力", "大顺等"],["南明及明系势力", "南明等"],["台湾（日治时期）", "台湾"],
]);
const map = $("map");
const zoomLevels = [1,1.5,2.2,3.2,4.8,7];
let zoomLevel = 0, center = [450,210], showProvinces = atlas.showAdmin, drag = null, skipMapClick = false;
const provinceAnchors = {
  "内蒙古":[112.8,44],"河北":[114.7,38.5],"甘肃":[101.5,38.8],"宁夏":[106.25,37.3],
  "北京":[116.35,40.28],"天津":[117.33,39.03],"重庆":[107.95,29.85],
};
let current = periods.findIndex((period) => period.year === atlas.initial);
let selected = null;
let timer = null;
let speedIndex = 0;
let regionElements = [];
let openCapital = null;

function renderBase() {
  document.documentElement.dataset.edition = edition;
  if (edition !== "world") document.title = `History Atlas · ${atlas.title.join("")}`;
  $("title").replaceChildren(document.createTextNode(atlas.title[0]),html("span",atlas.title[1]));
  $("edition-kicker").textContent = atlas.kicker;
  $("edition-intro").textContent = atlas.intro;
  document.querySelector(`.edition-nav [data-edition="${edition}"]`).setAttribute("aria-current","page");
  $("map-credit").textContent = atlas.credit;
  $("province-toggle").textContent = atlas.reference;
  $("province-toggle").title = `显示或隐藏${atlas.reference}`;
  $("province-toggle").setAttribute("aria-pressed",String(showProvinces));
  $("reference-key").textContent = atlas.reference;
  $("province-lines").classList.toggle("layer-off",!showProvinces);
  const path = geoPath(atlas.land);
  $("land").setAttribute("d", path);
  $("land-mask").setAttribute("d", path);
  for (const [code,name,,polygons] of atlas.admin) {
    $("province-lines").append(svg("path",{d:geoPath(polygons),"data-code":code},undefined));
    $("province-lines").lastChild.append(svg("title",{},name));
  }
  const [lonStep,latStep] = atlas.graticule;
  const maxLon = x0+900/xScale, minLat = y0-420/yScale;
  for (let lon = Math.ceil(x0/lonStep)*lonStep; lon <= maxLon; lon += lonStep) {
    $("graticule").append(svg("path", {d:line([[lon,minLat],[lon,y0]])}));
  }
  for (let lat = Math.ceil(minLat/latStep)*latStep; lat <= y0; lat += latStep) {
    $("graticule").append(svg("path", {d:line([[x0,lat],[maxLon,lat]])}));
  }
  const rivers = [
    "96,34.7 98.5,34.8 101,33.8 102.7,35.4 103.8,36.1 104.4,37.8 106.2,39 106.5,40.6 109.7,40.7 111,39.7 110.6,37 110.3,34.7 112.8,34.8 115,35.4 117,36.6 119,37.7",
    "91.4,33.7 94.7,33.3 96.8,32.1 99.2,30.4 99.6,28.1 101.8,26.6 103.3,27.1 104.6,28.7 106.6,29.6 108.5,30.3 111.3,30.5 113,29.4 114.3,30.6 116.1,29.8 118.8,32.1 121.8,31.4",
    "103,25.3 106.7,24.3 108,23.6 111.3,23.4 113.5,22.1",
  ];
  if (edition === "china") for (const river of rivers) $("rivers").append(svg("path",{d:line(points(river))}));
  for (const [lon,lat,name] of atlas.geography) {
    $("geo-labels").append(svg("text",{x:x(lon),y:y(lat),class:"geo-label"},name));
  }
}

const getCapital = (period,region,index) => edition === "china" ? capitalFor(period,region,index) : region.capital;
const getLocation = (capital) => capital.location || capitalLocation(capital);

function mapBounds() {
  const zoom = zoomLevels[zoomLevel];
  const w = 900/zoom, h = 420/zoom;
  return [center[0]-w/2,center[1]-h/2,w,h];
}

function setView(level, target = center) {
  zoomLevel = Math.max(0,Math.min(zoomLevels.length-1,level));
  const [, ,w,h] = mapBounds();
  center = [Math.max(w/2,Math.min(900-w/2,target[0])),Math.max(h/2,Math.min(420-h/2,target[1]))];
  map.setAttribute("viewBox",mapBounds().join(" "));
  map.classList.toggle("zoomed",zoomLevel>0);
  $("zoom-in").disabled = zoomLevel === zoomLevels.length-1;
  $("zoom-out").disabled = $("zoom-reset").disabled = zoomLevel === 0;
  renderMapLabels(periods[current]);
}

function mapPoint(clientX,clientY) {
  return new DOMPoint(clientX,clientY).matrixTransform(map.getScreenCTM().inverse());
}

function zoomAt(level, clientX, clientY) {
  const next = Math.max(0,Math.min(zoomLevels.length-1,level));
  if (next === zoomLevel) return;
  const {x:px,y:py} = mapPoint(clientX,clientY);
  const ratio = zoomLevels[zoomLevel]/zoomLevels[next];
  setView(next,[px + (center[0]-px)*ratio,py + (center[1]-py)*ratio]);
}

function buildMapControls() {
  $("province-toggle").addEventListener("click", () => {
    showProvinces = !showProvinces;
    $("province-toggle").setAttribute("aria-pressed",String(showProvinces));
    $("province-lines").classList.toggle("layer-off",!showProvinces);
    renderMapLabels(periods[current]);
  });
  $("zoom-in").addEventListener("click",() => setView(zoomLevel+1));
  $("zoom-out").addEventListener("click",() => setView(zoomLevel-1));
  $("zoom-reset").addEventListener("click",() => setView(0));
  map.addEventListener("dblclick",(event) => {
    if (event.target.closest(".territory, .capital-point, .capital-label")) return;
    zoomAt(zoomLevel+1,event.clientX,event.clientY);
  });
  let wheelDistance = 0, wheelTime = 0;
  map.addEventListener("wheel",(event) => {
    if (event.ctrlKey || event.metaKey || !event.deltaY || Math.abs(event.deltaX)>Math.abs(event.deltaY)) return;
    const direction = event.deltaY<0 ? 1 : -1;
    if ((direction<0 && !zoomLevel) || (direction>0 && zoomLevel === zoomLevels.length-1)) {
      wheelDistance = 0;
      return;
    }
    event.preventDefault();
    if (event.timeStamp-wheelTime>175 || Math.sign(wheelDistance)!==direction) wheelDistance = 0;
    wheelTime = event.timeStamp;
    const pixels = Math.abs(event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 420 : 1);
    wheelDistance += direction * pixels;
    if (Math.abs(wheelDistance)<44) return;
    wheelDistance = 0;
    zoomAt(zoomLevel+direction,event.clientX,event.clientY);
  },{passive:false});
  map.addEventListener("keydown",(event) => {
    if (event.target !== map) return;
    if (["+", "=", "-", "0"].includes(event.key)) {
      event.preventDefault();
      setView(event.key === "0" ? 0 : zoomLevel + (event.key === "-" ? -1 : 1));
    }
    const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if (!direction || !zoomLevel) return;
    event.preventDefault();
    const [dx,dy] = direction, [,,w,h] = mapBounds();
    setView(zoomLevel,[center[0]+dx*w*.17,center[1]+dy*h*.17]);
  });
  const frame = map.closest(".map-frame");
  $("capital-popup-close").addEventListener("click",closeCapitalPopup);
  frame.addEventListener("keydown",(event) => {
    if (event.key !== "Escape" || openCapital === null) return;
    event.preventDefault();
    closeCapitalPopup();
  });
  map.addEventListener("pointerdown",(event) => {
    if (!zoomLevel || !event.isPrimary || event.button !== 0) return;
    skipMapClick = false;
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,center:[...center],scale:map.getScreenCTM().a,active:false};
  });
  map.addEventListener("pointermove",(event) => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    if (!drag.active && Math.hypot(dx,dy) < 5) return;
    if (!drag.active) {
      drag.active = true;
      map.setPointerCapture(event.pointerId);
      map.classList.add("panning");
    }
    setView(zoomLevel,[drag.center[0]-dx/drag.scale,drag.center[1]-dy/drag.scale]);
  });
  const finish = (event) => {
    if (event.pointerId !== drag?.id) return;
    skipMapClick = drag.active;
    drag = null;
    map.classList.remove("panning");
  };
  map.addEventListener("pointerup",finish);
  map.addEventListener("pointercancel",finish);
  map.addEventListener("pointerleave",(event) => { if (!drag?.active) finish(event); });
  map.addEventListener("click",(event) => {
    if (!skipMapClick) return;
    event.stopPropagation();
    skipMapClick = false;
  },true);
  let resizeFrame;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => renderMapLabels(periods[current]));
  }).observe(map);
  setView(0);
}

function closeCapitalPopup() {
  const index = openCapital;
  const restore = document.activeElement === $("capital-popup-close");
  const marker = map.querySelector(`[data-capital="${index}"]`);
  openCapital = null;
  marker?.setAttribute("aria-expanded","false");
  renderCapitalPopup();
  if (restore) (marker ?? map).focus();
}

function renderCapitalPopup() {
  const popup = $("capital-popup");
  const period = periods[current];
  const capital = openCapital === null ? null : getCapital(period,period.regions[openCapital],openCapital);
  const marker = openCapital === null ? null : map.querySelector(`[data-capital="${openCapital}"]`);
  if (!capital || typeof capital === "string" || !marker) {
    popup.hidden = true;
    return;
  }
  const frame = popup.parentElement.getBoundingClientRect();
  const dot = marker.getBoundingClientRect();
  $("capital-popup-name").textContent = capital.name;
  $("capital-popup-location").textContent = `今址：${getLocation(capital)}`;
  popup.hidden = false;
  const pad = 8;
  const dx = (dot.left+dot.right)/2-frame.left;
  const dy = (dot.top+dot.bottom)/2-frame.top;
  const legendTop = popup.parentElement.querySelector(".map-legend").getBoundingClientRect().top-frame.top;
  const above = dy-popup.offsetHeight-12;
  const maxY = Math.max(pad,legendTop-popup.offsetHeight-6);
  popup.style.left = `${Math.max(pad,Math.min(frame.width-popup.offsetWidth-pad,dx-popup.offsetWidth/2))}px`;
  popup.style.top = `${Math.max(pad,Math.min(maxY,above>38 ? above : dy+12))}px`;
}

const displayDate = ({year, approx}, full = false) =>
  `${approx ? "约" : ""}${year < 0 ? (full ? "公元前" : "前") : (full ? "公元" : "")}${Math.abs(year)}年`;
const timelineRange = $("year-range");

function buildControls() {
  eras.forEach((era,i) => {
    const button = html("button",era);
    button.type = "button";
    button.addEventListener("click",() => seek(firstOfEra[i]));
    $("eras").append(button);
  });
  timelineRange.max = last;
  for (let i=0; i<=last; i++) {
    const tick = html("i");
    tick.style.left = `${i/last*100}%`;
    $("ticks").append(tick);
  }
  for (const [year,label] of atlas.marks) {
    const i = periods.findIndex((period)=>period.year === year);
    if (i < 0) continue;
    const mark = html("span",label);
    mark.style.left = `${i/last*100}%`;
    document.querySelector(".track-labels").append(mark);
  }
  timelineRange.addEventListener("input", () => seek(Number(timelineRange.value)));
  $("previous").addEventListener("click", () => seek(current-1));
  $("next").addEventListener("click", () => seek(current+1));
  $("play").addEventListener("click", () => {
    if (timer !== null) { stop(); return; }
    if (current === last) render(0);
    else if (selected !== null) selectRegion(null, false);
    start();
  });
  $("speed").addEventListener("click", () => {
    speedIndex = (speedIndex+1)%speeds.length;
    const speed = speeds[speedIndex];
    $("speed").textContent = `${speed}×`;
    $("speed").setAttribute("aria-label",`播放速度 ${speed} 倍，点击切换`);
    if (timer !== null) start();
  });
  $("clear-polity").addEventListener("click", () => selectRegion(null,true));
  $("about").addEventListener("click", () => {
    stop();
    $("about-dialog").showModal();
  });
}

function seek(index) {
  stop();
  render(index);
}
function syncPlayback() {
  const isPlaying = timer !== null;
  const text = isPlaying ? "暂停播放" : "自动播放";
  $("play").setAttribute("aria-pressed",String(isPlaying));
  $("play").setAttribute("aria-label",text);
  $("play").title = text;
}
function start() {
  if (timer !== null) clearInterval(timer);
  timer = setInterval(() => {
    render(current+1);
    if (current === last) stop();
  }, 2350 / speeds[speedIndex]);
  syncPlayback();
}
function stop() {
  if (timer !== null) clearInterval(timer);
  timer = null;
  syncPlayback();
}

function renderMap(period) {
  regionElements = [];
  for (const id of ["territories","territory-clips","legend"]) $(id).replaceChildren();
  $("map-mode").textContent = period.regions.every((r) => r.kind === "culture") ? "文化分布示意" : "疆域示意";
  map.setAttribute("aria-label",`${displayDate(period,true)} · ${period.title}地图`);
  const outlines = period.regions.map((region) => shape(region.outline));
  // The final visible footprint for each region is its sketch minus all later sketches.
  // White keeps the color; black knocks it out, including the edge and hatching.
  for (const [i, region] of period.regions.entries()) {
    const d = outlines[i];
    const group = svg("g");
    if (i < outlines.length-1) {
      const id = `territory-mask-${i}`;
      const mask = svg("mask",{id,maskUnits:"userSpaceOnUse",x:0,y:0,width:900,height:420});
      mask.append(svg("rect",{width:900,height:420,fill:"white"}));
      for (const covered of outlines.slice(i+1)) mask.append(svg("path",{d:covered,fill:"black"}));
      $("territory-clips").append(mask);
      group.setAttribute("mask",`url(#${id})`);
    }
    const territory = svg("path",{d,fill:region.color,"fill-rule":Array.isArray(region.outline) ? "evenodd" : "nonzero",class:"territory",role:"button",tabindex:"0","aria-label":`查看${region.name}`,"aria-pressed":"false"});
    territory.append(svg("title",{},region.name));
    territory.addEventListener("click",() => selectRegion(i,true));
    territory.addEventListener("keydown",(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectRegion(i,true);
      }
    });
    group.append(territory);
    if (region.kind !== "polity") group.append(svg("path",{d,class:"hatching",fill:"url(#hatch)"}));
    $("territories").append(group);
    const button = html("button");
    button.type = "button";
    button.setAttribute("aria-pressed","false");
    const swatch = html("i",undefined,"swatch");
    swatch.style.background = region.color;
    if (region.kind !== "polity") swatch.style.backgroundImage = "repeating-linear-gradient(115deg, transparent 0 2px,#172a3480 2px 3px)";
    button.append(swatch,document.createTextNode(region.name));
    button.addEventListener("click",() => selectRegion(i,true));
    $("legend").append(button);
    regionElements.push({territory,button});
  }
  renderMapLabels(period);
}

function renderMapLabels(period) {
  for (const id of ["capital","polity-labels","province-labels"]) $(id).replaceChildren();
  $("geo-labels").classList.toggle("layer-off",showProvinces && edition === "china");
  const scale = map.getScreenCTM()?.a;
  if (!scale) { renderCapitalPopup(); return; }
  const [left,top,w,h] = mapBounds();
  const overlaps = (a,b) => a[0]<b[2] && a[2]>b[0] && a[1]<b[3] && a[3]>b[1];
  const visible = (cx,cy) => cx>left && cx<left+w && cy>top && cy<top+h;
  const occupied = [];
  const matrix = map.getScreenCTM().inverse();
  for (const element of document.querySelectorAll(".map-badge,.map-tools,.map-legend")) {
    const rect = element.getBoundingClientRect();
    const a = new DOMPoint(rect.left-4,rect.top-4).matrixTransform(matrix);
    const b = new DOMPoint(rect.right+4,rect.bottom+4).matrixTransform(matrix);
    occupied.push([a.x,a.y,b.x,b.y]);
  }
  const offsets = [[0,0],[14,-10],[14,10],[-14,-10],[-14,10],[0,-18],[0,18],
    [31,-12],[-31,-12],[31,12],[-31,12],[0,-34],[0,34],
    [55,-20],[-55,-20],[55,20],[-55,20],[0,-51],[0,51]];
  function place(layer, name,cx,cy, size, className, candidates, link=false) {
    if (!visible(cx,cy)) return;
    const width = (Array.from(name).length * size + 6) / scale;
    const height = (size + 4) / scale;
    for (let [dx,dy] of candidates) {
      if (link && dx) dx += Math.sign(dx) * width * scale/2;
      const tx=cx+dx/scale,ty=cy+dy/scale;
      const box = [tx-width/2,ty-height/2,tx+width/2,ty+height/2];
      if (box[0]<left || box[1]<top || box[2]>left+w || box[3]>top+h || occupied.some((b) => overlaps(box,b))) continue;
      occupied.push(box);
      if (link && Math.hypot(dx,dy)>11) {
        const endX = Math.abs(dx) ? tx-Math.sign(dx)*width*.44 : tx;
        const endY = ty-Math.sign(dy)*height*.32;
        layer.append(svg("path",{d:`M${cx},${cy}L${endX},${endY}`,class:"capital-leader"}));
      }
      const label=svg("text",{x:tx,y:ty,class:className,"font-size":size/scale},name);
      layer.append(label);
      return label;
    }
  }
  const capitals = period.regions.map((region,i) => ({capital:getCapital(period,region,i),region,i}))
    .filter(({capital}) => capital && typeof capital !== "string" && visible(x(capital.lon),y(capital.lat)));
  for (const {capital} of capitals) {
    const cx=x(capital.lon),cy=y(capital.lat), r=5/scale;
    occupied.push([cx-r,cy-r,cx+r,cy+r]);
  }
  for (const {capital,region,i} of capitals) {
    const cx=x(capital.lon),cy=y(capital.lat);
    const label = place($("capital"),capital.name,cx,cy,11,"capital-label",offsets.slice(1),true);
    if (label) label.addEventListener("click",() => selectRegion(i,true,true));
    const point = svg("circle",{cx,cy,r:(selected === i ? 4.5 : 3.3)/scale,class:"capital-point"+(selected === i ? " selected" : ""),
      role:"button",tabindex:"0","data-capital":i,"aria-expanded":String(openCapital === i),"aria-controls":"capital-popup",
      "aria-label":`${region.name} · ${capital.role}：${capital.name}，查看今址`});
    point.append(svg("title",{},`${capital.name} · ${getLocation(capital)}`));
    point.addEventListener("click",() => selectRegion(i,true,true));
    point.addEventListener("keydown",(event) => {
      if (event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      selectRegion(i,true,true);
    });
    $("capital").append(point);
  }
  for (const region of period.regions) {
    const [lon,lat] = region.label;
    place($("polity-labels"),abbrevs.get(region.name) || region.name,x(lon),y(lat),13,"polity-label",offsets.slice(0,13));
  }
  if (showProvinces) {
    for (const [,name,anchor] of atlas.admin) {
      if (!anchor || (!zoomLevel && edition === "china" && ["北京","天津","上海","重庆","香港","澳门","宁夏"].includes(name))) continue;
      const [lon,lat] = provinceAnchors[name] || anchor;
      const text = edition === "japan" ? name.replace(/(県|府|都)$/,"") : name;
      place($("province-labels"),text,x(lon),y(lat),10,"province-label",zoomLevel ? offsets.slice(0,7) : offsets.slice(0,1));
    }
  }
  renderCapitalPopup();
}

function renderDetails(period) {
  $("clear-polity").hidden = selected === null;
  if (selected !== null) {
    const region = period.regions[selected];
    $("details-title").textContent = region.name;
    const capital = getCapital(period,region,selected) ?? "此节点未标单一政治中心。";
    const capitalDetails = typeof capital === "string" ? [html("p",capital,"polity-capital")] : [
      html("p",`${capital.role}：${capital.name}`,"polity-capital"),
      html("p",`今址：${getLocation(capital)}`,"modern-location"),
    ];
    $("details").replaceChildren(...capitalDetails,html("p",region.description,"polity-description"));
    if (edition === "world" && /^(日本|清|明|元|宋|唐|汉|商|东周|战国|南北朝|中华)/.test(region.name)) {
      const topic = region.name.startsWith("日本") ? "japan" : "china";
      const link = html("a",`深入查看${ATLASES[topic].title.join("")} ↗`,"detail-link");
      link.href = `?atlas=${topic}`;
      $("details").append(link);
    }
    return;
  }
  $("details-title").textContent = "关键历史事件";
  const list = html("ol",undefined,"events");
  for (const [date,title,description] of period.events) {
    const item = html("li");
    item.append(html("span",date,"date"),html("strong",title),html("p",description));
    list.append(item);
  }
  $("details").replaceChildren(list);
}

function selectRegion(index, pause, fromCapital = false) {
  if (pause) stop();
  const restore = index === null && document.activeElement === $("clear-polity") ? selected : null;
  selected = fromCapital ? index : (selected === index ? null : index);
  openCapital = fromCapital && openCapital !== index ? index : null;
  regionElements.forEach(({territory,button},i) => {
    const on = selected === i;
    territory.classList.toggle("selected",on);
    territory.setAttribute("aria-pressed",String(on));
    button.setAttribute("aria-pressed",String(on));
  });
  renderDetails(periods[current]);
  const scale = map.getScreenCTM()?.a;
  for (const point of $("capital").querySelectorAll(".capital-point")) {
    const i = Number(point.dataset.capital);
    point.classList.toggle("selected",selected === i);
    point.setAttribute("aria-expanded",String(openCapital === i));
    if (scale) point.setAttribute("r",(selected === i ? 4.5 : 3.3)/scale);
  }
  renderCapitalPopup();
  if (restore !== null) regionElements[restore].button.focus();
}

function render(index) {
  current = Math.max(0,Math.min(last,index));
  selected = null;
  openCapital = null;
  const period = periods[current];
  $("story-era").textContent = eras[period.era];
  $("story-index").textContent = `${String(current+1).padStart(2,"0")} / ${last+1}`;
  $("story-year").replaceChildren(
    html("span",`${period.approx ? "约" : ""}公元${period.year < 0 ? "前" : ""}`),
    html("strong",String(Math.abs(period.year))),html("span","年"));
  $("story-title").textContent = period.title;
  $("story-description").textContent = period.description;
  $("timeline-date").textContent = displayDate(period,true);
  timelineRange.value = current;
  timelineRange.setAttribute("aria-valuetext",`${displayDate(period,true)}，${period.title}`);
  timelineRange.parentElement.style.setProperty("--progress",`${current/last*100}%`);
  $("previous").disabled = current === 0;
  $("next").disabled = current === last;
  [...$("eras").children].forEach((button,i) => {
    const on = i === period.era;
    if (on && button.getAttribute("aria-pressed") !== "true") {
      const nav = $("eras");
      if (button.offsetLeft < nav.scrollLeft + nav.offsetLeft) nav.scrollLeft = button.offsetLeft - nav.offsetLeft;
      else if (button.offsetLeft + button.offsetWidth > nav.scrollLeft + nav.offsetLeft + nav.clientWidth) {
        nav.scrollLeft = button.offsetLeft + button.offsetWidth - nav.offsetLeft - nav.clientWidth;
      }
    }
    button.setAttribute("aria-pressed",String(on));
  });
  renderMap(period);
  renderDetails(period);
}

renderBase();
buildControls();
render(current);
buildMapControls();
syncPlayback();
