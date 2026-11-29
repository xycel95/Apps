// Bind Outlook's own Print command to one message header, independently of quoted bodies.
function printControls() {
    const panes=all(document,mailRegion).filter(e=>display(e) && !withinContent(e));
    const parts=bodies.filter(b=>b.closest(mailRegion));
    if(!parts.length) return null;
    const shared=panes.filter(p=>parts.every(b=>p.contains(b)));
    const scope=shared.find(p=>shared.every(q=>q.contains(p)));
    if(!scope || scope.closest('[aria-busy="true"]') || all(scope,'[aria-busy="true"],[role="progressbar"]').some(display)) return null;
    const headerBars=all(scope,'[role="toolbar"]').filter(t=>display(t) && !withinContent(t) &&
        !t.closest('[role="menu"],[role="listbox"],[aria-label*="adjunto" i],[aria-label*="attachment" i]'));
    const items=[];
    for(const bar of headerBars) {
        const more=buttons(bar).filter(b=>/^(?:…|\.{3}|más(?: (?:acciones|opciones)(?: del mensaje)?)?|more(?: (?:message )?(?:actions|options))?)(?:$|\s*\()/i.test(label(b)) ||
            b.querySelector('[data-icon-name^="More" i]'));
        if(more.length!==1) continue;
        // The message's toolbar sits beside a sender heading with its own disclosure.
        let header=null;
        for(let p=bar.parentElement;p && p!==scope && !bodies.some(b=>p.contains(b));p=p.parentElement) {
            if(all(p,'h2,h3,h4,[role="heading"]').some(h=>display(h) && !withinContent(h) &&
                    (h.closest('button,[role="button"]') || h.querySelector('button,[role="button"],[aria-haspopup],[aria-expanded]')))) {header=p;break;}
        }
        if(header) items.push({button:more[0],header,bar});
    }
    if(!items.length) return null;
    for(const item of items) {
        let area=item.header;
        while(area.parentElement && scope.contains(area.parentElement) && !items.some(o=>o!==item && area.parentElement.contains(o.button)))
            area=area.parentElement;
        item.area=area;
        item.parts=bodies.filter(b=>area.contains(b));
        if(!item.parts.length) return null;
    }
    if(parts.some(b=>items.filter(item=>item.parts.includes(b)).length!==1)) return null;
    return {scope,items,shared};
}

// Outlook places the conversation subject above its inner ConversationContainer.
// Only search reading landmarks which enclose these same message cards.
function printSubject(live,wanted) {
    const expected=new Set(wanted.map(subjectKey));
    const ordered=[...live.shared].sort((a,b)=>a===b?0:a.contains(b)?1:-1);
    for(const scope of ordered) {
        if(scope.querySelector('[data-correo-lista],nav,[role="tree"],[contenteditable="true"]')) break;
        const before=e=>display(e) && !withinContent(e) && !e.closest('button,[role="button"],[role="toolbar"],[role="listbox"]') &&
            !live.items.some(item=>item.header.contains(e)) && !e.contains(live.items[0].button) &&
            !!(e.compareDocumentPosition(live.items[0].button)&Node.DOCUMENT_POSITION_FOLLOWING);
        const heads=all(scope,subjectSelector+',h3,[role="heading"]').filter(before);
        const titles=[...new Set(heads.map(titleOf).filter(t=>expected.has(subjectKey(t))))];
        if(titles.length) return titles.length===1?{title:titles[0],scope}:null;
        // Older panes expose only a text span in their own subject strip.
        if(!heads.length) {
            const leaves=all(scope,'span,div').filter(e=>!e.childElementCount && before(e));
            const plain=[...new Set(leaves.map(titleOf).filter(t=>expected.has(subjectKey(t))))];
            if(plain.length) return plain.length===1?{title:plain[0],scope}:null;
        }
    }
    return null;
}
// Outlook can replace a virtualized row after scrolling while its reading pane stays mounted.
function printRowId(row) {
    const fields=['data-item-id','data-itemid','data-message-id','data-convid','data-conversation-id','data-conversationid','data-selection-key'];
    const parent=row.parentElement;
    const wrapper=parent?.querySelectorAll('[role="option"],[role="row"],[role="listitem"],[role="treeitem"]').length===1?parent:null;
    for(const field of fields) {
        const value=row.getAttribute(field) || wrapper?.getAttribute(field);
        if(value) return [field,value];
    }
    return null;
}
function verifyPrintRow(job) {
    if(!job.list?.isConnected) return false;
    if(location.href!==job.href) {
        // Outlook may finish committing its /id/ route after the pane is already visible.
        const old=new URL(job.href),now=new URL(location.href);
        const folder=p=>p.replace(/\/id\/[^/]+\/?$/i,'').replace(/\/$/,'');
        if(!job.provider || old.origin!==now.origin || old.search!==now.search || old.hash!==now.hash ||
            folder(old.pathname)!==folder(now.pathname) || /\/id\//i.test(old.pathname) && /\/id\//i.test(now.pathname)) return false;
    }
    if(job.row.isConnected && job.list.contains(job.row)) {
        const id=printRowId(job.row);
        return !job.provider || !!id && id[0]===job.provider[0] && id[1]===job.provider[1];
    }
    if(!job.provider) return false;
    const rows=all(job.list,'[role="option"],[role="row"],[role="listitem"],[role="treeitem"]').filter(display);
    const matching=rows.filter(r=>{
        const id=printRowId(r);
        return id && id[0]===job.provider[0] && id[1]===job.provider[1];
    });
    const marked=r=>r.matches('[aria-selected="true"],[aria-checked="true"],[data-is-selected="true"],[aria-current="true"],[aria-current="page"]') ||
        !!r.querySelector('[role="checkbox"][aria-checked="true"],input[type="checkbox"]:checked') ||
        !!r.id && job.list.getAttribute('aria-activedescendant')===r.id;
    if(matching.length!==1 || !marked(matching[0]) || rows.some(r=>r!==matching[0] && !r.contains(matching[0]) && marked(r))) return false;
    const texts=all(matching[0],'span,div,[title]').filter(e=>display(e) && !e.childElementCount).map(titleOf);
    if(!texts.some(t=>subjectKey(t)===subjectKey(job.title))) return false;
    job.row=matching[0];
    return true;
}
function printCounts(live,title,topicScope) {
    const counts=memberCounts(live.items,live.scope).total;
    // Counts exposed by the rendered Outlook items also apply when the selected
    // card's outer wrapper is wider than the native list that announced the count.
    const layout=readingLayout();
    if(layout.scope && (layout.scope.contains(live.scope) || live.scope.contains(layout.scope)))
        for(const n of layout.announced) counts.add(n);
    // The area of a sole rendered card may include the subject strip. Outlook can
    // still announce that two or more other messages are missing in that strip.
    for(const heading of all(topicScope,subjectSelector+', [role="heading"],[aria-description]')) {
        if(!display(heading) || withinContent(heading) || heading.contains(live.items[0].button) ||
            !(heading.compareDocumentPosition(live.items[0].button)&Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        const hasTitle=[heading,...all(heading,'span,div')].some(e=>subjectKey(titleOf(e))===subjectKey(title));
        if(!hasTitle) continue;
        const description=[heading.getAttribute('aria-description'),accessibleName(heading),heading.getAttribute('title')].join(' ');
        for(const match of description.matchAll(/\b(\d+)\s+(?:mensajes?|messages?|correos?)\b/ig)) counts.add(Number(match[1]));
    }
    return counts;
}
// One immutable witness per Outlook message. The UI can rebuild all the cards
// while opening a menu. An index or the conversation subject alone cannot identify them.
function printWitness(item) {
    const heads=all(item.header,'[role="heading"],h2,h3,h4').filter(h=>display(h) && !withinContent(h) &&
        !item.bar.contains(h) && !!h.querySelector('button,[role="button"],[aria-haspopup],[aria-expanded]'));
    const dates=new Set(all(item.area,'time,[datetime],[role="heading"],h3').filter(e=>display(e) && !withinContent(e) &&
        !e.contains(item.parts[0]) && !!(e.compareDocumentPosition(item.parts[0])&Node.DOCUMENT_POSITION_FOLLOWING))
        .map(e=>clean(e.getAttribute('datetime') || e.innerText)).filter(t=>t.length<100 && /\d{4}/.test(t) && /\d{1,2}:\d{2}/.test(t)));
    const sender=heads.length===1?clean(heads[0].innerText):'';
    const date=dates.size===1?[...dates][0]:'';
    const id=messageItemId(item.area) || messageItemId(item.header.closest('[data-item-id],[data-itemid],[data-message-id]')) || '';
    const texts=item.parts.map(b=>clean(b.innerText).normalize('NFKC'));
    return {key:JSON.stringify([id,sender,date,texts]),strong:!!(id || sender && date) && texts.some(Boolean),sender,date};
}
function boundPrintCard() {
    const job=document.correoDiarioPrintPlan;
    if(!job || !paneMember || !paneMember.startsWith('imprimir:') || !verifyPrintRow(job)) return null;
    const index=job.keys.indexOf(paneMember), live=printControls();
    if(index<0 || !live || live.items.length!==job.items.length) return null;
    const topic=printSubject(live,[job.title]);
    if(!topic) return null;
    const counts=printCounts(live,job.title,topic.scope);
    if(counts.size && (counts.size!==1 || !counts.has(live.items.length))) return null;
    const ws=live.items.map(printWitness);
    const matched=job.items.map((old,i)=>{
        const original=job.witnesses[i];
        const matches=live.items.filter((item,k)=>ws[k].key===original.key && (
            original.strong && ws[k].strong && !!job.provider ||
            live.scope===job.scope && item.button===old.button && item.area===old.area &&
                item.parts.length===old.parts.length && item.parts.every((p,j)=>p===old.parts[j])));
        return matches.length===1?matches[0]:null;
    });
    return matched.every(Boolean) && new Set(matched).size===matched.length?matched[index]:null;
}
function printView() {
    const item=boundPrintCard();
    return item?{area:item.area,body:item.parts[0],parts:item.parts}:null;
}
function bindPrintRow(row,token,prior,before,stale) {
    const live=printControls();
    if(!live || !row || !activeRow?.titles?.length) return null;
    const wanted=activeRow.changed ? activeRow.snapshotSubjects || [] : activeRow.titles;
    const topic=printSubject(live,wanted);
    if(!topic) return null;
    const counts=printCounts(live,topic.title,topic.scope);
    if(counts.size>1 || counts.size===1 && !counts.has(live.items.length)) return 'cantidad-incompleta';
    if(!counts.size && (live.items.length!==1 || !activeRow.child && (activeRow.group || activeRow.conversation && !activeRow.itemId))) return null;
    const id=activeRow.itemId, parts=live.items.flatMap(i=>i.parts);
    const rendered=live.items.length===1?messageItemId(parts[0].parentElement?.closest('[data-message-id],[data-item-id],[data-itemid]')):null;
    if(id && rendered && id!==rendered) return null;
    if((stale || parts.some(b=>b.getAttribute(prior)===token)) && before && !(id && rendered===id)) return null;
    const prev=document.correoDiarioPrintPlan;
    if(prev && prev.ticket===arg.ticket && prev.row===row && prev.href===location.href && prev.items.length===live.items.length &&
        prev.items.every((i,n)=>i.button===live.items[n].button)) return prev.keys;
    const keys=live.items.map((_,i)=>'imprimir:'+arg.ticket+':'+i);
    document.correoDiarioPrintPlan={...live,ticket:arg.ticket,row,list:row.closest('[data-correo-lista]'),provider:printRowId(row),href:location.href,keys,title:topic.title,witnesses:live.items.map(printWitness)};
    return keys;
}
function outlookPrint() {
    const job=document.correoDiarioPrintPlan, capture=document.correoDiarioPrintJob;
    if(operation==='sheet-clear') {
        if(capture?.token===arg.token) {capture.stop();delete document.correoDiarioPrintJob;}
        return true;
    }
    const item=boundPrintCard();
    if(!item) return fail('impresion-identidad');
    if(operation==='sheet-native-toolbar') return /^(?:acciones en mensajes|message actions)$/i.test(accessibleName(item.bar)) &&
        /^(?:more message actions|más acciones del mensaje)$/i.test(label(item.button));
    if(operation==='sheet-files') {
        const cards=attachmentCards(printView());
        if(!cards || !cards.length && job.items.length===1 && activeRow.hasFile) return fail('lista-adjuntos');
        return cards.map((c,index)=>{
            if(arg.bindFiles) c.setAttribute(fileTag,fileToken+':'+index);
            const [id,name,size]=fileFields(c);
            return {id,name,size,binding:fileBinding(c),key:fileIdentity(c),mail:mailCard(c)};
        });
    }
    if(operation==='sheet-menu') {
        const protectedMessage=buttons(item.area).some(e=>/^(?:no reenviar|do not forward)$/i.test(label(e))) ||
            all(item.area,'[role="alert"],[role="status"]').some(e=>!withinContent(e) && display(e) &&
                /(?:no (?:se )?pued[eas]* (?:imprimir|descargar)|printing is (?:disabled|not allowed)|cannot print|rights.protected)/i.test(e.innerText));
        if(protectedMessage) return fail('protegido');
        if(capture || !/^[a-f0-9]{32}$/.test(arg.token)) return fail('impresion-identidad');
        const menus=()=>all(document,'[role="menu"],.ms-ContextualMenu-list,.fui-MenuList').filter(m=>display(m) && !withinContent(m));
        const previous=new Set(menus());
        const currentMenu=()=>menus().filter(m=>!previous.has(m) || (item.button.getAttribute('aria-controls')||'').split(/\s+/).includes(m.id) && !!m.id);
        document.correoDiarioPrintJob={token:arg.token,currentMenu,stop:()=>{}};
        return item.button;
    }
    if(!capture || capture.token!==arg.token) return fail('impresion-identidad');
    if(operation==='sheet-action') {
        const menus=capture.currentMenu();
        if(!menus.length) return null;
        const items=[...new Set(menus.flatMap(m=>all(m,'[role^="menuitem"],button,[role="button"]').filter(e=>
            display(e) && !withinContent(e) && /^(imprimir|print)$/i.test(commandLabel(e)))))];
        if(items.length===0) return {offered:false};
        if(items.length!==1 || items[0].closest('[disabled],[aria-disabled="true"]')) return fail('impresion-bloqueada');
        return {offered:true,element:items[0]};
    }
    if(operation==='sheet-arm') {
        const witnesses=job.items.map(printWitness),current=printWitness(item);
        capture.sender=current.sender;capture.date=current.date;
        capture.unique=!!job.provider && !!current.sender && !!current.date &&
            witnesses.filter(w=>w.sender===current.sender && w.date===current.date).length===1;
        capture.title=job.title;capture.names=arg.names || [];
        armPrintDocument(capture);return true;
    }
    if(operation==='sheet-complete-body') return capture.completeBody?.(item) || false;
    if(operation==='sheet-numbers') return capture.numbers?.() || 0;
    if(operation==='sheet-flow') return capture.flow?.() || false;
    if(operation==='sheet-result') {
        const state=capture.result?.(item);
        if(!state || state.error) return state || null;
        const evidence=item.parts.map(p=>printTextRuns(p,true));
        return {...state,body:evidence.flatMap(p=>p.runs),controls:evidence.reduce((n,p)=>n+p.controls,0),
            cardDate:capture.date,cardSender:capture.sender,uniqueCard:capture.unique};
    }
    if(operation==='sheet-check') return job.title;
    return fail('impresion');
}

// Only during an enabled per-message Print action in the private session. Keep the
// browser-generated print document in memory and render it with WebDriver's PDF output.
function armPrintDocument(job) {
    const undo=[], owned=new Set(), restores=new WeakMap();
    let output=null, error=null, host=null, style=null, stopped=false, preview=null;
    const proto=HTMLIFrameElement.prototype;
    const windowProp=Object.getOwnPropertyDescriptor(proto,'contentWindow');
    const documentProp=Object.getOwnPropertyDescriptor(proto,'contentDocument');
    const known=new Set(all(document,'iframe'));
    const safeFrame=f=>!withinContent(f) &&
        (!known.has(f) || /print|impri/i.test([f.name,f.id,f.title,f.getAttribute('aria-label')].join(' '))) &&
        (!f.hasAttribute('sandbox') || f.sandbox.contains('allow-modals') || owned.has(f));
    function captureSheet(doc) {
        if(stopped || output || error) return;
        try {
            let root=doc.body;
            if(doc===document) {
                // Some versions prepare a print-only section inside the main page.
                const candidates=all(doc,'[id*="print" i],[data-app-section*="print" i]').filter(e=>
                    !withinContent(e) && !e.matches('button,[role="button"],iframe') && !e.querySelector(mailRegion) &&
                    /(?:Desde|From|De)\s*:?\s+.{1,220}@/i.test(clean(e.textContent)));
                const inner=candidates.filter(e=>!candidates.some(c=>c!==e && e.contains(c)));
                if(inner.length!==1) {error='impresion-hoja';return;}
                root=inner[0];
            }
            if(!root || root.querySelector('input[type="password"],'+mailRegion+',nav,[role="tree"],[role="listbox"]')) {error='impresion-hoja';return;}
            const docOrigin=doc.location.href;
            if(!/^(?:about:blank|about:srcdoc)(?:[#?]|$)/.test(docOrigin) && doc.location.origin!==location.origin) {error='impresion-origen';return;}
            const markers=root.textContent.slice(0,16000);
            if(!/(?:Desde|From|De)/i.test(markers) || !/(?:Fecha|Date|Sent)/i.test(markers)) {error='impresion-cabecera';return;}
            const allowed=new Set('main article section header footer div span p blockquote pre b strong u i em small sub sup br hr h1 h2 h3 h4 h5 h6 ul ol li table thead tbody tfoot tr th td colgroup col img a dl dt dd figure figcaption center font s strike code'.split(' '));
            const skipped=new Set('script style link meta title base noscript template'.split(' '));
            const styles='display visibility font-family font-size font-weight font-style color background-color text-align text-decoration-line text-indent line-height white-space vertical-align direction unicode-bidi flex-direction flex-wrap justify-content align-items align-self gap grid-template-columns grid-template-rows object-fit border-collapse border-spacing border-top border-right border-bottom border-left padding-top padding-right padding-bottom padding-left margin-top margin-right margin-bottom margin-left list-style-type break-before break-after break-inside'.split(' ');
            let nodes=0;

            function copy(el) {
                if(++nodes>120000) throw Error('impresion-tamano');
                if(el.nodeType===3) return document.createTextNode(el.textContent);
                if(el.nodeType!==1 || skipped.has(el.localName)) return null;
                if(['iframe','object','embed','canvas','video'].includes(el.localName)) throw Error('impresion-contenido');
                const css=el.ownerDocument.defaultView.getComputedStyle(el);
                if(el.hidden || css.display==='none' || css.visibility==='hidden' || css.opacity==='0') return null;
                if(el.localName==='svg') {
                    // Only static vector artwork. Reject external references or active SVG content.
                    if(el.querySelector('script,foreignObject,image,style,a') || [...el.querySelectorAll('use')].some(u=>{
                        const href=u.getAttribute('href') || u.getAttributeNS('http://www.w3.org/1999/xlink','href') || '';
                        return !/^#[A-Za-z_][\w.:-]*$/.test(href) || ![...el.querySelectorAll('[id]')].some(n=>n.id===href.slice(1));
                    }) || [...el.querySelectorAll('*'),el].some(n=>[...n.attributes].some(a=>a.name.startsWith('on') || /url\(\s*(?!#)/i.test(a.value)))) throw Error('impresion-imagen');
                    const img=document.createElement('img');img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(el));
                    img.style.width=css.width;img.style.height=css.height;return img;
                }
                const dest=document.createElement(allowed.has(el.localName)?el.localName:'div');
                if(el.matches('button,[role="button"]') && readerOnlyControl(el)) dest.setAttribute('data-cd-reader-control','');
                for(const name of styles) dest.style.setProperty(name,css.getPropertyValue(name));
                if(el.matches('ol,li')) for(const attr of ['start','reversed','value']) if(el.hasAttribute(attr)) dest.setAttribute(attr,el.getAttribute(attr));
                if(['td','th'].includes(el.localName)) for(const attr of ['rowspan','colspan']) if(el.hasAttribute(attr)) dest.setAttribute(attr,el.getAttribute(attr));
                if(el.localName==='img') {
                    if(!imageShown(el)) return null;
                    // Outlook can call print while its detached iframe is still decoding images.
                    // Let the copy finish decoding the same source inside our print sheet.
                    const src=el.currentSrc || el.src;
                    if(!/^(?:https?:|blob:|data:image\/)/i.test(src)) throw Error('impresion-imagen');
                    dest.src=src;dest.alt=el.alt;dest.style.width=css.width==='0px'?'auto':css.width;dest.style.height=css.height==='0px'?'auto':css.height;dest.style.maxWidth='100%';
                }
                for(const child of el.childNodes) {const n=copy(child);if(n) dest.append(n);}
                return dest;
            }
            host=document.createElement('section');host.id='cd-hoja-'+job.token;
            const shadow=host.attachShadow({mode:'open'}), sheet=document.createElement('article');
            const paperStyle=doc.defaultView.getComputedStyle(root);
            for(const name of ['font-family','font-size','color','line-height','direction','margin-top','margin-right','margin-bottom','margin-left',
                'padding-top','padding-right','padding-bottom','padding-left']) sheet.style.setProperty(name,paperStyle.getPropertyValue(name));
            for(const node of root.childNodes) {const n=copy(node);if(n) sheet.append(n);}
            shadow.append(sheet);document.body.append(host);
            style=document.createElement('style');
            style.textContent='#'+host.id+'{position:absolute!important;left:-100000px!important;top:0!important;width:190mm!important;pointer-events:none!important;color:#111;background:white}'+
                '@media print{html,body{display:block!important;position:static!important;height:auto!important;overflow:visible!important;margin:0!important;padding:0!important}body>*:not(#'+host.id+'){display:none!important}#'+host.id+'{display:block!important;position:static!important;width:auto!important;height:auto!important;overflow:visible!important;visibility:visible!important}}';
            document.head.append(style);
            output={sheet,copy,language:doc.documentElement.lang || document.documentElement.lang || 'es'};
        } catch(ex) {error=/^impresion-/.test(ex.message)?ex.message:'impresion-hoja';}
    }
    function replace(obj,key,value) {
        const old=Object.getOwnPropertyDescriptor(obj,key);
        Object.defineProperty(obj,key,{configurable:true,writable:true,value});
        undo.push(()=>{try{if(obj[key]===value){if(old) Object.defineProperty(obj,key,old);else delete obj[key];}}catch{}});
    }
    function watch(w) {
        if(!w) return;
        try {
            const doc=w.document;
            if(restores.get(w)===doc) return;
            restores.set(w,doc);
            replace(w,'print',()=>captureSheet(w.document));
        } catch {} // A cross-origin document is never read.
    }
    function observeFrame(f) {
        if(!f || !safeFrame(f)) return;
        const w=windowProp.get.call(f);
        watch(w);
    }
    function loaded(ev) {if(ev.target instanceof HTMLIFrameElement) observeFrame(ev.target);}
    job.stop=()=>{
        stopped=true;document.removeEventListener('load',loaded,true);
        for(const restore of undo.reverse()) restore();
        host?.remove();style?.remove();for(const f of owned) f.remove();
    };
    watch(window);
    for(const f of known) observeFrame(f);
    document.addEventListener('load',loaded,true);
    // Outlook may create, print and remove an about:blank iframe in one event handler.
    for(const [key,descriptor] of [['contentWindow',windowProp],['contentDocument',documentProp]]) {
        const get=function(){observeFrame(this);return descriptor.get.call(this);};
        Object.defineProperty(proto,key,{...descriptor,get});
        undo.push(()=>{if(Object.getOwnPropertyDescriptor(proto,key).get===get) Object.defineProperty(proto,key,descriptor);});
    }
    replace(window,'open',(url)=>{
        const address=new URL(url || 'about:blank',location.href);
        if(address.href!=='about:blank' && address.origin!==location.origin) {error='impresion-origen';return null;}
        const frame=document.createElement('iframe');owned.add(frame);frame.setAttribute('sandbox','allow-same-origin allow-scripts');
        frame.style.cssText='position:absolute;left:-100000px;top:0;width:190mm;height:270mm;border:0';
        document.body.append(frame);observeFrame(frame);
        const w=windowProp.get.call(frame);replace(w,'focus',()=>{});replace(w,'close',()=>{});
        if(address.href!=='about:blank') frame.src=address.href;
        return w;
    });
    job.result=item=>{
        if(!output && !error) {
            // A blank print popup can acquire its headers long before Outlook fills its body.
            // Prefer the native print signal. A preview which issues no signal must be complete
            // and stable across polls, including every visible text run in this specific card.
            for(const f of owned) try {
                const d=windowProp.get.call(f)?.document;
                if(d?.readyState!=='complete' || !d.body) continue;
                const raw=d.body.innerText;
                const pack=t=>clean(t).normalize('NFKC').replace(/\s+/g,'').toLowerCase();
                if(!raw || !/@/.test(raw) || !/(?:Fecha|Date|Sent)/i.test(raw)) continue;
                const runs=item.parts.flatMap(p=>printTextRuns(p,true).runs);
                const key=pack(raw);
                if(job.names.some(n=>!key.includes(pack(n)))) continue;
                if(item.parts.some(p=>[...p.querySelectorAll('img')].some(imageShown)) && ![...d.images].some(imageShown)) continue;
                let offset=0;
                if(!runs.length || !runs.every(t=>{const v=pack(t),i=key.indexOf(v,offset);if(i<0) return false;offset=i+v.length;return true;})) continue;
                if([...d.images].some(im=>imageShown(im) && (!im.complete || !im.naturalWidth))) continue;
                if(preview?.doc!==d || preview.raw!==raw) {preview={doc:d,raw,since:performance.now()};continue;}
                if(performance.now()-preview.since>=800) {captureSheet(d);break;}
            } catch{}
        }
        if(error) return fail(error);
        if(!output || document.fonts.status==='loading') return null;
        const sheet=output.sheet,imgs=[...sheet.querySelectorAll('img')].filter(imageShown);
        if(imgs.some(i=>!i.complete)) return null;
        if(imgs.some(i=>!i.naturalWidth)) return fail('impresion-imagen');
        if(!output.evidence) {
            const boundary=printHeaderBoundary(sheet,job.names,job.title);
            const follows=e=>boundary && !boundary.contains(e) && !!(boundary.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING);
            const nativeImgs=imgs.filter(follows);
            const originals=item.parts.flatMap(p=>[...p.querySelectorAll('img')].filter(imageShown));
            const imageKeys=new Map(),key=i=>{if(!imageKeys.has(i)) imageKeys.set(i,printedImageKey(i));return imageKeys.get(i);};
            // URL aliases and repeated signatures can paint as a single PDF image resource.
            const rasters=imgs.filter(i=>!/^data:image\/svg\+xml|\.svg(?:[?#]|$)/i.test(i.currentSrc || i.src));
            const images=new Set(rasters.map(key)).size;
            const nativeKeys=nativeImgs.map(key),readerKeys=originals.map(key);
            const containsImages=(a,b)=>{const pool=[...b];return a.every(k=>{const at=pool.indexOf(k);if(at<0)return false;pool.splice(at,1);return true;});};
            output.boundary=boundary;
            output.evidence={images,nativeRuns:boundary?printTextRuns(sheet,false,boundary).runs:null,
                prelude:boundary?printTextRuns(sheet,false,boundary,false).runs.join(' '):null,
                readerImages:readerKeys.length,bodyImagesConfirmed:!!boundary && containsImages(readerKeys,nativeKeys),
                canRestoreImages:!!boundary && containsImages(nativeKeys,readerKeys)};
        }
        return {text:sheet.innerText,language:output.language,...output.evidence};
    };
    job.completeBody=item=>{
        if(!output?.boundary || !output.evidence?.canRestoreImages || output.rebuilt) return false;
        const box=document.createElement('div');
        for(const part of item.parts) {
            const content=output.copy(part);
            if(!content) return false;
            for(const e of content.querySelectorAll('[data-cd-reader-control]')) e.remove();
            box.append(content);
        }
        const tail=document.createRange();tail.selectNodeContents(output.sheet);tail.setStartAfter(output.boundary);
        tail.deleteContents();output.sheet.append(box);output.rebuilt=true;output.evidence=null;
        return true;
    };
    job.numbers=()=>{
        if(!output || output.numbered) return 0;
        output.numbered=true;
        const n=materializePrintNumbers(output.sheet);
        if(n) output.evidence=null;
        return n;
    };
    job.flow=()=>{
        if(!output || output.flowed) return false;
        // Edge can clip a positioned column or paint text in a different order from
        // the native print document. Reflow that same document only after a failed PDF check.
        const css=document.createElement('style');
        css.textContent='article *{position:static!important;float:none!important;overflow:visible!important;max-height:none!important;column-count:auto!important;column-width:auto!important;transform:none!important;text-overflow:clip!important;order:0!important}'+
            'article [data-cd-linear]{display:block!important;width:auto!important;height:auto!important}';
        for(const el of output.sheet.querySelectorAll('*')) {
            const cs=getComputedStyle(el);
            if(/flex|grid/.test(cs.display) || /absolute|fixed/.test(cs.position) || cs.columnCount!=='auto') el.setAttribute('data-cd-linear','');
        }
        output.sheet.getRootNode().append(css);output.flowed=true;output.evidence=null;return true;
    };
}
