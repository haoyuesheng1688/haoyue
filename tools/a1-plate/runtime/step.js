// Tessellate each developed panel cell around its hole, sharing all boundary vertices.
function step(m){
 const cells=[], horizontal=new Map(),vertical=new Map(), span=m.length/4;
 const snap=n=>Math.round(n*1e7)/1e7, L=snap(m.length);
 function add(map,key,value){if(!map.has(key))map.set(key,new Set());map.get(key).add(value)}
 function cell(x0,x1,y0,y1,hole){
   [x0,x1,y0,y1]=[x0,x1,y0,y1].map(snap);
   cells.push({x0,x1,y0,y1,hole});
   for(const y of [y0,y1]){
     for(const x of [x0,x1])add(horizontal,y,x);
     for(let i=Math.floor(x0/L*120)+1;i<120 && i*L/120<x1;i++)add(horizontal,y,snap(i*L/120));
   }
   for(const x of [x0,x1])for(const y of [y0,y1])add(vertical,x===L?0:x,y);
 }
 for(let s=0;s<4;s++){
   const rows=new Map();
   for(const h of m.holes.filter(h=>Math.floor(h.x/span)===s)){
     if(!rows.has(h.y))rows.set(h.y,[]);rows.get(h.y).push(h);
   }
   const ys=[...rows.keys()];
   if(!ys.length)cell(s*span,(s+1)*span,0,m.height,null);
   ys.forEach((y,j)=>{
     const row=rows.get(y);
     row.forEach((h,i)=>cell(i?(row[i-1].x+h.x)/2:s*span,i+1<row.length?(row[i+1].x+h.x)/2:(s+1)*span,
       j?(ys[j-1]+y)/2:0,j+1<ys.length?(ys[j+1]+y)/2:m.height,h));
   });
 }
 for(const map of [horizontal,vertical])for(const [k,v] of map)map.set(k,[...v].sort((a,b)=>a-b));
 const data=[],faces=[],points=new Map(), coords=new Map(), vertices=new Map(), edges=new Map();
 function entity(t){data.push('#'+(data.length+1)+'='+t+';');return '#'+data.length}
 function point(p,layer){
   const x=snap(p[0])===L?0:snap(p[0]),y=snap(p[1]),key=[x,y,layer].join(',');
   if(!points.has(key)){
     const a=x/L*2*Math.PI,r=(m.diameter+layer*m.thick)/2;
     const xyz=[r*Math.cos(a),r*Math.sin(a),y];
     const id=entity("CARTESIAN_POINT('',("+xyz.map(n=>n.toFixed(9)).join(',')+"))");
     points.set(key,id);coords.set(id,xyz);vertices.set(id,entity("VERTEX_POINT('',"+id+")"));
   }
   return points.get(key);
 }
 function diff(a,b){return a.map((v,i)=>v-b[i])}
 function direction(v){const norm=Math.hypot(...v);return entity("DIRECTION('',("+v.map(n=>(n/norm).toFixed(12)).join(',')+"))")}
 function face(ids){
   const oriented=ids.map((a,i)=>{
     const b=ids[(i+1)%3],key=[a,b].sort().join(',');
     if(!edges.has(key)){
       const vec=diff(coords.get(b),coords.get(a)),dir=direction(vec);
       const vector=entity("VECTOR('',"+dir+",1.)"),line=entity("LINE('',"+a+","+vector+")");
       edges.set(key,[a,entity("EDGE_CURVE('',"+vertices.get(a)+","+vertices.get(b)+","+line+",.T.)")]);
     }
     const [start,edge]=edges.get(key);
     return entity("ORIENTED_EDGE('',*,*,"+edge+","+(start===a?".T.":".F.")+")");
   });
   const [a,b,c]=ids.map(id=>coords.get(id)), u=diff(b,a),v=diff(c,a);
   const normal=direction([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
   const axis=entity("AXIS2_PLACEMENT_3D('',"+ids[0]+","+normal+","+direction(u)+")"),plane=entity("PLANE('',"+axis+")");
   const loop=entity("EDGE_LOOP('',("+oriented.join(',')+"))"),bound=entity("FACE_OUTER_BOUND('',"+loop+",.T.)");
   faces.push(entity("ADVANCED_FACE('',("+bound+"),"+plane+",.T.)"));
 }
 function skin(a,b,c){for(const l of [1,-1])face((l===1?[a,b,c]:[c,b,a]).map(p=>point(p,l)))}
 function rim(a,b){face([point(b,1),point(a,1),point(a,-1)]);face([point(b,1),point(a,-1),point(b,-1)])}
 for(const {x0,x1,y0,y1,hole} of cells){
   const xs=y=>horizontal.get(y).filter(x=>x>=x0&&x<=x1).map(x=>[x,y]);
   const ys=x=>vertical.get(x===L?0:x).filter(y=>y>y0&&y<y1).map(y=>[x,y]);
   const ring=[...xs(y0),...ys(x1),...xs(y1).reverse(),...ys(x0).reverse()];
   const cx=hole?.x??(x0+x1)/2,cy=hole?.y??(y0+y1)/2;
   for(let i=0;i<ring.length;i++){
     const a=ring[i],b=ring[(i+1)%ring.length];
     if(a[1]===b[1]&&(a[1]===0||a[1]===snap(m.height)))rim(a,b);
   }
   if(!hole){ring.forEach((a,i)=>skin([cx,cy],a,ring[(i+1)%ring.length]));continue}
   const angle=p=>(Math.atan2(p[1]-cy,p[0]-cx)+2*Math.PI)%(2*Math.PI);
   ring.sort((a,b)=>angle(a)-angle(b));
   const inner=Array.from({length:32},(_,i)=>[cx+m.d/2*Math.cos(i*Math.PI/16),cy+m.d/2*Math.sin(i*Math.PI/16)]);
   let i=0,j=0;
   while(i<ring.length||j<32){
     const a=ring[i%ring.length],b=inner[j%32];
     const outerNext=i+1<ring.length?angle(ring[i+1]):angle(ring[0])+2*Math.PI;
     if(i<ring.length&&(j===32||outerNext<=(j+1)*Math.PI/16)){const c=ring[(++i)%ring.length];skin(a,c,b)}
     else{const c=inner[(++j)%32];skin(a,c,b);rim(c,b)}
   }
 }
 const shell=entity("CLOSED_SHELL('',("+faces.join(',')+"))"), solid=entity("MANIFOLD_SOLID_BREP('A1',"+shell+")");
 const ref=entity("APPLICATION_CONTEXT('mechanical design')");
 entity("APPLICATION_PROTOCOL_DEFINITION('international standard','config_control_design',1994,"+ref+")");
 const ctx=entity("MECHANICAL_CONTEXT('',"+ref+",'mechanical')"),prod=entity("PRODUCT('A1','A1','',("+ctx+"))");
 const form=entity("PRODUCT_DEFINITION_FORMATION_WITH_SPECIFIED_SOURCE('1','',"+prod+",.MADE.)");
 const pc=entity("DESIGN_CONTEXT('',"+ref+",'design')"),pd=entity("PRODUCT_DEFINITION('design','',"+form+","+pc+")");
 const shape=entity("PRODUCT_DEFINITION_SHAPE('','',"+pd+")");
 const mm=entity("(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))"),rad=entity("(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))"),sr=entity("(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())");
 const tol=entity("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(0.00001),"+mm+",'distance_accuracy_value','')");
 const gc=entity("(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(("+tol+")) GLOBAL_UNIT_ASSIGNED_CONTEXT(("+[mm,rad,sr].join(',')+")) REPRESENTATION_CONTEXT('','3D'))");
 const rep=entity("ADVANCED_BREP_SHAPE_REPRESENTATION('',("+solid+"),"+gc+")");entity("SHAPE_DEFINITION_REPRESENTATION("+shape+","+rep+")");
 return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('A1 perforated plate'),'2;1');\nFILE_NAME('A1.step','"+new Date().toISOString().slice(0,19)+"',('A1'),(''),'A1','A1','');\nFILE_SCHEMA(('CONFIG_CONTROL_DESIGN'));\nENDSEC;\nDATA;\n"+data.join('\n')+"\nENDSEC;\nEND-ISO-10303-21;\n";
}
