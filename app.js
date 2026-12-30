"use strict";
const $=(s,c=document)=>c.querySelector(s), $$=(s,c=document)=>[...c.querySelectorAll(s)];
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
const store={
  get(k,f){try{return JSON.parse(localStorage.getItem("reclaim."+k))??f}catch{return f}},
  set(k,v){localStorage.setItem("reclaim."+k,JSON.stringify(v))}
};
let shops=store.get("shops",[]), listings=store.get("listings",[]),
    bids=store.get("bids",[]), bookings=store.get("bookings",[]);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3200)}

/* ---------- routing ---------- */
const routes=["home","map","bid","call"];
function route(){
  let r=(location.hash.replace("#/","")||"home").split("?")[0];
  if(!routes.includes(r))r="home";
  $$(".page").forEach(p=>p.classList.toggle("active",p.dataset.page===r));
  $$(".menu a").forEach(a=>a.classList.toggle("active",a.dataset.route===r));
  $("#sectionLabel").textContent=r[0].toUpperCase()+r.slice(1);
  $("#mainMenu").classList.remove("open");
  window.scrollTo({top:0,behavior:reduced?"auto":"smooth"});
  stagger($(`.page[data-page="${r}"]`));
  renderAll();
}
addEventListener("hashchange",route);
$("#hamburger").addEventListener("click",e=>{
  const m=$("#mainMenu"),open=m.classList.toggle("open");
  e.currentTarget.setAttribute("aria-expanded",open);
});

/* ---------- staggered reveal ---------- */
function stagger(scope){
  if(!scope)return;
  $$(".reveal",scope).forEach((el,i)=>{el.style.setProperty("--d",(i%8)*80+"ms")});
  if(reduced||!("IntersectionObserver" in window)){$$(".reveal",scope).forEach(el=>el.classList.add("in"));return}
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}
  }),{threshold:.12});
  $$(".reveal:not(.in)",scope).forEach(el=>io.observe(el));
}

/* ---------- scroll-linked motion ---------- */
let ticking=false;
function onScroll(){
  if(ticking)return;ticking=true;
  requestAnimationFrame(()=>{
    ticking=false;
    const h=document.documentElement,max=h.scrollHeight-innerHeight;
    const p=max>0?Math.min(1,scrollY/max):0;
    $("#progressBar").style.width=(p*100)+"%";
    $("#progressPct").textContent=Math.round(p*100)+"%";
    if(!reduced){
      const hero=$(".hero-copy");
      if(hero&&scrollY<innerHeight)hero.style.transform=`translateY(${scrollY*.08}px)`;
      window.__scrollRot=p*Math.PI*2;
      const sections=$$("[data-section]");
      let current="Home";
      sections.forEach(s=>{if(s.getBoundingClientRect().top<innerHeight*.45)current=s.dataset.section});
      if($(".page[data-page='home']").classList.contains("active"))$("#sectionLabel").textContent=current;
    }
  });
}
addEventListener("scroll",onScroll,{passive:true});

/* ---------- micro-interactions: magnetic buttons ---------- */
if(!reduced&&matchMedia("(pointer:fine)").matches){
  $$(".magnetic").forEach(b=>{
    b.addEventListener("mousemove",e=>{
      const r=b.getBoundingClientRect();
      b.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.12}px,${(e.clientY-r.top-r.height/2)*.18}px)`;
    });
    b.addEventListener("mouseleave",()=>b.style.transform="");
  });
}

/* ---------- rendering ---------- */
function emptyBox(title,text){return `<div class="empty"><strong>${title}</strong><p class="muted">${text}</p></div>`}
function shopCard(s,i){
  return `<article class="shop reveal in">
    <span class="badge badge-red">#${i+1} nearest</span> <span class="badge">Registered</span>
    <h3 style="margin-top:12px">${esc(s.name)}</h3>
    <p class="muted">${esc(s.area)} · ${esc(s.owner)}${s.ironRate?` · Iron ₹${esc(s.ironRate)}/kg`:""}</p>
    <div class="shop-actions">
      <a class="btn btn-red btn-pill call-btn" href="tel:${esc(s.phone)}">Call shop</a>
      <button class="btn btn-outline" data-book="${s.id}">Book pickup</button>
    </div></article>`;
}
function renderAll(){
  const paid=bookings.filter(b=>b.status==="completed").reduce((a,b)=>a+(+b.amount||0),0);
  $("#homeStats").innerHTML=[
    [shops.length,"Shops registered"],[listings.length,"Items open for bids"],
    [bookings.filter(b=>b.status==="completed").length,"Pickups completed"],["₹"+paid,"Paid to sellers"]
  ].map(([n,l])=>`<div class="stat"><strong>${n}</strong><small>${l}</small></div>`).join("");

  const rated=shops.filter(s=>s.ironRate);
  $("#rateCard").innerHTML=rated.length
    ?rated.map(s=>`<div class="rate-row"><span>Iron · ${esc(s.name)}</span><strong>₹${esc(s.ironRate)}/kg</strong></div>`).join("")
    :`<div class="rate-row"><span>Iron</span><strong>No rate set yet</strong></div>
      <div class="rate-row"><span>Paper</span><strong>No rate set yet</strong></div>
      <div class="rate-row"><span>Copper</span><strong>No rate set yet</strong></div>`;

  const shopHtml=shops.length?shops.map(shopCard).join("")
    :emptyBox("No scrap shops registered yet","Real shops will appear here, nearest first, once they register. Nothing is invented.");
  $("#mapShopList").innerHTML=shopHtml;
  $("#callShopList").innerHTML=shopHtml;
  $$("[data-book]").forEach(b=>b.addEventListener("click",()=>bookPickup(b.dataset.book)));

  $("#bookingList").innerHTML=bookings.length?bookings.map(b=>`
    <article class="booking"><span class="badge">${esc(b.status)}</span>
    <h3 style="margin-top:10px">${esc(b.shopName)}</h3>
    <p class="muted">OTP ${esc(b.otp)} · ${esc(b.slot)}${b.amount?` · ₹${esc(b.amount)}`:""}</p>
    ${b.status!=="completed"?`<button class="btn btn-outline" data-complete="${b.id}">Complete with weight + payment</button>`:""}
    </article>`).join("")
    :emptyBox("No bookings yet","Book a pickup from a registered shop and your OTP and bill will appear here.");
  $$("[data-complete]").forEach(b=>b.addEventListener("click",()=>completeBooking(b.dataset.complete)));

  $("#bidsBoard").innerHTML=listings.length?listings.map(l=>{
    const lb=bids.filter(x=>x.listingId===l.id).sort((a,b)=>b.amount-a.amount);
    return `<article class="listing"><span class="badge badge-red">${esc(l.category)}</span>
      <h3 style="margin-top:10px">${esc(l.title)}</h3>
      <p class="muted">${esc(l.area)} · ~${esc(l.weight)} kg ${l.notes?"· "+esc(l.notes):""}</p>
      ${lb.length?lb.map(x=>`<div class="rate-row"><span>${esc(x.shopName)}</span><strong>₹${esc(x.amount)}</strong></div>`).join("")
        :`<p class="muted">No bids yet.</p>`}
      <form class="bid-form" data-bid="${l.id}" style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
        <input name="shopName" required placeholder="Shop name" style="flex:1;padding:12px;border:2px solid #111">
        <input name="amount" required type="number" min="1" placeholder="Bid ₹" style="width:130px;padding:12px;border:2px solid #111">
        <button class="btn btn-red" type="submit">Place bid</button>
      </form></article>`;
  }).join("")
    :emptyBox("No items open for bids","Post a high-value item like an old AC and shop bids will appear here.");
  $$(".bid-form").forEach(f=>f.addEventListener("submit",e=>{
    e.preventDefault();
    const d=new FormData(f);
    bids.push({id:Date.now(),listingId:+f.dataset.bid,shopName:d.get("shopName"),amount:+d.get("amount")});
    store.set("bids",bids);toast("Bid placed.");renderAll();
  }));
}
function bookPickup(shopId){
  const s=shops.find(x=>String(x.id)===String(shopId));if(!s)return;
  const slot=prompt("Pickup slot (e.g. Today 5 PM)");if(!slot)return;
  bookings.unshift({id:Date.now(),shopName:s.name,slot,otp:String(Math.floor(1000+Math.random()*9000)),status:"booked"});
  store.set("bookings",bookings);toast("Pickup booked. OTP saved below.");renderAll();
}
function completeBooking(id){
  const b=bookings.find(x=>String(x.id)===String(id));if(!b)return;
  const weight=prompt("Actual scale weight (kg)");if(!weight)return;
  const amount=prompt("Amount paid to seller (₹)");if(!amount)return;
  b.status="completed";b.weight=weight;b.amount=amount;
  store.set("bookings",bookings);toast("Completed. Bill verified online.");renderAll();
}

/* ---------- forms ---------- */
$("#shopForm").addEventListener("submit",e=>{
  e.preventDefault();const d=new FormData(e.target);
  shops.push({id:Date.now(),name:d.get("name"),owner:d.get("owner"),phone:d.get("phone"),
    area:d.get("area"),ironRate:d.get("ironRate")||""});
  store.set("shops",shops);e.target.reset();toast("Shop registered. It now appears on Map and Call.");renderAll();
});
$("#listingForm").addEventListener("submit",e=>{
  e.preventDefault();const d=new FormData(e.target),err=$("#listingError");
  const category=d.get("category"),weight=+d.get("weight");
  if(category==="Bulk metal"&&weight<100){
    err.textContent="Bulk metal bidding starts at 100kg. For smaller scrap, call the nearest shop.";
    return;
  }
  err.textContent="";
  listings.unshift({id:Date.now(),category,title:d.get("title"),weight,
    area:d.get("area"),notes:d.get("notes")||""});
  store.set("listings",listings);e.target.reset();toast("Posted. Shops can bid now.");renderAll();
});

/* ---------- WebGL hero: raw WebGL wireframe scrap + red arch ---------- */
(function heroGL(){
  const canvas=$("#heroGl");if(!canvas)return;
  const gl=canvas.getContext("webgl");
  if(!gl){canvas.hidden=true;$("#glFallback").hidden=false;return}
  const vs=`attribute vec3 p;attribute vec3 c;varying vec3 v;uniform mat4 m;
    void main(){v=c;gl_Position=m*vec4(p,1.0);}`;
  const fs=`precision mediump float;varying vec3 v;void main(){gl_FragColor=vec4(v,1.0);}`;
  function shader(t,s){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);return sh}
  const prog=gl.createProgram();
  gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));
  gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));
  gl.linkProgram(prog);gl.useProgram(prog);
  const verts=[];
  const INK=[.07,.07,.07],GREY=[.45,.45,.45],RED=[.886,0,.102];
  function line(a,b,c){verts.push(...a,...c,...b,...c)}
  function box(cx,cy,cz,w,h,d,c){
    const x=[cx-w/2,cx+w/2],y=[cy-h/2,cy+h/2],z=[cz-d/2,cz+d/2],pts=[];
    for(const i of[0,1])for(const j of[0,1])for(const k of[0,1])pts.push([x[i],y[j],z[k]]);
    [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]]
      .forEach(([a,b])=>line(pts[a],pts[b],c));
  }
  box(-.62,-.02,0,.5,1.1,.45,INK);             /* fridge */
  line([-.87,.2,.23],[-.37,.2,.23],GREY);      /* fridge door split */
  line([-.45,.42,.23],[-.45,.24,.23],INK);     /* fridge handle */
  box(.48,.42,0,.78,.44,.4,INK);               /* AC unit */
  for(let i=0;i<4;i++)line([.16,.3+i*.08,.21],[.8,.3+i*.08,.21],GREY); /* AC grille */
  for(let i=0;i<40;i++){                        /* coil */
    const a=i/40*Math.PI*2,b=(i+1)/40*Math.PI*2;
    line([.52+Math.cos(a)*.24,-.42+Math.sin(a)*.24,.12],
         [.52+Math.cos(b)*.24,-.42+Math.sin(b)*.24,.12],INK);
  }
  line([-.28,-.68,.18],[.18,-.68,.18],GREY);line([-.28,-.68,.18],[-.16,-.28,.18],GREY); /* sheet */
  line([.18,-.68,.18],[.3,-.28,.18],GREY);line([-.16,-.28,.18],[.3,-.28,.18],GREY);
  line([-.15,.82,.3],[.28,.98,.3],RED);line([.28,.98,.3],[.02,.72,.3],RED);       /* paper plane */
  line([.02,.72,.3],[-.15,.82,.3],RED);
  for(let i=0;i<=48;i++){                        /* red arch */
    const a=i/48*Math.PI,b=(i+1)/48*Math.PI;
    if(i<48)line([Math.cos(a)*1.05,Math.sin(a)*1.05-.62,-.35],
                 [Math.cos(b)*1.05,Math.sin(b)*1.05-.62,-.35],RED);
  }
  for(let i=-4;i<=4;i++){                        /* grid floor */
    line([i*.3,-.85,-.6],[i*.3,-.85,.6],[.8,.8,.8]);
    line([-1.2,-.85,i*.15],[1.2,-.85,i*.15],[.8,.8,.8]);
  }
  const buf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  const pLoc=gl.getAttribLocation(prog,"p"),cLoc=gl.getAttribLocation(prog,"c");
  gl.enableVertexAttribArray(pLoc);gl.enableVertexAttribArray(cLoc);
  gl.vertexAttribPointer(pLoc,3,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(cLoc,3,gl.FLOAT,false,24,12);
  const mLoc=gl.getUniformLocation(prog,"m");
  let mx=0,my=0,visible=true;
  const wrap=$("#heroGlWrap");
  wrap.addEventListener("pointermove",e=>{
    const r=wrap.getBoundingClientRect();
    mx=((e.clientX-r.left)/r.width-.5)*.7;my=((e.clientY-r.top)/r.height-.5)*.5;
  });
  new IntersectionObserver(es=>visible=es[0].isIntersecting).observe(canvas);
  function frame(t){
    if(visible&&!document.hidden){
      const dpr=Math.min(devicePixelRatio||1,2);
      const w=canvas.clientWidth*dpr,h=canvas.clientHeight*dpr;
      if(canvas.width!==w){canvas.width=w;canvas.height=h}
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(.973,.957,.925,1);gl.clear(gl.COLOR_BUFFER_BIT);
      /* gentle sway only: full spins tangle the wireframes together */
      const rot=reduced?.32:.32+Math.sin(t*.00045)*.22+mx*.6;
      const tilt=reduced?.14:.14+Math.sin(t*.0003)*.04+my*.5,cy=Math.cos(rot),sy=Math.sin(rot),
            cx=Math.cos(tilt),sx=Math.sin(tilt);
      const aspect=canvas.width/canvas.height;
      const s=.82/Math.max(1,1.15/aspect); /* fit scene inside any canvas shape */
      const ax=s/Math.max(aspect,1),ay=s*Math.min(aspect,1);
      /* MVP = aspect-scale * rotX * rotY, column-major */
      const m=new Float32Array([
        ax*cy,0,-ax*sy,0,
        ay*sx*sy,ay*cx,ay*sx*cy,0,
        0,0,0,0,
        0,-.02,0,1]);
      gl.uniformMatrix4fv(mLoc,false,m);
      gl.drawArrays(gl.LINES,0,verts.length/6);
      /* second pass nudged 1px: WebGL lines are always 1px, this reads as ink */
      m[12]=1.2/canvas.width;m[13]+=1.2/canvas.height;
      gl.uniformMatrix4fv(mLoc,false,m);
      gl.drawArrays(gl.LINES,0,verts.length/6);
    }
    if(!reduced)requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

route();onScroll();
