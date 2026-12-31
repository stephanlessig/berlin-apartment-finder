// Builds a small weekday-morning network of Berlin from the VBB timetable.
// Usage: node tools/transit.cjs node_modules (with vbb-trips and vbb-stations installed). DAY is a normal Tuesday in that timetable.
const fs=require('fs'),rl=require('readline');const D=process.argv[2]+'/vbb-trips/data/',DAY=Date.UTC(2026,2,10)/1e3; // Tuesday, CET=UTC+1
const T0=DAY+6*3600,T1=DAY+8*3600;
const lines=new Map(fs.readFileSync(D+'lines.ndjson','utf8').trim().split('\n').map(l=>JSON.parse(l)).map(l=>[l.id,l]));
const st=new Map();for(const [id,name,w,lat,lon] of JSON.parse(fs.readFileSync(process.argv[2]+'/vbb-stations/data.json')))st.set(id.split(':').slice(0,3).join(':'),{name,lat,lon,w});
st.set('de:11000:900003200',{name:'S+U Hauptbahnhof',lat:52.5251,lon:13.3694,w:0});const key=id=>id.split(':').slice(0,3).join(':'),miss=new Set();
const pats=new Map();
rl.createInterface({input:fs.createReadStream(D+'schedules.ndjson')}).on('line',l=>{const s=JSON.parse(l),ln=lines.get(s.route.line);if(!ln)return;
 let seq=s.route.stops.map((id,i)=>{const k=key(id),p=st.get(k);if(!p){miss.add(k);return undefined}return p.lat>52.32&&p.lat<52.69&&p.lon>13.05&&p.lon<13.8?{k,t:s.sequence[i].departure??s.sequence[i].arrival}:null});
 // the longest run inside the area
 let runs=[],r=[];for(const x of seq){if(x===undefined)continue;if(x){if(!r.length||r.at(-1).k!==x.k)r.push(x)}else{runs.push(r);r=[]}}runs.push(r);r=runs.sort((a,b)=>b.length-a.length)[0];if(r.length<2)return;
 const n=s.starts.filter(t=>{const x=t+r[0].t;return x>=T0&&x<T1}).length;if(!n)return;
 const id=ln.name+'|'+ln.product+'|'+r.map(x=>x.k).join(',');let p=pats.get(id);if(!p)pats.set(id,p={name:ln.name,product:ln.product,k:r.map(x=>x.k),n:0,t:r.map(()=>0)});
 r.forEach((x,i)=>p.t[i]+=(x.t-r[0].t)*n);p.n+=n;
}).on('close',()=>{let P=[...pats.values()].sort((a,b)=>b.n-a.n);console.log('patterns',P.length,'missing stations',miss.size);
 const used=new Map(),idx=k=>{if(!used.has(k))used.set(k,used.size);return used.get(k)};
 // drop short-turn variants that are part of a more frequent or longer one, and add their trips to it
 const keep=[];for(const p of P.sort((a,b)=>b.k.length-a.k.length||b.n-a.n)){const s=','+p.k.join(',')+',';const q=keep.find(q=>q.name===p.name&&q.product===p.product&&q.s.includes(s));if(q){(q.sub??=[]).push([p.n,p.k.length])}else keep.push(Object.assign(p,{s}))}
 // a variant that is a tiny share of the line only blurs it
 console.log('kept',keep.length);
 const out=keep.map(p=>{const n=p.n+(p.sub??[]).reduce((a,[n,l])=>a+n*l/p.k.length,0);return[p.name,Math.min(60,Math.max(2,Math.round(120/n))),p.k.map(idx),p.t.slice(1).map((t,i)=>Math.max(0,Math.round((t-p.t[i])/p.n/6)))]});
 const S=[...used.keys()].map(k=>{const s=st.get(k);return[Math.round(s.lat*1e4)-523000,Math.round(s.lon*1e4)-130000]});
 const rail=new Set();for(const p of keep)if(['subway','suburban','regional'].includes(p.product))p.k.forEach(k=>rail.add(k));const names={};for(const k of [...rail].sort((a,b)=>st.get(a).name.localeCompare(st.get(b).name))){const n=st.get(k).name.replace(/ \(Berlin\)/,'').replace(/, Bhf$/,'').replace(/ Bhf$/,'');if(!(n in names)&&used.has(k))names[n]=used.get(k)}
 const o={source:'VBB Verkehrsverbund Berlin-Brandenburg GmbH, CC BY, timetable of Tuesday 10 March 2026, 7 to 9, simplified',stops:S,lines:out,names};fs.writeFileSync('site/data/transit.json',JSON.stringify(o));
 console.log('stops',S.length,'bytes',JSON.stringify(o).length,'gz',require('zlib').gzipSync(JSON.stringify(o)).length);
 console.log(out.filter(x=>/^U[1-9]$|^S41$/.test(x[0])).map(x=>[x[0],x[1],x[2].length,x[3].reduce((a,b)=>a+b)/10].join('/')).join(' '))});
