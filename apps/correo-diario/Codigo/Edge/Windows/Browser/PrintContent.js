// Keep the comparison tied to the visible text of the chosen Outlook message.
function readerOnlyControl(el) {
    if(!el.matches('button,[role="button"]')) return false;
    const command=clean(accessibleName(el) || el.title || el.innerText);
    return /^(?:mostrar tamaño original|ver en tamaño original|show original size|view (?:at )?original size|mostrar (?:el )?(?:texto citado|historial de mensajes)|show (?:quoted text|message history))$/i.test(command);
}
function printTextRuns(root,reader=false,boundary=null,after=true) {
    const runs=[],proof=[];
    let buffer='',controls=0;
    function flush() {
        const value=clean(buffer);
        if(value) runs.push(value);
        buffer='';
    }
    function visit(n) {
        if(n.nodeType===3) {
            if(boundary && ((!!(boundary.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING) && !boundary.contains(n))!==after)) return;
            buffer+=n.data;proof.push(n.data);return;
        }
        if(n.nodeType!==1 || n.matches('script,style,template,noscript')) return;
        const css=n.ownerDocument.defaultView.getComputedStyle(n);
        if(n.hidden || css.display==='none' || css.visibility==='hidden') return;
        if(reader && readerOnlyControl(n)) {
            flush();proof.push(n.innerText);controls++;return;
        }
        const separate=n.matches('a,br,td,th') || !['inline','contents'].includes(css.display);
        if(separate) flush();
        for(const child of n.childNodes) visit(child);
        if(separate) flush();
    }
    visit(root);flush();
    // A DOM layout we cannot account for still gets checked with its full innerText.
    const fold=s=>s.normalize('NFKC').replace(/[\s\u200b\u200e\u200f\u00ad]/gu,'').toLowerCase();
    return boundary || fold(proof.join(''))===fold(root.innerText) ? {runs,controls} :
        {runs:root.innerText.split(/\r?\n/).map(clean).filter(Boolean),controls:0};
}

// Only a complete native recipient header can delimit a print body. Never treat
// From or Date inside a quoted message as the outer message's metadata.
function printHeaderBoundary(sheet,names,title) {
    const required=['sender','date','to'];
    const field=s=>/^(?:desde|de|from)$/i.test(s)?'sender':/^(?:fecha|date|sent)$/i.test(s)?'date':
        /^(?:para|to|cc|cco|bcc)$/i.test(s)?'to':'';
    const compact=t=>subjectKey(t).replace(/\s+/g,'');
    const outer=e=>{
        const pre=sheet.ownerDocument.createRange();pre.selectNodeContents(sheet);pre.setEndBefore(e);
        const front=pre.toString().trim();
        return [front,front.replace(/^Outlook/i,'').trim()].some(t=>compact(t)===compact(title));
    };
    let end=null;
    for(const table of sheet.querySelectorAll('table')) {
        const rows=[...table.rows];
        const kinds=rows.map(r=>r.cells.length===2?field(clean(r.cells[0].innerText).replace(/:$/,'')):'');
        if(required.every((k,i)=>kinds[i]===k) && kinds.slice(3).every(k=>k==='to') &&
            /@/.test(rows[0].cells[1].innerText) && outer(table)) {end=table;break;}
    }
    if(!end) {
        // Some Outlook sheets use a bold label and a sibling value on each line.
        const kind=r=>r?.firstElementChild && field(clean(r.firstElementChild.innerText).replace(/:$/,''));
        for(const row of sheet.querySelectorAll('div,p,tr')) {
            if(kind(row)!=='sender' || !/@/.test(row.innerText) || !outer(row)) continue;
            const date=row.nextElementSibling,to=date?.nextElementSibling;
            if(kind(date)!=='date' || kind(to)!=='to') continue;
            end=to;
            while(kind(end.nextElementSibling)==='to') end=end.nextElementSibling;
            break;
        }
    }
    if(!end || !names.length) return end;
    let wrapper=end;
    while(!wrapper.nextElementSibling && wrapper.parentElement!==sheet) {
        if(!wrapper.parentElement || wrapper.nextSibling?.textContent.trim()) return null;
        wrapper=wrapper.parentElement;
    }
    const count=wrapper.nextElementSibling,files=count?.nextElementSibling;
    if(!count || !files || !new RegExp('^'+names.length+'\\s+(?:archivos? adjuntos?|datos? adjuntos?|attachments?)\\b','i').test(clean(count.innerText))) return null;
    const listed=clean(files.innerText).replace(/;\s*$/,'').split(/;\s*/).map(clean).sort();
    return listed.length===names.length && [...names].sort().every((n,i)=>clean(n)===listed[i])?files:null;
}
function imageShown(img) {
    const style=img.ownerDocument.defaultView.getComputedStyle(img);
    return !img.hidden && style.display!=='none' && style.visibility!=='hidden' &&
        Number(style.opacity)!==0 && ![img.getAttribute('width'),img.getAttribute('height')].some(v=>v!=null && /^0(?:px)?$/.test(v)) &&
        (!img.complete || !img.naturalWidth || style.width!=='0px' && style.height!=='0px');
}
// Only compare pixels that the browser already lets this document read.
function printedImageKey(img) {
    const src=img.currentSrc || img.src;
    if(!img.complete || !img.naturalWidth || !img.naturalHeight) return src;
    if(img.naturalWidth*img.naturalHeight>2000000) return src;
    try {
        const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
        c.getContext('2d').drawImage(img,0,0);
        return c.toDataURL('image/png');
    } catch {return src;}
}

// Chromium paints decimal list markers into the PDF even though DOM innerText
// excludes them. Preserve start, reversed, nested lists and an explicit li value.
function materializePrintNumbers(sheet) {
    let count=0;
    for(const list of sheet.querySelectorAll('ol')) {
        const items=[...list.children].filter(e=>e.localName==='li');
        const step=list.reversed?-1:1;
        let value=list.hasAttribute('start')?list.start:(list.reversed?items.length:1);
        for(const item of items) {
            if(item.hasAttribute('value')) value=item.value;
            const css=getComputedStyle(item);
            if(css.display==='list-item' && ['decimal','decimal-leading-zero'].includes(css.listStyleType) &&
                ['normal','none'].includes(getComputedStyle(item,'::marker').content)) {
                const label=css.listStyleType==='decimal-leading-zero' && value>=0 && value<10?'0'+value:String(value);
                const marker=document.createElement('span');marker.textContent=label+'. ';
                item.style.listStyleType='none';item.prepend(marker);count++;
            }
            value+=step;
        }
    }
    return count;
}
