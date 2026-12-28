/* Lightweight shared background scene rotator. */
(()=> {
  const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page=(location.pathname.split('/').pop()||'index.html').toLowerCase();
  const photos={
    home:[
      'https://images.unsplash.com/photo-1790574341201-71f7f919647d?auto=format&fit=crop&w=1800&q=72',
      'https://images.unsplash.com/photo-1773408285355-a1d4a141ea1a?auto=format&fit=crop&w=1800&q=72',
      'https://images.unsplash.com/photo-1758874383965-667e4df51310?auto=format&fit=crop&w=1800&q=72'
    ],
    features:[
      'https://images.unsplash.com/photo-1773408285355-a1d4a141ea1a?auto=format&fit=crop&w=1800&q=72',
      'https://images.unsplash.com/photo-1790574341201-71f7f919647d?auto=format&fit=crop&w=1800&q=72',
      'https://images.unsplash.com/photo-1758874383965-667e4df51310?auto=format&fit=crop&w=1800&q=72'
    ],
    faq:[
      'https://images.unsplash.com/photo-1758874383965-667e4df51310?auto=format&fit=crop&w=1800&q=72',
      'https://images.unsplash.com/photo-1790574341201-71f7f919647d?auto=format&fit=crop&w=1800&q=72'
    ],
    stats:[
      'https://images.unsplash.com/photo-1773408285355-a1d4a141ea1a?auto=format&fit=crop&w=1800&q=72',
      'https://images.unsplash.com/photo-1758874383965-667e4df51310?auto=format&fit=crop&w=1800&q=72'
    ]
  };
  const key=page==='features.html'?'features':page==='faq.html'?'faq':page==='stats.html'?'stats':'home';
  const scenes=photos[key];
  if(!scenes||!scenes.length)return;
  const root=document.createElement('div');
  root.className='ambient-background';
  root.setAttribute('aria-hidden','true');
  const layers=[0,1].map(()=>{const el=document.createElement('div');el.className='ambient-background__scene';root.appendChild(el);return el;});
  const wash=document.createElement('div');wash.className='ambient-background__wash';root.appendChild(wash);
  document.body.prepend(root);
  let index=0,active=0,timer=null;
  const show=(next)=>{
    const layer=layers[active===0?1:0];
    layer.style.backgroundImage='url("'+scenes[next]+'")';
    layer.classList.add('is-active');
    layers[active].classList.remove('is-active');
    active=active===0?1:0;index=next;
    const preload=new Image();preload.src=scenes[(next+1)%scenes.length];
  };
  layers[0].style.backgroundImage='url("'+scenes[0]+'")';
  layers[0].classList.add('is-active');
  if(scenes.length>1)new Image().src=scenes[1];
  if(reduce||scenes.length<2)return;
  const start=()=>{if(!timer)timer=window.setInterval(()=>{if(!document.hidden)show((index+1)%scenes.length);},24000);};
  const stop=()=>{if(timer){window.clearInterval(timer);timer=null;}};
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
  start();
})();
