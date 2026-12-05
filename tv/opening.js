(() => {
"use strict";
const intro=document.getElementById("tv-opening");
if(!intro)return;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
let leaving=false,timer=0;
function finish(){
 if(leaving)return;
 leaving=true;
 clearTimeout(timer);
 intro.classList.add("is-leaving");
 setTimeout(()=>{intro.hidden=true},reduced?0:420);
 document.removeEventListener("keydown",skip,true);
}
function skip(event){
 if(event.key==="Escape"||event.key==="GoBack"||event.keyCode===461){
  event.preventDefault();
  event.stopPropagation();
  finish();
 }
}
document.addEventListener("keydown",skip,true);
requestAnimationFrame(()=>{
 if(leaving)return;
 intro.classList.add("is-playing");
 timer=setTimeout(finish,reduced?1250:2220);
});
})();
