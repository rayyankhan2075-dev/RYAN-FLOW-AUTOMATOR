const $=id=>document.getElementById(id);
let running=false;
function status(s){$("status").textContent=s}
$("start").addEventListener("click",async()=>{
 const prompts=$("prompts").value.split(/\n+/).map(x=>x.trim()).filter(Boolean);
 if(!prompts.length){status("Pehle prompts paste karein.");return}
 const tabs=await chrome.tabs.query({active:true,lastFocusedWindow:true});
 const tab=tabs[0];
 if(!tab?.url?.includes("labs.google/")){status("Google Flow tab open karein, phir extension se Start dabayein.");return}
 try{
  await chrome.tabs.sendMessage(tab.id,{type:"RYAN_FLOW_START",prompts});
  status("Queue Flow ko bhej di gayi. Generation chal rahi hai.");
 }catch(e){status("Flow tab par extension connect nahi hui. Flow page refresh karein aur dobara Start dabayein. ("+e.message+")")}
});
$("stop").addEventListener("click",async()=>{
 const tabs=await chrome.tabs.query({active:true,lastFocusedWindow:true});
 if(tabs[0]?.id) try{await chrome.tabs.sendMessage(tabs[0].id,{type:"RYAN_FLOW_STOP"})}catch{}
 status("Stop request bhej di gayi.");
});