const el=id=>document.getElementById(id);
const schema=[['q','热风风量 (m³/h)',1200],['area','进风截面积 (m²)',''],['v','进风风速 (m/s)',15],['h','进风口高 (m)',.15],['temp','热风温度 (℃)',180],['rho','热风密度 (kg/m³)',''],['eta','面积缩放比 η',.95],['k','经验修正系数 K',1.39],['ratio','目标动静压比',2],['d','冲孔孔径 (mm)',10],['local','盲板局部开孔率',.35],['given','已知直径 (m)',.25],['thick','板厚 (mm)',2]];
const alphas=[.76,.92,1.08,1.24];
function field(parent,id,title,value){let label=document.createElement('label');label.textContent=title;let input=document.createElement('input');input.type='number';input.step='any';input.value=value;input.id=id;input.placeholder='可选';label.append(input);el(parent).append(label)}
schema.forEach(([id,title,v])=>field('fields',id,title,v));alphas.forEach((a,i)=>field('coeff','alpha'+i,'第 '+(i+1)+' 段',a));
const conditions=[[5000,.28],[10800,.4],[20000,.55],[40000,.75]];
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
el('cases').innerHTML=table(['风量 (m³/h)','高度 (m)','最优直径 (mm)','压降 (Pa)'],conditions.map(([q,h],i)=>['<input aria-label="工况风量" type="number" id="q'+i+'" value="'+q+'">','<input aria-label="工况高度" type="number" step="any" id="h'+i+'" value="'+h+'">','<span id="diam'+i+'"></span>','<span id="press'+i+'"></span>']));
let model;
const fmt=(n,k=1)=>Number(n.toFixed(k)).toLocaleString('zh-CN',{maximumFractionDigits:k});
function draw(m){
 const c=el('plot'),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);if(!m)return;
 const scale=Math.min(1000/m.length,280/m.height),w=m.length*scale,h=m.height*scale,x=(1100-w)/2,y=(380-h)/2;
 ctx.fillStyle='#35645b';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#a1c1a4';ctx.strokeRect(x,y,w,h);
 ctx.fillStyle='#d4efa9';for(const p of m.holes){ctx.beginPath();ctx.arc(x+p.x*scale,y+(m.height-p.y)*scale,m.d*scale/2,0,2*Math.PI);ctx.fill()}
 ctx.font='18px sans-serif';ctx.fillText(fmt(m.length)+' × '+fmt(m.height)+' mm',x,y+h+28);
}
function update(){
 model=null;el('detail').replaceChildren();el('msg').textContent='';el('metrics').replaceChildren();el('segments').replaceChildren();el('check').replaceChildren();draw(null);
 conditions.forEach((_,i)=>{el('diam'+i).textContent=el('press'+i).textContent='—'});
 try{
 const p={};for(const [id,title] of schema){
 const input=el(id), n=input.valueAsNumber;
 if(!input.validity.badInput && input.value==='' && ['rho','area','given'].includes(id)){p[id]=null;continue}
 if(!Number.isFinite(n)||(id==='temp'?n<=-273.15:n<=0))throw Error('请检查'+title);p[id]=n}
 p.alpha=alphas.map((_,i)=>el('alpha'+i).valueAsNumber);if(!p.alpha.every(v=>v>0))throw Error('请填写正数分段系数。');
 conditions.forEach((_,i)=>{try{const q=el('q'+i).valueAsNumber,h=el('h'+i).valueAsNumber;if(!(q>0&&h>0))return;const m=design({...p,q,h,area:null});el('diam'+i).textContent=fmt(m.diameter);el('press'+i).textContent=fmt(m.pressure)}catch{}});
 const known=el('mode').value==='given';if(known&&!p.given)throw Error('请填写校核用已知直径。');
 const m=design(p,known);model=m;draw(m);
 el('metrics').innerHTML=[['安装直径',fmt(m.diameter)+' mm'],['目标开孔率',fmt(m.phi*100,2)+'%'],['估算压降',fmt(m.pressure)+' Pa'],['实际排孔',m.holes.length+' 孔']].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('');
 el('segments').innerHTML=table(['区段','冲孔区开孔率','孔距 (mm)','公式估算孔数','图纸孔数'],m.segments.map((s,i)=>[i*90+'°–'+(i+1)*90+'°',fmt(s.rate*100,2)+'%',fmt(s.pitch,2),s.estimate,s.count]));
 const effective=m.height-2*m.margin, plate=m.length*m.height/1e6, open=plate*m.phi;
 const limit=r=>1-r*p.eta**2/(1.75*p.k);
 const diameterLimit=r=>limit(r)>0?fmt(p.eta*m.width*1000/(pi*limit(r)))+' mm':'无上限';
 el('detail').innerHTML=table(['计算项','结果'],[
 ['实际风量',fmt(m.flow)+' m³/h'],['进风截面积',fmt(m.inlet,5)+' m²'],['进风口宽',fmt(m.width*1000)+' mm'],
 ['密度',fmt(m.density,4)+' kg/m³'],['进风动压',fmt(m.pd)+' Pa'],['理论压降',fmt(m.pressure/p.k)+' Pa'],
 ['展开周长',fmt(m.length)+' mm'],['展开面积',fmt(plate,5)+' m²'],['目标流通面积',fmt(open,5)+' m²'],
 ['孔口平均风速',fmt(m.flow/3600/open)+' m/s'],['高度折减系数',fmt(effective/m.height,3)],['有效冲孔高度',fmt(effective)+' mm'],
 ['分段系数均值',fmt(p.alpha.reduce((a,b)=>a+b,0)/4,3)],['压力比 1.5 对应直径',diameterLimit(1.5)],
 ['压力比 2.5 对应直径',diameterLimit(2.5)],['开孔率边界（r=2.5 / 1.5）',fmt(limit(2.5)*100)+'% / '+fmt(limit(1.5)*100)+'%']
 ]);
 const r=m.pressure/m.pd;
 el('check').textContent='压降'+(m.pressure>=150&&m.pressure<=280?'合格':'超出 150–280 Pa')+' · 动静压比 '+fmt(r,2)+(r>=1.5&&r<=2.5?'（合格）':'（超出范围）')+' · 上下盲板各 '+fmt(m.margin)+' mm · 图纸开孔率 '+fmt(m.holes.length*pi*m.d**2/4/m.length/m.height*100,2)+'%';
 if(m.segments.some(s=>!s.count))el('msg').textContent='部分区段无法容纳完整圆孔，请调整尺寸后导出。';
 }catch(e){el('msg').textContent=e.message}
 const invalid=!model||model.segments.some(s=>!s.count);el('cad').disabled=invalid;el('sw').disabled=invalid||model.holes.length>800;
 if(!invalid&&el('sw').disabled)el('msg').textContent='当前模型超过浏览器 STEP 导出的 800 孔上限，仍可导出 DXF。';
}
function save(format){
 if(!model)return;const blob=new Blob([format==='step'?step(model):dxf(model)],{type:'application/octet-stream'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='A1-'+el('mode').value+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
el('sw').onclick=()=>save('step');el('cad').onclick=()=>save('dxf');document.addEventListener('input',update);update();
