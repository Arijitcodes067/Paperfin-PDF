import 'zone.js'
import '@angular/compiler'
import {Component,provideZoneChangeDetection,ChangeDetectorRef,inject} from '@angular/core'
import {bootstrapApplication} from '@angular/platform-browser'
import {FormsModule} from '@angular/forms'
import {tools,groups} from './catalog'
import template from './app.html?raw'
import '@fontsource-variable/dm-sans'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './style.css'

class App{
 cd=inject(ChangeDetectorRef)
 groups=groups;tools=tools;group=0;q='';files=[];fav=[];dark=false;recent=[]
 constructor(){
  try{Object.assign(this,JSON.parse(localStorage.getItem('paperfin')||'{}'))}catch{}
  window.addEventListener('keydown',e=>{
   if((e.ctrlKey||e.metaKey)&&e.key==='k'&&!this.tool){
    e.preventDefault();document.querySelector('#search')?.focus()
   }
  })
 }
 save(){
  const {dark,fav,recent}=this
  try{localStorage.setItem('paperfin',JSON.stringify({dark,fav,recent}))}catch{}
 }
 star(t){this.fav=this.fav.includes(t.id)?this.fav.filter(a=>a!==t.id):[...this.fav,t.id];this.save()}
 get shown(){return tools.filter(t=>(!this.group||this.group===t.group||this.group===5&&this.fav.includes(t.id))&&(t.name+' '+t.desc+' '+t.id).toLowerCase().includes(this.q.trim().toLowerCase()))}
 select(g){this.group=g;this.q=''}
 open(t,files=[]){
  this.reset();this.tool=t;this.value='';this.range='';this.angle=90;this.margin=25;this.quality=1.2;this.pageNo=1
  this.x=.25;this.y=.65
  this.recent=[t.id,...this.recent.filter(id=>id!==t.id)].slice(0,4);this.save()
  document.querySelector('dialog').showModal()
  if(files.length)this.add(files)
 }
 reset(){
  if(this.url)URL.revokeObjectURL(this.url)
  this.url=this.result=this.preview=this.error=this.busy=this.count=this.tool=null;this.files=[];this.ticket={}
 }
 get placement(){return ['edit','sign'].includes(this.tool?.id)}
 add(input){
  const list=Array.from(input)
  if(!list.length)return
  this.error=''
  if(list.some(f=>!this.tool.accept.split(',').some(ext=>f.name.toLowerCase().endsWith(ext)))){this.error='Choose '+this.tool.accept+' files.';return}
  if(!this.tool.multi&&list.length>1){this.error='Choose one file at a time.';return}
  this.files=this.tool.multi?[...this.files,...list]:list
  this.pageNo=1;this.inspect()
 }
 async inspect(){
  const ticket=this.ticket={}
  this.preview=null;this.error=''
  if(this.tool.accept!=='.pdf'||this.tool.multi||!this.files.length)return
  const f=this.files[0]
  let doc
  try{
   const {reader,render}=await import('./engine')
   doc=await reader(f)
   if(ticket!==this.ticket)return
   this.count=doc.numPages
   if(this.placement&&Number.isInteger(this.pageNo)&&this.pageNo>0&&this.pageNo<=this.count){
    const canvas=await render(await doc.getPage(this.pageNo),1)
    if(ticket===this.ticket)this.preview=canvas.toDataURL()
   }
  }catch{if(this.ticket===ticket)this.error='Preview unavailable. Check that the PDF opens without a password.'}
  finally{this.cd.detectChanges();await doc?.destroy()}
 }
 move(i,j){this.files.splice(j,0,...this.files.splice(i,1))}
 size(n){return n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(2)+' MB'}
 async run(){
  this.busy='Working…';this.error=''
  try{
   const {processFiles}=await import('./engine')
   this.result=await processFiles(this,s=>{this.busy=s;this.cd.detectChanges()})
   this.url=URL.createObjectURL(this.result)
  }catch(e){this.error=/WinAnsi/.test(e.message)?'Use Western European text for this tool.':/encrypt|password/i.test(e.message)?'Choose a PDF without password protection.':e.message.slice(0,180)}
  finally{this.busy='';this.cd.detectChanges()}
 }
}
Component({selector:'paper-app',standalone:true,imports:[FormsModule],template})(App)
bootstrapApplication(App,{providers:[provideZoneChangeDetection()]})
