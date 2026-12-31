// Drawings made from the facts of a flat, shown when there is no photo.
// The house front follows the data: height, age, style, balcony and garden; the lit window sits on the flat's floor.
export function house(l,label,h=200){
 l={...l,floors:l.floors??Math.max(5,l.floor??0),floor:l.floor??2,year:l.year??1960,rooms:l.rooms??2};
 const W=320,rn=n=>(l.id*37+n*53)%97/97,fl=Math.min(l.floors,8)+1,on=l.floor==0?0:Math.max(1,Math.round(l.floor/l.floors*(fl-1)));
 const era=l.year<1919?0:l.year<1950?1:l.year<1995?2:3,sky=[['#bfe0f2','#e4f3f7'],['#ffd49a','#ffecc7'],['#f7b79b','#ffe0c4'],['#a9cdf0','#d9ecfa']][l.id%4];
 const wall=[['#e0a458','#c4594a','#e9d3a4','#7fa08c'],['#b23a26','#e8b437','#2f5da8','#efe6d2'],['#dfe2e8','#e8c5a5','#b9cddd','#e6dfc9'],['#fbfaf6','#a5523d','#6b7b99','#e9e2d6']][era][(l.id*3+(l.id>>2))%4];
 const trim=era==0?'#fff6e6':'#fff',cols=era==2?7:era==3?6:5,bw=era==2?232:216,x0=(W-bw)/2,g0=h-14,roof=era<2?20:5,fh=Math.min(30,(g0-34-(era<2?18:0))/fl),top=g0-fl*fh,cw=bw/cols;
 const B=(x,y,w,q,f,o='')=>`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${q.toFixed(1)}" fill="${f}" ${o}/>`;
 let g=B(0,0,W,h,sky[0])+B(0,h*.42,W,h*.6,sky[1])+`<circle cx="${40+rn(1)*70}" cy="${26+rn(2)*18}" r="13" fill="#fff" opacity=".85"/><path d="M${210+rn(3)*50} 34h52a9 9 0 0 0-9-9 14 14 0 0 0-26-4 10 10 0 0 0-17 13z" fill="#fff" opacity=".8"/>`;
 // neighbours
 for(const[x,w,c,n]of[[-8,x0+4,'#d98f72',4],[x0+bw+4,x0+8,'#8fa3cc',5]]){const t=g0-62-rn(n)*46;g+=B(x,t,w,g0-t,c,'opacity=".75"')+B(x,t-6,w,6,'#6b5160','opacity=".6"');for(let y=t+9;y<g0-14;y+=20)for(let i=0;i<2;i++)g+=B(x+9+i*17,y,9,12,'#fff','opacity=".5"')}
 if(era<2)g+=`<path d="M${x0-6} ${top}l${era?20:12}-${roof}h${bw-(era?28:12)}l${era?20:12} ${roof}z" fill="${era?'#a33d28':'#525a72'}"/><path d="M${x0+bw*.6} ${top}V${top-roof}h${bw*.4-(era?14:6)}l${era?20:12} ${roof}z" fill="#15192a" opacity=".15"/>`+B(x0+bw-52,top-roof-9,12,15,'#7c3424')+B(x0+30,top-roof-6,9,12,'#7c3424')+(era?[.2,.5,.8].map(p=>B(x0+bw*p-8,top-15,16,12,'#fff')+B(x0+bw*p-5.5,top-12.5,11,9.5,'#3c4a70')).join(''):'');
 g+=B(x0,top,bw,g0-top,wall)+(era==2?B(x0-2,top-5,bw+4,5,'#7a8499')+B(x0+bw-40,top-14,22,9,'#9aa3b5'):era==3?B(x0+bw*.22,top-15,bw*.56,15,'#dfe3ea')+B(x0+bw*.3,top-11,bw*.4,9,'#8fb6cf')+B(x0-2,top-3,bw+4,4,'#59607a'):B(x0-4,top-2,bw+8,5,trim));
 const mid=Math.floor(cols/2),lit=l.id%2?mid-1:mid+1,shop=era==0&&l.floor>0;
 for(let f=0;f<fl;f++){const y=g0-(f+1)*fh;
  if(era==2)g+=B(x0,y+fh-1,bw,1.4,'#15192a','opacity=".22"');if(era==0&&f==1)g+=B(x0-2,y+fh-2,bw+4,3,trim);
  for(let c=0;c<cols;c++){const cx=x0+c*cw;
   if(!f&&c==mid){g+=`<path d="M${cx+cw*.18} ${g0}v-${fh*.62}a${cw*.32} ${fh*.24} 0 0 1 ${cw*.64} 0v${fh*.62}z" fill="${['#1f5a4a','#7c2517','#1f3f94'][l.id%3]}"/><circle cx="${cx+cw*.68}" cy="${g0-fh*.34}" r="1.3" fill="#ffc629"/>`;continue}
   if(!f&&shop&&c!=mid){if(c%2==0){const a=['#c0301d','#1f3f94','#2f6a4a'][l.id%3];g+=B(cx+3,y+fh*.3,cw-6,fh*.7,'#2b3a5e')+B(cx+6,y+fh*.42,cw-12,fh*.5,'#ffe3a0');for(let i=0;i<6;i++)g+=B(cx+1+i*(cw-2)/6,y+fh*.16,(cw-2)/6,fh*.26,i%2?'#fff':a);continue}}
   const is=f==on&&(c==lit||l.rooms>=3&&c==lit-1&&(on||c!=mid)),ww=cw*(era==3?(c%2?.7:.42):era==2?.6:.4),wh=fh*(era==3?.66:.58),x=cx+(cw-ww)/2,wy=y+fh*.22;
   if(era==2&&(c+l.id)%3==0)g+=B(cx+1,y+1,cw-2,fh-2,['#e8704f','#4f86c6','#f0b93a'][l.id%3],'opacity=".55"');
   if(era==0&&f&&f<fl-1)g+=`<path d="M${x-3} ${wy-1.6}l${ww/2+3}-${fh*.15}l${ww/2+3} ${fh*.15}z" fill="${trim}"/>`;
   if(era==1)g+=B(x-ww*.42,wy,ww*.34,wh,l.id%3?'#2d6a52':'#fff')+B(x+ww*1.08,wy,ww*.34,wh,l.id%3?'#2d6a52':'#fff');
   g+=B(x-1.3,wy-1.3,ww+2.6,wh+2.6,trim)+B(x,wy,ww,wh,is?'#ffc629':(c*5+f*3+l.id)%11==0?'#8d9cc4':'#34426a')+(is?'':`<path d="M${x} ${wy+wh}V${wy+wh*.45}L${x+ww*.6} ${wy}h${ww*.25}z" fill="#fff" opacity=".16"/>`)+B(x+ww/2-.6,wy,1.2,wh,trim);
   if(is&&c==lit&&l.id%3==0&&!l.feat.includes('balcony'))g+=`<path d="M${x+2} ${wy+wh}c0-5 1-6 2-7l0-3 2 1.6h1.6l2-1.6v3.4c2 1 3 3 3 6.6z" fill="#15192a"/>`;
   if(l.feat.includes('balcony')&&f&&(c==lit||era>=2&&(c+l.id)%3==1)){const k=era==1?'#fff':era==3?'#c4d0de':era==2?'#f4f4f4':'#2c3657';g+=B(x-4,wy+wh*.66,ww+8,wh*.6,k)+B(x-5,wy+wh*.62,ww+10,1.6,'#15192a','opacity=".5"');if((c+f+l.id)%2)for(let i=0;i<3;i++)g+=`<circle cx="${x+1+i*ww/2.2}" cy="${wy+wh*.6}" r="2.6" fill="${i%2?'#e2574c':'#3e8a55'}"/>`}}}
 g+=B(x0+bw*.8,top,bw*.2,g0-top,'#15192a','opacity=".1"')+B(0,g0,W,4,'#c9c3bb')+B(0,g0+4,W,h-g0-4,'#565d75');
 const tree=(x,q,c)=>`<path d="M${x-1.8} ${g0}v-${q*.8}h3.6v${q*.8}z" fill="#6a4632"/><circle cx="${x}" cy="${g0-q}" r="${q*.46}" fill="${c}"/><circle cx="${x-q*.3}" cy="${g0-q*.78}" r="${q*.32}" fill="${c}"/><circle cx="${x+q*.3}" cy="${g0-q*.8}" r="${q*.34}" fill="${c}"/><circle cx="${x-q*.12}" cy="${g0-q*1.12}" r="${q*.2}" fill="#fff" opacity=".16"/>`;
 g+=l.feat.includes('garden')?tree(26,58,'#3f8052')+tree(294,48,'#2f6f45')+`<path d="M0 ${g0}q12-13 24 0 10-11 20 0zM262 ${g0}q12-12 22 0 14-14 36 0z" fill="#4d9160"/>`:tree(l.id%2?22:300,46,'#4f8a5b');
 if(l.id%3==1)g+=`<g fill="none" stroke="#15192a" stroke-width="1.7"><circle cx="246" cy="${g0-3}" r="6"/><circle cx="264" cy="${g0-3}" r="6"/><path d="M246 ${g0-3}l5-9h10l3 9M251 ${g0-12}l5 9 5-9M249 ${g0-15}h5M261 ${g0-12}l-1-4h4"/></g>`;
 return`<svg viewBox="0 0 ${W} ${h}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${label}">${g}</svg>`}
// Skyline with the elevated U-Bahn
export function sky(){const R=(x,y,w,h,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;let g=`<circle cx="1130" cy="205" r="88" fill="var(--sun)"/>`;
 g+=`<path fill="var(--far)" d="M0 430V268h70v-30h60v44h90v-66h54v52h96v-28h70v46h80v-74h44v60h110v-34h78v38h90v-58h60v50h84v-30h66v44h90v-62h58v48h100v-28h100v178z"/>`;
 g+=`<path fill="var(--mid)" d="M900 400V214l-7-9V178a25 25 0 0 1 4-46l2-104h4l2 104a25 25 0 0 1 4 46v27l-5 9v186z"/><path d="M877 158a25 14 0 0 0 48 0z" fill="#fff" opacity=".25"/>`;
 const C=['#b23a26','#e2b13c','#efe0c2','#2f5da8','#c96f4a','#7f9e8a'];let x=-20,i=0;while(x<1420){const w=92+(i*37)%46,t=248+(i*53)%50,c=C[i%6];g+=`<path d="M${x-4} ${t}l16-22h${w-24}l16 22z" fill="${i%2?'#4d5263':'#8c2f20'}"/>`+R(x,t,w,190,c)+R(x+w-16,t,16,190,'#15192a22');
  const n=3+(i%2),q=w/n;for(let r=0;r<3;r++)for(let k=0;k<n;k++)g+=`<rect x="${x+k*q+q*.28}" y="${t+13+r*32}" width="${q*.44}" height="19" fill="${(i*3+r*5+k*7)%6==0?'#ffc629':'#26304f'}" stroke="#fff" stroke-width="2"/>`;x+=w+(i%3==1?22:0);i++}
 g+=`<g id="train">${[0,1,2].map(k=>`<g transform="translate(${k*122})">${R(0,324,118,36,'#ffc629')}${R(0,350,118,4,'#15192a')}${[8,34,60,86].map(a=>R(a,331,20,13,'#26304f')).join('')}${R(20,360,16,5,'#15192a')}${R(82,360,16,5,'#15192a')}</g>`).join('')}</g>`;
 g+=R(0,364,1400,12,'#3a4568');for(let a=0;a<1400;a+=100)g+=`<path d="M${a} 376h100v54h-9v-10a41 34 0 0 0-82 0v10h-9z" fill="#59678f"/>`;
 return`<svg viewBox="0 0 1400 430" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${g}</svg>`}
const IC={out:'M14 5h5v5M19 5l-8 8M17 14v5H5V7h5',size:'M4 4h16v16H4zM4 9h4M4 14h4M9 20v-4M14 20v-4',floor:'M4 20h5v-5h5v-5h6V4',pin:'M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',cal:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',list:'M4 6h16M4 12h16M4 18h16',map:'M9 4 3 6.500v14L9 18l6 2.500 6-2.500V4l-6 2.500zM9 4v14M15 6.500v14',train:'M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M8.500 14h.01M15.500 14h.01M8 17l-2 4M16 17l2 4',heart:'M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z'};
export const ic=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
export const ico={flats:'M3 21V10l9-7 9 7v11h-6v-7H9v7z',alerts:'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',apps:'M21 3 3 10l7 3 3 7z',settings:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7z'};
