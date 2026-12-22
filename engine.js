import {PDFDocument,StandardFonts,rgb,degrees} from 'pdf-lib'
import {zipSync} from 'fflate'
import {pages} from './catalog.js'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

export async function reader(f){
 const js=await import('pdfjs-dist')
 js.GlobalWorkerOptions.workerSrc=worker
 return js.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}).promise
}
export async function render(page,scale,gray=false){
 const canvas=document.createElement('canvas')
 const base=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(scale,4000/Math.max(base.width,base.height))})
 canvas.width=Math.ceil(viewport.width)
 canvas.height=Math.ceil(viewport.height)
 const ctx=canvas.getContext('2d')
 await page.render({canvasContext:ctx,viewport}).promise
 if(gray){ctx.filter='grayscale(1)';ctx.drawImage(canvas,0,0)}
 return canvas
}
async function subset(src,indices){
 if(!indices.length)throw Error('Keep at least one page.')
 const d=await PDFDocument.create()
 for(const page of await d.copyPages(src,indices))d.addPage(page)
 return d.save()
}
export async function processFiles(o,progress=()=>{}){
 const {files,tool:{id},range,value,quality,x,y,pageNo,angle}=o
 const f=files[0], name=f.name.replace(/\.[^.]+$/,'')+'-'+id
 const file=(data,ext='pdf')=>new File([data],name+'.'+ext,{type:ext==='pdf'?'application/pdf':'application/octet-stream'})
 const out=await PDFDocument.create(),archive={}
 if(id==='merge'){
  if(files.length<2)throw Error('Add at least two PDFs to merge.')
  for(const item of files){
   const d=await PDFDocument.load(await item.arrayBuffer())
   for(const p of await out.copyPages(d,d.getPageIndices()))out.addPage(p)
  }
  return file(await out.save())
 }
 if(id==='images'){
  for(const item of files){
   const bytes=await item.arrayBuffer()
   const img=/\.png$/i.test(item.name)?await out.embedPng(bytes):await out.embedJpg(bytes)
   const size=img.scaleToFit(595,842)
   out.addPage([size.width,size.height]).drawImage(img,size)
  }
  return file(await out.save())
 }
 if(['txt','docx'].includes(id)){
  const text=id==='txt'?await f.text():(await (await import('mammoth/mammoth.browser.js')).default.extractRawText({arrayBuffer:await f.arrayBuffer()})).value
  if(!text.trim())throw Error('No text found.')
  const font=await out.embedFont(StandardFonts.Helvetica)
  let p=out.addPage(),top=790
  for(const row of text.replace(/\t/g,'    ').split(/\r?\n/)){
   let line=''
   const write=()=>{if(top<45){p=out.addPage();top=790}p.drawText(line,{x:45,y:top,font,size:12});top-=17;line=''}
   for(const token of row.match(/\S{1,35}|\s+/g)??[]){
    if(font.widthOfTextAtSize(line+token,12)>500)write()
    line+=token
   }
   write()
  }
  return file(await out.save())
 }
 if(['word','text','jpg','png','compress','gray','slides'].includes(id)){
  const src=await reader(f)
  try{
   const blocks=[]
   const deck=id==='slides'?new (await import('pptxgenjs')).default():null
   if(deck)deck.layout='LAYOUT_WIDE'
   for(let i=1;i<=src.numPages;i++){
    progress('Page '+i+' of '+src.numPages)
    const p=await src.getPage(i)
    if(['text','word'].includes(id)){
     blocks.push((await p.getTextContent()).items.map(t=>(t.str||'')+(t.hasEOL?'\n':' ')).join(''))
     continue
    }
    const v=p.getViewport({scale:1})
    const c=await render(p,id==='compress'?+quality:2,id==='gray')
    const blob=await new Promise(resolve=>c.toBlob(resolve,id==='png'?'image/png':'image/jpeg',id==='compress'?0.42+quality*0.2:0.92))
    const bytes=new Uint8Array(await blob.arrayBuffer())
    if(deck){
     const k=Math.min(13.333/v.width,7.5/v.height),w=v.width*k,h=v.height*k
     deck.addSlide().addImage({data:c.toDataURL('image/jpeg'),x:(13.333-w)/2,y:(7.5-h)/2,w,h})
    }else if(id==='jpg'||id==='png'){
     if(src.numPages===1)return file(bytes,id)
     archive['page-'+String(i).padStart(4,'0')+'.'+id]=bytes
    }else out.addPage([v.width,v.height]).drawImage(await out.embedJpg(bytes),{width:v.width,height:v.height})
    c.width=0;p.cleanup()
   }
   if(deck)return file(await deck.write({outputType:'blob'}),'pptx')
   if(blocks.length){
    const text=blocks.join('\n\n')
    if(!text.trim())throw Error('No selectable text found. This file may require OCR.')
    if(id==='text')return file(text,'txt')
    const {Document,Packer,Paragraph}=await import('docx')
    return file(await Packer.toBlob(new Document({sections:blocks.map(s=>({children:s.split('\n').map(line=>new Paragraph(line))}))})),'docx')
   }
   if(Object.keys(archive).length)return file(zipSync(archive,{level:0}),'zip')
   return file(await out.save())
  }finally{await src.destroy()}
 }
 const d=await PDFDocument.load(await f.arrayBuffer(),{updateMetadata:false})
 const all=d.getPages(),sel=pages(range,all.length)
 if(id==='info')return file(JSON.stringify({title:d.getTitle(),author:d.getAuthor(),creator:d.getCreator(),subject:d.getSubject(),pages:all.map(p=>({...p.getSize(),rotation:p.getRotation().angle}))},null,2),'json')
 if(id==='split'){
  for(const i of sel){progress('Splitting page '+(i+1));archive['page-'+(i+1)+'.pdf']=await subset(d,[i])}
  return file(zipSync(archive,{level:0}),'zip')
 }
 if(['order','reverse','extract','remove'].includes(id)){
  if(id==='remove'&&!range.trim())throw Error('Choose pages to remove.')
  return file(await subset(d,id==='remove'?d.getPageIndices().filter(i=>!sel.includes(i)):id==='reverse'?sel.reverse():sel))
 }
 if(id==='flat')d.getForm().flatten()
 if(['edit','sign','water'].includes(id)&&!value.trim())throw Error('Enter the text to place on your PDF.')
 if(['edit','sign'].includes(id)&&(!Number.isInteger(pageNo)||!all[pageNo-1]))throw Error('Select a valid page.')
 const font=await d.embedFont(id==='sign'?StandardFonts.TimesRomanItalic:StandardFonts.Helvetica)
 for(const [i,p] of all.entries()){
  const {width:w,height:h,x:left,y:bottom}=p.getCropBox()
  if(id==='rotate'&&sel.includes(i))p.setRotation(degrees((p.getRotation().angle+Number(angle))%360))
  if(id==='crop'){
   const margin=Number(o.margin)
   if(!(margin>0&&2*margin<Math.min(w,h)))throw Error('Choose a smaller positive margin.')
   p.setCropBox(left+margin,bottom+margin,w-2*margin,h-2*margin)
  }
  if(id==='number'||id==='water'||(['edit','sign'].includes(id)&&i===pageNo-1)){
   const label=id==='number'?(i+1)+' / '+all.length:value
   const rot=(p.getRotation().angle%360+360)%360
   const W=rot%180?h:w,H=rot%180?w:h
   const size=Math.min(id==='number'?11:id==='water'?54:id==='sign'?30:18,W*.9/font.widthOfTextAtSize(label,1))
   const width=font.widthOfTextAtSize(label,size)
   const a=id==='number'||id==='water'?(W-width)/2:Math.min(W-width,W*x)
   const b=id==='number'?18:id==='water'?H/2:Math.max(size*.25,Math.min(H-size,H*(1-y)))
   const [u,v]=({0:[a,b],90:[w-b,a],180:[w-a,h-b],270:[b,h-a]})[rot]
   p.drawText(label,{font,size,x:left+u,y:bottom+v,rotate:degrees(rot),color:rgb(.08,.13,.24),opacity:id==='water'?.27:1})
  }
 }
 return file(await d.save())
}
