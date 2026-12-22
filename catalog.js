export const groups=['All tools','Organize','Optimize','Convert','Edit','Favorites']
export const tools=[
 ['merge','Merge PDF','Combine multiple PDFs into one file.',1,'#ef5136','M6 20v-3q0-2 3-5l3-3 3 3q3 3 3 5v3M12 10V3m-4 4 4-4 4 4'],
 ['split','Split PDF','Separate a PDF into individual pages.',1,'#8751dc','M12 21v-5L5 9V4m14 0v5l-7 7M2 7l3-3 3 3m8 0 3-3 3 3'],
 ['compress','Compress PDF','Reduce file size for easy sharing.',2,'#15996b','M3 3l6 6M9 4v5H4m17-6-6 6V4m0 5h5M3 21l6-6H4m5 0v5m12 1-6-6h5m-5 0v5'],
 ['word','PDF to Word','Turn PDF text into an editable DOCX.',3,'#2868d9','W'],
 ['edit','Edit PDF','Add text anywhere on a page.',4,'#e18014','M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4M4 16l4 4'],
 ['jpg','PDF to JPG','Save each page as a JPG image.',3,'#d84183','M3 18l6-7 4 5 3-3 5 5M16 6a2 2 0 1 0 .01 0'],
 ['images','Images to PDF','Combine JPG or PNG files into a PDF.',3,'#148eaa','M4 6h10M4 11h8M4 16h5m8-5v10m-5-5h10','.jpg,.jpeg,.png',true],
 ['sign','Sign PDF','Place a typed signature on a page.',4,'#7351cb','M2 18Q13-3 11 7T7 20Q19 6 16 15T22 15'],
 ['order','Organize PDF','Reorder, duplicate or select pages.',1,'#3470d9','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
 ['rotate','Rotate PDF','Turn selected pages in either direction.',1,'#e16925','M20 9a8 8 0 1 0 0 6M20 3v6h-6'],
 ['remove','Remove pages','Delete unwanted pages by number.',1,'#d24a51','M3 6h18M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7'],
 ['extract','Extract pages','Save a page range as a new PDF.',1,'#169f76','M3 4h9v6M3 4v16h9v-5m-4-3h14m-4-4 4 4-4 4'],
 ['docx','Word to PDF','Create a PDF from DOCX text.',3,'#2868d9','W','.docx'],
 ['slides','PDF to PowerPoint','Put each page on its own image slide.',3,'#dc562b','P'],
 ['text','PDF to text','Extract selectable text as a TXT file.',3,'#865acc','T'],
 ['txt','Text to PDF','Turn a plain text file into pages.',3,'#17917d','TXT','.txt'],
 ['number','Page numbers','Add a numbered footer to every page.',4,'#356bd6','#'],
 ['water','Watermark','Stamp custom text across your PDF.',4,'#1299b9','M12 2Q-2 20 12 22Q26 20 12 2Z'],
 ['crop','Crop PDF','Trim the visible margins of each page.',4,'#9252ce','M6 2v16h16M2 6h16v16'],
 ['gray','Grayscale PDF','Make a black and white print copy.',2,'#506173','M12 3v18a9 9 0 1 1 0-18Z'],
 ['png','PDF to PNG','Export pages as lossless images.',3,'#d34c87','PNG'],
 ['flat','Flatten forms','Make filled form fields read-only.',2,'#d47814','M3 12l9 6 9-6M3 16l9 6 9-6M3 8l9 6 9-6-9-6Z'],
 ['reverse','Reverse pages','Flip the reading order of a file.',1,'#1789a4','M7 3v18m-4-4 4 4 4-4m6 4V3m-4 4 4-4 4 4'],
 ['info','PDF report','Download page sizes and metadata.',2,'#5c64cd','i']
].map(([id,name,desc,group,color,icon,accept='.pdf',multi=id==='merge'])=>({id,name,desc,group,color,icon,accept,multi}))
export function pages(s,n){
 if(!s.trim())return Array.from({length:n},(_,i)=>i)
 const out=[]
 for(const part of s.split(',')){
  const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
  const a=Number(m?.[1]), b=Number(m?.[2]??a)
  if(!a||a>n||!b||b>n)throw Error('Enter page numbers from 1 to '+n+', such as 1, 3-5.')
  for(let i=a;;i+=a<b?1:-1){out.push(i-1);if(i===b)break}
 }
 return out
}
