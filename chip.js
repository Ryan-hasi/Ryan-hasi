/* Illustrative four-layer silicon package. Geometry and lithography are drawn locally. */
(() => {
  "use strict";
  const lift = [0, .47, 1.08, 1.68];
  const clamp = (x,a,b) => Math.max(a,Math.min(x,b));
  const unit = v => v.map(x=>x/(Math.hypot(...v)||1));
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  function normal(a,b,c) {
    const u=b.map((n,i)=>n-a[i]), v=c.map((n,i)=>n-a[i]);
    return unit([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
  }
  function rgb(hex) {
    const value=parseInt(hex,16);
    return [value>>16,(value>>8)&255,value&255].map(x=>x/255);
  }
  function lithography() {
    const c=document.createElement("canvas");
    c.width=c.height=768;
    const ctx=c.getContext("2d");
    function fill(x,y,w,h,ink) { ctx.fillStyle=ink; ctx.fillRect(x,y,w,h); }
    function trace(points,width,ink) {
      ctx.strokeStyle=ink; ctx.lineWidth=width; ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y)); ctx.stroke();
    }
    let seed=438;
    function rand() { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
    fill(0,0,768,768,"#414641");fill(6,6,756,756,"#222a24");
    for(let i=9;i<40;i+=4) {
      ctx.strokeStyle=i%3?"#687363":"#b2bd93";ctx.lineWidth=1;
      ctx.strokeRect(i,i,768-2*i,768-2*i);
    }
    for(let i=53;i<714;i+=13) {
      for(const [x,y,w,h] of [[i,11,7,20],[i,737,7,20],[11,i,20,7],[737,i,20,7]]) {
        fill(x,y,w,h,"#b6b79c");fill(x+1,y+1,w-2,h-2,"#858d70");
      }
    }
    function bank(x,y,w,h,rows,cols,accent) {
      fill(x-2,y-2,w+4,h+4,"#717b68");fill(x,y,w,h,"#262b24");
      const pitchX=(w-15)/cols,pitchY=(h-13)/rows;
      for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
        const l=x+7+i*pitchX,t=y+6+j*pitchY,g=70+Math.floor(rand()*42);
        fill(l,t,pitchX-3,pitchY-3,"rgb("+[g,g+9,g-6].join(",")+")");
        fill(l+1,t+1,pitchX-5,1.7,accent);
        fill(l+2,t+3,1,Math.max(1,pitchY-8),"#525a4b");
      }
      for(let i=6;i<w-4;i+=8) fill(x+i,y+h-3,4,2,accent);
    }
    bank(55,60,210,136,12,8,"#a4b895");bank(55,213,210,108,8,13,"#91a688");
    bank(55,352,155,178,16,7,"#ccd0bb");bank(55,552,155,157,12,6,"#9eae8b");
    bank(442,60,126,196,14,7,"#bbc4ad");bank(588,60,123,196,14,7,"#a8b69a");
    bank(543,297,167,178,12,8,"#abb6a0");bank(505,511,205,198,18,9,"#9aab86");
    bank(237,581,240,128,8,11,"#a5b888");
    for(let i=0;i<11;i++) {
      const a=286+i*10;
      trace([[a,52],[a,192],[a+29,221],[a+29,259]],3,i%3?"#7e8a73":"#c6cfaf");
      trace([[224+i*5,541],[239+i*5,526],[398+i*6,526],[421+i*6,549],[487+i*2,549]],2.4,i%4?"#808a74":"#b9d378");
    }
    fill(239,280,280,228,"#171e16");ctx.strokeStyle="#aeba96";ctx.lineWidth=3;ctx.strokeRect(241,282,276,224);
    for(let k=0;k<4;k++) {
      const x=257+(k%2)*128,y=297+Math.floor(k/2)*100;
      for(let j=0;j<5;j++) {
        const r=j*5;
        trace([[x+r,y+70-r],[x+r,y+r],[x+106-r,y+r],[x+106-r,y+80-r],[x+15+r,y+80-r]],2.8,j%2?"#849a5e":"#c5ed8c");
      }
      fill(x+47,y+32,17,17,"#c2ff4a");
    }
    for(let i=0;i<16;i++) {const y=264+i*2;trace([[523,y],[565+i*7,y],[581+i*7,y+16]],1.2,"#9aab87");}
    return c;
  }
  function model() {
    const faces=[];
    function face(p,material,layer,n,mask=false) {
      const mid=[0,1,2].map(i=>p.reduce((s,v)=>s+v[i],0)/p.length);
      faces.push({p,mid,layer,n,ink:rgb(material),mask});
    }
    function rect(x0,x1,z0,z1,y,ink,layer,mask=false) {
      face([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],ink,layer,[0,1,0],mask);
    }
    function shell(rings,layer,top,bottom) {
      const polygons=rings.map(([h,corner,y])=>{
        const a=h-corner;
        return [[-a,-h],[a,-h],[h,-a],[h,a],[a,h],[-a,h],[-h,a],[-h,-a]].map(([x,z])=>[x,y,z]);
      });
      for(let j=0;j<polygons.length-1;j++) for(let i=0;i<8;i++) {
        const k=(i+1)%8,p=[polygons[j][i],polygons[j+1][i],polygons[j+1][k],polygons[j][k]];
        face(p,rings[j+1][3],layer,normal(...p));
      }
      face(polygons[0],bottom,layer,[0,-1,0]);face(polygons[polygons.length-1],top,layer,[0,1,0]);
    }
    shell([[1.04,.095,-.205],[1.115,.10,-.155,"343b39"],[1.115,.10,-.092,"666e67"],[1.093,.10,-.071,"9aa099"]],0,"525a50","30332f");
    shell([[1.073,.106,-.069],[1.109,.112,-.028,"535954"],[1.109,.112,.087,"343a38"],[1.052,.105,.157,"646a64"],[1.036,.10,.167,"949a8c"]],1,"3e443d","444a44");
    shell([[.846,.04,.170],[.876,.044,.189,"afb3a4"],[.867,.044,.217,"686e64"],[.847,.04,.234,"a7ac9a"]],2,"555c51","41483e");
    shell([[.690,.018,.237],[.703,.02,.260,"b5baad"],[.703,.02,.289,"52594f"],[.689,.014,.298,"d1d4be"]],3,"858d78","5a6055");
    rect(-.686,.686,-.686,.686,.299,"ffffff",3,true);
    const profile=[[1.075,-.104],[1.212,-.104],[1.250,-.129],[1.306,-.242],[1.340,-.267],[1.475,-.267],[1.488,-.286],[1.466,-.298],[1.328,-.298],[1.284,-.272],[1.227,-.155],[1.203,-.138],[1.075,-.138]];
    function turn(x,y,z,side) {return [[x,y,z],[-z,y,x],[-x,y,-z],[z,y,-x]][side];}
    for(let side=0;side<4;side++) {
      for(let i=0;i<17;i++) {
        const t=(i-8)*.109,w=.032;
        const left=profile.map(([x,y])=>turn(x,y,t-w,side)),right=profile.map(([x,y])=>turn(x,y,t+w,side));
        const lateral=turn(0,0,1,side);
        for(let j=0;j<6;j++) {
          const k=j+1,indices=[j,k,12-k,12-j];
          face(indices.map(k=>left[k]),"788179",0,lateral.map(x=>-x));face(indices.map(k=>right[k]),"788179",0,lateral);
        }
        for(let j=0;j<profile.length;j++) {
          const k=(j+1)%profile.length,p=[left[j],right[j],right[k],left[k]];
          face(p,j<7?"c2c7bc":"7e877d",0,normal(...p));
        }
      }
      for(let i=0;i<26;i++) {
        const t=(i-12.5)*.06;
        const pad=[[.746,.235,t-.014],[.823,.235,t-.014],[.823,.235,t+.014],[.746,.235,t+.014]];
        face(pad.map(p=>turn(...p,side)),"c5bc89",2,[0,1,0]);
        const track=[[.708,.2355,t-.004],[.753,.2355,t-.004],[.753,.2355,t+.004],[.708,.2355,t+.004]];
        face(track.map(p=>turn(...p,side)),"9eab82",2,[0,1,0]);
      }
    }
    const pinOne=[];
    for(let i=0;i<20;i++) pinOne.push([-.926+Math.cos(i*Math.PI/10)*.043,.17,-.899+Math.sin(i*Math.PI/10)*.043]);
    face(pinOne,"b0c694",1,[0,1,0]);
    const glyphs={R:["110","101","110","101","101"],H:["101","101","111","101","101"],I:["111","010","010","010","111"],S:["111","100","111","001","111"],N:["1001","1101","1011","1001","1001"],G:["111","100","101","101","111"],"/":["001","001","010","100","100"]," ":["0","0","0","0","0"]};
    let pen=-.68;
    for(const ch of "RH / ISING") {
      glyphs[ch].forEach((row,j)=>[...row].forEach((v,i)=>{if(v==="1") rect(pen+i*.018,pen+i*.018+.016,.911+j*.017,.911+j*.017+.015,.1682,"c4c9b7",1);}));
      pen+=(glyphs[ch][0].length+1)*.018;
    }
    return faces;
  }
  function camera(w,h,yaw,pitch,spread) {
    const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    return {right:[cy,0,-sy],up:[-sy*sp,cp,-cy*sp],front:[sy*cp,sp,cy*cp],scale:Math.min(w/3.98,h/(2.65+1.26*spread)),target:spread*.69-.025};
  }
  function gpuRenderer(canvas,faces,tile) {
    const gl=canvas.getContext("webgl",{alpha:true,antialias:true,powerPreference:"low-power"});
    if(!gl) return null;
    const vs=[
      "precision mediump float;",
      "attribute vec3 p,n,ink; attribute float lift,masked; attribute vec2 uv;",
      "uniform vec3 right,up,front; uniform vec2 scale; uniform float spread,target;",
      "varying vec3 vN,vInk,vPoint; varying vec2 vUv; varying float useMask;",
      "void main(){vec3 w=p+vec3(0.,lift*spread-target,0.);gl_Position=vec4(dot(right,w)*scale.x,dot(up,w)*scale.y,-dot(front,w)*.15,1.);vN=n;vInk=ink;vPoint=p;vUv=uv;useMask=masked;}"].join("\n");
    const fs=[
      "precision mediump float; uniform sampler2D mask; uniform vec3 front;",
      "varying vec3 vN,vInk,vPoint;varying vec2 vUv;varying float useMask;",
      "void main(){vec3 n=normalize(vN),l=normalize(vec3(-.5,1.,-.35));",
      "float key=max(dot(n,l),0.),edge=max(dot(n,normalize(vec3(.7,.3,.9))),0.);",
      "float spec=pow(max(dot(n,normalize(l+front)),0.),26.);",
      "vec3 base=vInk;if(useMask>.5)base=texture2D(mask,vUv).rgb;",
      "float grain=fract(sin(mod(dot(vPoint.xz*50.,vec2(3.06,8.38)),6.28))*1849.);",
      "gl_FragColor=vec4(base*(.54+.52*key+.23*edge)+vec3(spec*.21)+(grain-.5)*.017,1.);}"].join("\n");
    function shader(type,source) {
      const s=gl.createShader(type);
      gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const data=[],uvs=[[0,0],[1,0],[1,1],[0,1]];
    for(const f of faces) for(let i=1;i<f.p.length-1;i++) for(const j of [0,i,i+1]) {
      data.push(...f.p[j],...f.n,...f.ink,lift[f.layer],Number(f.mask),...(f.mask?uvs[j]:[0,0]));
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    for(const [key,size,offset] of [["p",3,0],["n",3,3],["ink",3,6],["lift",1,9],["masked",1,10],["uv",2,11]]) {
      const pos=gl.getAttribLocation(program,key);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,size,gl.FLOAT,false,52,offset*4);
    }
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const atlas=document.createElement("canvas");atlas.width=atlas.height=1024;
    atlas.getContext("2d").drawImage(tile,0,0,1024,1024);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);gl.generateMipmap(gl.TEXTURE_2D);
    const u={};
    for(const key of ["right","up","front","target","spread","scale"]) u[key]=gl.getUniformLocation(program,key);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
    const count=data.length/13;
    return (w,h,cam,spread)=>{
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(const v of ["right","up","front"]) gl.uniform3fv(u[v],cam[v]);
      gl.uniform2f(u.scale,2*cam.scale/w,2*cam.scale/h);gl.uniform1f(u.target,cam.target);gl.uniform1f(u.spread,spread);
      gl.drawArrays(gl.TRIANGLES,0,count);
    };
  }
  function flatRenderer(ctx,faces,tile) {
    const light=unit([-.5,1,-.35]),rim=unit([.7,.3,.9]);
    for(const f of faces) {
      const k=.56+.52*Math.max(0,dot(f.n,light))+.23*Math.max(0,dot(f.n,rim));
      f.fill="rgb("+f.ink.map(x=>Math.round(clamp(x*k*255,0,255))).join(",")+")";
    }
    return (w,h,cam,spread)=>{
      ctx.clearRect(0,0,w,h);
      const order=[];
      for(const f of faces) {
        if(dot(cam.front,f.n)<.001)continue;
        const level=lift[f.layer]*spread-cam.target,top=f.n[1]>.998;
        order.push({f,level,top,depth:top?f.mid[1]+.5:dot(cam.front,f.mid)+level*cam.front[1]});
      }
      order.sort((a,b)=>a.f.layer-b.f.layer||a.top-b.top||a.depth-b.depth);
      for(const {f,level} of order) {
        const pts=f.p.map(p=>[w/2+dot(cam.right,p)*cam.scale,h/2-(dot(cam.up,p)+level*cam.up[1])*cam.scale]);
        if(f.mask) {
          const [a,b,,d]=pts;ctx.save();ctx.transform((b[0]-a[0])/tile.width,(b[1]-a[1])/tile.width,(d[0]-a[0])/tile.height,(d[1]-a[1])/tile.height,...a);
          ctx.drawImage(tile,0,0);ctx.restore();
        } else {
          ctx.fillStyle=f.fill;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
        }
      }
    };
  }
  function mount(canvas) {
    const faces=model(),tile=lithography(),gpu=document.createElement("canvas");
    let drawGPU;
    try {drawGPU=gpuRenderer(gpu,faces,tile);} catch (_) {drawGPU=null;}
    // Keep the visible canvas independent of the GPU surface for immediate recovery after context loss.
    const ctx=canvas.getContext("2d");
    if(!ctx) return {setExpansion(){},setPaused(){}};
    const drawFlat=flatRenderer(ctx,faces,tile),motion=matchMedia("(prefers-reduced-motion: reduce)");
    let spread=0,goal=0,angleX=0,angleY=0,mouseX=0,mouseY=0,phase=0;
    let active=true,paused=false,pending=0,last=0,width=0,height=0;
    function draw() {
      if(width<1||height<1)return;
      const d=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.round(width*d)),h=Math.max(1,Math.round(height*d));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      const cam=camera(w,h,.60+angleX*.13+Math.sin(phase*.24)*.03,.68-angleY*.077+Math.cos(phase*.19)*.009,spread);
      if(drawGPU) {
        if(gpu.width!==w||gpu.height!==h){gpu.width=w;gpu.height=h;}
        drawGPU(w,h,cam,spread);ctx.clearRect(0,0,w,h);ctx.drawImage(gpu,0,0);
      } else drawFlat(w,h,cam,spread);
    }
    function queue() {if(active&&!document.hidden&&!pending) pending=requestAnimationFrame(frame);}
    function frame(time) {
      pending=0;
      if(!active||document.hidden){last=0;return;}
      const moving=!paused&&!motion.matches,dt=last?Math.min((time-last)/1000,.12):.05;
      if(moving&&dt<(drawGPU?1/30:1/20)){queue();return;}
      last=time;
      const ease=moving?1-Math.exp(-dt*12):1;
      spread+=(goal-spread)*ease;angleX+=(mouseX-angleX)*ease;angleY+=(mouseY-angleY)*ease;
      if(moving)phase+=dt;
      draw();if(moving)queue();
    }
    function size() {
      const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;queue();
    }
    size();
    if(typeof ResizeObserver!=="undefined") new ResizeObserver(size).observe(canvas);
    else window.addEventListener("resize",size,{passive:true});
    if(typeof IntersectionObserver!=="undefined") new IntersectionObserver(([entry])=>{active=entry.isIntersecting;if(active){last=0;queue();}}).observe(canvas);
    canvas.addEventListener("pointermove",event=>{
      if(event.pointerType==="touch"||motion.matches||paused)return;
      const r=canvas.getBoundingClientRect();mouseX=clamp((event.clientX-r.left)/r.width*2-1,-1,1);mouseY=clamp((event.clientY-r.top)/r.height*2-1,-1,1);queue();
    },{passive:true});
    canvas.addEventListener("pointerleave",()=>{mouseX=mouseY=0;queue();});
    gpu.addEventListener("webglcontextlost",event=>{event.preventDefault();drawGPU=null;queue();});
    document.addEventListener("visibilitychange",()=>{last=0;queue();});
    if(motion.addEventListener) motion.addEventListener("change",()=>{mouseX=mouseY=0;queue();});
    return {setExpansion(value){if(Number.isFinite(value)){goal=clamp(value,0,1);queue();}},setPaused(value){paused=Boolean(value);queue();}};
  }
  window.SiliconInstrument={mount};
})();
