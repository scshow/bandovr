const scene=document.querySelector('#scene'),intro=document.querySelector('#introPanel'),hud=document.querySelector('#hud'),toast=document.querySelector('#toast'),badge=document.querySelector('#modeBadge');let started=false;
function showToast(title,copy){toast.innerHTML=`<strong>${title}</strong><br><span>${copy}</span>`;toast.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove('show'),3600)}
function startExperience(){started=true;intro.classList.add('hidden');hud.classList.add('visible');badge.textContent='探索模式';showToast('歡迎入席','拖曳或滑動視角，自由探索整座紅棚宴席')}
document.querySelector('#startButton').addEventListener('click',startExperience);
document.querySelector('#vrButton').addEventListener('click',async()=>{if(!started)startExperience();try{if(scene.is('vr-mode')){scene.exitVR();return}await scene.enterVR();badge.textContent='左右眼 VR'}catch(e){showToast('VR 模式提示','請使用支援 WebXR 的手機瀏覽器，或繼續以一般視角體驗')}});scene.addEventListener('enter-vr',()=>badge.textContent='左右眼 VR');scene.addEventListener('exit-vr',()=>badge.textContent='探索模式');
scene.addEventListener('loaded',()=>hud.classList.remove('visible'));
