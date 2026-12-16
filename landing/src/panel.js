// Panel de Agrótico Smart: imita los módulos del panel con datos de ejemplo.
(function(){
  var app = document.querySelector('.app'); if(!app) return;
  var NS='http://www.w3.org/2000/svg';
  var robots = [
    {id:'AS01', nombre:'AS01 · Cafetal', uuid:'a3f2-91c4-0d7e', estado:'activo', lecturas:9214, x:172, y:94,
     t:[16,15.5,15,14.6,14.4,15,16.8,18.6,20.4,21.8,22.9,23.4,23.1,22.2,21.4,20.6,19.6,18.7,18,17.4,17,16.7,16.4,16.2],
     s:{temp:21.4,hum:78,co2:412,lux:38200,suelo:38,uv:7}},
    {id:'AS02', nombre:'AS02 · Tarrazú', uuid:'7be0-55a1-c2f9', estado:'activo', lecturas:6871, x:162, y:104, izq:true,
     t:[14,13.6,13.2,12.9,12.8,13.4,15,17,19,20.6,21.6,22,21.7,20.8,19.9,19,18.1,17.2,16.5,15.9,15.4,15,14.7,14.4],
     s:{temp:19.8,hum:82,co2:405,lux:41600,suelo:44,uv:8}},
    {id:'AS03', nombre:'AS03 · Zarcero', uuid:'e41d-08bb-3a62', estado:'mantenimiento', lecturas:2347, x:142, y:73,
     t:[12.5,12.1,11.8,11.5,11.4,11.9,13.2,15,16.8,18.2,19.1,19.5,19.3,18.5,17.7,16.9,16,15.3,14.7,14.2,13.8,13.5,13.2,12.9],
     s:{temp:17.2,hum:88,co2:398,lux:29800,suelo:52,uv:6}}
  ];
  var defs=[
    ['temp','Temperatura ambiente','°C',40],['hum','Humedad relativa','%',100],['co2','Concentración CO2','ppm',1000],
    ['lux','Luz solar','lux',100000],['suelo','Humedad del suelo','%',100],['uv','Índice UV','',11]
  ];
  var fmt=function(n,d){return Number(n).toLocaleString('es-CR',{maximumFractionDigits:d||0,minimumFractionDigits:d||0});};

  // Tabla de robots y puntos del mapa
  var tb=document.getElementById('rbs'), pts=document.getElementById('pts');
  robots.forEach(function(r,i){
    var tr=document.createElement('tr'); tr.className='f'; tr.dataset.i=i;
    tr.innerHTML='<td class="nm"><b>'+r.nombre+'</b><span>'+r.uuid+'</span></td><td><span class="est'+(r.estado==='activo'?'':' man')+'">'+r.estado+'</span></td><td>'+fmt(r.lecturas)+'</td>';
    tr.addEventListener('click',function(){elegir(i);});
    tb.appendChild(tr);
    var g=document.createElementNS(NS,'g'); g.setAttribute('class','pt'); g.dataset.i=i;
    g.innerHTML='<circle class="o" cx="'+r.x+'" cy="'+r.y+'" r="6"/><circle class="p" cx="'+r.x+'" cy="'+r.y+'" r="5" fill="'+(r.estado==='activo'?'#4caf50':'#0057a3')+'"/><text x="'+(r.izq?r.x-9:r.x+9)+'" y="'+(r.y+3)+'" text-anchor="'+(r.izq?'end':'start')+'" font-family="JetBrains Mono,monospace" font-size="8" fill="rgb(23 32 15/.7)">'+r.id+'</text>';
    g.addEventListener('click',function(){elegir(i);});
    pts.appendChild(g);
  });

  // Gráfica de 24 h
  function linea(arr,min,max){
    var w=600,h=190,p=18;
    return arr.map(function(v,k){var x=k/(arr.length-1)*w, y=h-p-(v-min)/(max-min)*(h-2*p);return (k?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);}).join(' ');
  }
  function dibujar(path,d){
    path.setAttribute('d',d);
    var L=path.getTotalLength?path.getTotalLength():0;
    if(!L) return;
    path.style.transition='none'; path.style.strokeDasharray=L; path.style.strokeDashoffset=L;
    path.getBoundingClientRect();
    path.style.transition='stroke-dashoffset 1.2s cubic-bezier(.2,.7,.1,1)'; path.style.strokeDashoffset=0;
  }
  var sens=document.getElementById('sens'), cur=0, ultima=Date.now();
  function elegir(i){
    cur=i; ultima=Date.now(); var r=robots[i];
    document.getElementById('rbNombre').textContent=r.nombre;
    [].forEach.call(tb.children,function(tr){tr.classList.toggle('sel',+tr.dataset.i===i);});
    [].forEach.call(pts.children,function(g){g.classList.toggle('sel',+g.dataset.i===i);});
    var hum=r.t.map(function(v,k){return 95-(v-r.t[0])*2.4+Math.sin(k/3)*1.5;});
    var dT=linea(r.t,10,26), dH=linea(hum,55,100);
    dibujar(document.getElementById('gT'),dT); dibujar(document.getElementById('gH'),dH);
    document.getElementById('gA').setAttribute('d',dH+' L600 190 L0 190 Z');
    sens.innerHTML=defs.map(function(d){
      var v=r.s[d[0]], pc=Math.min(100,v/d[3]*100);
      return '<div><span class="tag">'+d[1]+'</span><b data-k="'+d[0]+'">'+fmt(v,d[0]==='temp'?1:0)+'<small>'+d[2]+'</small></b><span class="barra2"><i data-w="'+pc.toFixed(0)+'"></i></span></div>';
    }).join('');
    requestAnimationFrame(function(){[].forEach.call(sens.querySelectorAll('.barra2 i'),function(el){el.style.width=el.dataset.w+'%';});});
  }

  // Pestañas
  var tabs=app.querySelectorAll('.tabs button'), vistas=app.querySelectorAll('.vista');
  var agT=document.getElementById('agT'), agS=document.getElementById('agS');
  [].forEach.call(tabs,function(b){ b.addEventListener('click',function(){ if(agT&&b.dataset.t){ agT.textContent=b.dataset.t; agS.textContent=b.dataset.s||''; } }); });
  [].forEach.call(tabs,function(b){
    b.addEventListener('click',function(){
      [].forEach.call(tabs,function(x){x.classList.toggle('on',x===b);});
      [].forEach.call(vistas,function(v){v.classList.toggle('on',v.dataset.vista===b.dataset.v);});
      if(b.dataset.v==='inicio') elegir(+(tb.querySelector('.sel')||{dataset:{i:0}}).dataset.i);
      if(window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
  });

  var hecho=false;

  // ----- En vivo: cada 5 s llega una lectura nueva del robot elegido
  var hace=document.getElementById('hace');
  function pintarSensores(){
    var r=robots[cur];
    defs.forEach(function(d){
      var b=sens.querySelector('b[data-k="'+d[0]+'"]'); if(!b) return;
      var v=r.s[d[0]];
      b.innerHTML=fmt(v,d[0]==='temp'?1:0)+'<small>'+d[2]+'</small>';
      b.classList.remove('cambia'); void b.offsetWidth; b.classList.add('cambia');
      var bar=b.parentNode.querySelector('.barra2 i'); if(bar) bar.style.width=Math.min(100,v/d[3]*100).toFixed(0)+'%';
    });
  }
  var paso={temp:.2,hum:1,co2:4,lux:900,suelo:.5,uv:.4};
  var lim={temp:[8,32],hum:[40,99],co2:[350,900],lux:[0,99000],suelo:[10,95],uv:[0,11]};
  setInterval(function(){
    if(!hecho||document.hidden) return;
    var vis=app.querySelector('.vista.on'); if(!vis||vis.dataset.vista!=='inicio') return;
    var r=robots[cur]; if(r.estado!=='activo'){ if(hace) hace.textContent='robot en mantenimiento'; return; }
    for(var k in paso){ var v=r.s[k]+(Math.random()-.5)*2*paso[k]; r.s[k]=Math.max(lim[k][0],Math.min(lim[k][1],k==='temp'?Math.round(v*10)/10:Math.round(v))); }
    ultima=Date.now(); pintarSensores();
    var kp=app.querySelector('.kpis div:nth-child(4) b'); if(kp){ var n=+kp.textContent.replace(/\D/g,'')+1; kp.textContent=fmt(n); }
  },5000);
  setInterval(function(){
    if(!hace||robots[cur].estado!=='activo') return;
    var sg=Math.round((Date.now()-ultima)/1000); hace.textContent=sg<2?'ahora':'hace '+sg+' s';
  },1000);

  // ----- Simulador de lluvia
  var simR=document.getElementById('simR');
  if(simR){
    var dias=['hoy','mañana','el jueves','el viernes','el sábado','el domingo','el lunes'];
    var sim=function(){
      var mm=+simR.value, base=robots[0].s.suelo, fin=Math.min(96,Math.round(base+mm*0.78));
      document.getElementById('simMm').textContent=mm+' mm';
      document.getElementById('simB').style.width=fin+'%';
      document.getElementById('simP').textContent=fin+'%';
      var t='El suelo pasaría de '+base+' % a '+fin+' % de humedad. ';
      if(fin<45) t+='Igual convendría regar mañana temprano.';
      else if(fin<80) t+='No haría falta regar hasta '+dias[Math.min(6,1+Math.round((fin-45)/8))]+'.';
      else t+='Con tanta agua, revisá los drenajes para que no se encharque.';
      document.getElementById('simT').textContent=t;
    };
    simR.addEventListener('input',sim); sim();
  }

  // ----- Asistente: responde con los datos del robot elegido
  var mas=document.getElementById('chatMas'), cf=document.getElementById('chatF'), ci=document.getElementById('chatI');
  function responder(q){
    var r=robots[cur], s2=r.s, t=q.toLowerCase();
    if(/rieg|agua|regar/.test(t)) return 'El suelo del '+r.id+' está en '+s2.suelo+' %. '+(s2.suelo<45?'Conviene regar mañana antes de las 7, unos 15 minutos por surco.':'Todavía está bien, no hace falta regar hoy.');
    if(/hong|plaga|enferm|roya/.test(t)) return 'Con '+s2.hum+' % de humedad y '+fmt(s2.temp,1)+' °C '+(s2.hum>80?'hay riesgo de roya y hongos. Revisá el envés de las hojas esta semana.':'el riesgo de hongos es bajo por ahora.');
    if(/vend|precio|mercad|chile|caf/.test(t)) return 'El chile dulce subió 8 % esta semana en CENADA, así que es buen momento para vender. El café en fruta también va al alza, 3,2 %.';
    if(/sembr|siembr|cultiv|plant/.test(t)) return 'Con el suelo a '+s2.suelo+' % y '+fmt(s2.temp,1)+' °C de promedio, te sugiero frijol o culantro en el '+r.id+'.';
    if(/llov|lluv|clima|tiempo|pronóst/.test(t)) return 'Se esperan lluvias fuertes jueves y viernes, entre 75 y 80 % de probabilidad. El domingo vuelve el sol.';
    if(/co2|aire|luz|uv/.test(t)) return 'El '+r.id+' marca '+s2.co2+' ppm de CO2, '+fmt(s2.lux)+' lux e índice UV '+s2.uv+'. Todo dentro de lo normal.';
    return 'Puedo ayudarte con riego, siembra, plagas, clima y precios usando los datos de tus robots. Probá preguntarme cuándo regar.';
  }
  function burbuja(cls,txt){ var p=document.createElement('p'); p.className=cls; p.textContent=txt; mas.appendChild(p); return p; }
  function preguntar(q){
    q=(q||'').trim(); if(!q) return;
    burbuja('yo2',q); var ia=burbuja('ia escribe','');
    setTimeout(function(){
      var txt=responder(q), k=0; ia.classList.remove('escribe');
      (function esc(){ k+=3; ia.textContent=txt.slice(0,k); if(k<txt.length) setTimeout(esc,16); })();
    },650);
  }
  if(cf){
    cf.addEventListener('submit',function(e){e.preventDefault(); preguntar(ci.value); ci.value='';});
    [].forEach.call(document.querySelectorAll('#sug button'),function(b){b.addEventListener('click',function(){preguntar(b.textContent);});});
  }

  // ----- Precios: historial por producto
  var lista=document.getElementById('prL2');
  if(lista){
    var info={'Café en fruta':[3.2,'Va al alza por el buen grano de la temporada.'],'Tomate':[-5.1,'Bajó por la oferta alta. Si podés, esperá unos días para vender.'],'Papa':[1.4,'Estable, sin cambios fuertes.'],'Chile dulce':[8,'Subió 8 % en la semana. Buen momento para vender lo cosechado.'],'Culantro':[-2.6,'Bajó un poco, pero sigue en un precio alto.']};
    var serie=function(ch,sem){ var a=[],v=100,x=sem; for(var k=0;k<30;k++){ x=(x*9301+49297)%233280; v+= (x/233280-.5)*4 + ch/30*2.2; a.push(v);} return a; };
    var mostrar=function(li){
      [].forEach.call(lista.children,function(x){x.classList.toggle('sel',x===li);});
      var nom=li.children[0].textContent, d=info[nom]||[0,''], a=serie(d[0],nom.length*97);
      var mn=Math.min.apply(0,a)-2, mx=Math.max.apply(0,a)+2, L=linea(a,mn,mx);
      document.getElementById('prNom').textContent=nom;
      var pl=document.getElementById('prL'); pl.setAttribute('stroke',d[0]<0?'#b5512d':'#5f7f2b'); dibujar(pl,L);
      document.getElementById('prA').setAttribute('d',L+' L600 190 L0 190 Z');
      document.getElementById('prT').textContent=d[1];
    };
    [].forEach.call(lista.children,function(li){li.addEventListener('click',function(){mostrar(li);});});
    var abrir=function(){ mostrar(lista.children[3]); };
    [].forEach.call(tabs,function(b){ if(b.dataset.v==='mercado') b.addEventListener('click',function(){ if(!lista.querySelector('.sel')) abrir(); }); });
  }

  // ----- Noticias: filtro por tema
  var nf=document.getElementById('nf'), nl=document.getElementById('nl');
  if(nf){
    [].forEach.call(nf.children,function(b){
      b.addEventListener('click',function(){
        [].forEach.call(nf.children,function(x){x.classList.toggle('on',x===b);});
        [].forEach.call(nl.children,function(li){ var c=li.querySelector('.tag').textContent.split(' ·')[0]; li.classList.toggle('oculta',b.dataset.c!=='todas'&&c!==b.dataset.c); });
      });
    });
  }

  // Contadores y primera vista cuando el panel entra en pantalla
  function arrancar(){
    if(hecho) return; hecho=true;
    elegir(0);
    [].forEach.call(app.querySelectorAll('[data-n]'),function(el){
      var fin=+el.dataset.n, t0=performance.now(), dur=1400;
      (function paso(t){var k=Math.min(1,(t-t0)/dur);k=1-Math.pow(1-k,3);el.textContent=fmt(Math.round(fin*k));if(k<1)requestAnimationFrame(paso);})(t0);
    });
  }
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(e){if(e[0].isIntersecting){arrancar();io.disconnect();}},{threshold:.25});
    io.observe(app);
  } else arrancar();
})();
