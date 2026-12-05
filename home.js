(() => {
"use strict";
const by=id=>document.getElementById(id);
const storeKey="sakinah:home",digits=new Intl.NumberFormat("ar-JO-u-nu-arab"),panel=by("home-panel"),output=by("home-eta-value"),field=by("home-code");
const valid=(lat,lng)=>Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
let home=null,enabled=false,watch=null,state="";
try{const x=JSON.parse(localStorage.getItem(storeKey));if(x&&valid(x.lat,x.lng)&&typeof x.code==="string"){home=x;enabled=x.enabled===true}}catch{}
function save(){
 try{if(home)localStorage.setItem(storeKey,JSON.stringify({...home,enabled}));else localStorage.removeItem(storeKey);return true}catch{return false}
}
function decodeHome(value){
 const code=value.trim().split(/\s+/)[0].toUpperCase();
 if(!window.OpenLocationCode?.isValid(code))throw Error("Invalid location");
 const full=OpenLocationCode.isShort(code)?OpenLocationCode.recoverNearest(code,31.95,35.93):code;
 const a=OpenLocationCode.decode(full);
 return {code:full,lat:a.latitudeCenter,lng:a.longitudeCenter};
}
function refresh(){
 output.textContent=state||(home?"البيت":"ضبط البيت");
 const key=by("home-eta");key.title=home?"تقدير الوصول للبيت":"اضبط موقع البيت على هذا الجهاز";
 key.setAttribute("aria-label",output.textContent+"، إعداد موقع البيت");
 by("home-locate").hidden=!home||enabled;by("home-stop").hidden=!home||!enabled;by("home-remove").hidden=!home;
}
function feedback(text=""){by("home-feedback").textContent=text}
function distanceKm(lat,lng,target){
 const rad=Math.PI/180,a=lat*rad,b=target.lat*rad,da=(target.lat-lat)*rad,db=(target.lng-lng)*rad;
 const h=Math.min(1,Math.sin(da/2)**2+Math.cos(a)*Math.cos(b)*Math.sin(db/2)**2);
 return 6371*2*Math.asin(Math.sqrt(h));
}
function stop(){
 if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null}
}
function start(){
 if(!enabled||!home||document.hidden||watch!==null)return;
 if(!navigator.geolocation){state="الموقع غير متاح";feedback("هذا المتصفح لا يدعم الموقع.");enabled=false;save();refresh();return}
 state="تحديد موقعك…";refresh();
 watch=navigator.geolocation.watchPosition(({coords})=>{
  if(!home||!enabled)return;
  if(!valid(coords.latitude,coords.longitude)||coords.accuracy>250){state="الموقع غير دقيق";refresh();return}
  const d=distanceKm(coords.latitude,coords.longitude,home),minutes=Math.round(d*1.3*60/24);
  state=d<.18||minutes<1?"البيت · أقل من دقيقة":`البيت · نحو ${digits.format(minutes)} د`;
  feedback();refresh();
 },error=>{
  if(error.code===1){stop();enabled=false;save();state="فعّل الموقع";feedback("اسمح للموقع من إعدادات المتصفح ثم اضغط «فعّل الموقع».")}
  else{state="الموقع غير متاح";feedback("ما قدرنا نحدد موقعك. جرّب بالخارج أو تأكد إن خدمة الموقع شغّالة.")}
  refresh();
 },{enableHighAccuracy:false,maximumAge:20000,timeout:13000});
}
function enable(){enabled=true;state="";save();start();refresh()}
by("home-eta").onclick=()=>{if(!panel.open){if(home&&!field.value)field.value=home.code;panel.showModal()}};
by("home-close").onclick=()=>panel.close();
by("home-locate").onclick=enable;
by("home-stop").onclick=()=>{stop();enabled=false;state="";save();feedback("تم إيقاف استخدام الموقع.");refresh()};
by("home-remove").onclick=()=>{stop();home=null;enabled=false;state="";field.value="";save();feedback("انمسح موقع البيت من هذا الجهاز.");refresh()};
by("home-form").addEventListener("submit",e=>{
 e.preventDefault();let next;
 try{next=decodeHome(field.value)}catch{feedback("تأكد من رمز Plus Code. للرمز القصير نفترض إنه بعمّان.");return}
 stop();home=next;field.value=home.code;feedback("انحفظ موقع البيت. اسمح للموقع لو طلبه المتصفح.");enable();panel.close();
});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else start()});
const query=new URLSearchParams(location.hash.slice(1)),setup=query.get("setup-home");
if(setup){
 // Keep the preset out of normal navigation history; it was never sent to the server.
 history.replaceState(history.state,"",location.pathname+location.search);
 field.value=setup;
 try{decodeHome(setup);feedback("اضغط «احفظ وفعّل الموقع» عشان تحفظ الإعداد على هالجهاز.");panel.showModal()}catch{}
}
refresh();start();
})();
