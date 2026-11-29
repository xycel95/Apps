// The caller has selected messages in this dedicated Outlook window. Only inspect and
// operate the rendered folder list and its reading pane. Never derive message URLs.
function folderRows() {
    const token=arg.token;
    if (!/^[a-f0-9]{32}$/.test(token)) return fail("lista-cambiada");
    const mark='data-correo-lista', scrollMark='data-correo-scroll', prior='data-correo-antes', bound='data-correo-lectura';
    const tag=attribute=>'['+attribute+'="'+token+'"]';
    if (operation==="rows-clear") {
        delete document.correoDiarioPrintPlan;
        for (const el of all(document,tag(mark))) delete el.correoDiarioGroup;
        for (const attribute of [mark,scrollMark,prior,bound,'data-correo-conversaciones']) for (const el of all(document,tag(attribute))) el.removeAttribute(attribute);
        return true;
    }
    const rowSelector='[role="option"],[role="listitem"],[role="row"],[role="treeitem"]';
    const groupSelector='[role="listbox"],[role="list"],[role="grid"],[role="treegrid"],[role="tree"],ul,ol';
    const folderName=/lista de (mensajes|correos|conversaciones)|message list|conversation list/i;
    const checked=r=>r.getAttribute('aria-selected')==='true' || r.getAttribute('aria-checked')==='true' ||
        r.getAttribute('data-is-selected')==='true' || all(r,'[role="checkbox"][aria-checked="true"],input[type=checkbox]:checked').some(c=>c.closest(rowSelector)===r);
    const eligible=r=>!withinContent(r) && !r.closest('nav,[role="navigation"],[role="menu"],[role="dialog"]') && display(r);
    function owner(r) {
        let nearest=null;
        for(let p=r.parentElement;p && p!==document.body;p=p.parentElement) {
            const name=p.getAttribute('aria-label') || '';
            if(listName(name) || /^(carpetas|folders|navigation pane|panel de navegación)$/i.test(name)) return null;
            if(folderName.test(name)) return p;
            if(!nearest && p.matches(groupSelector)) nearest=p;
        }
        return nearest;
    }
    const rowsOf=list=>all(list,rowSelector).filter(r=>eligible(r) && owner(r)===list &&
        !r.parentElement.closest(rowSelector)?.closest(tag(mark)));
    function scroller(list,first) {
        for(let p=first?.parentElement;p && p!==document.documentElement;p=p.parentElement) {
            if(p.clientHeight>0 && p.scrollHeight>p.clientHeight+2 && /auto|scroll|overlay/.test(getComputedStyle(p).overflowY)) return p;
        }
        return list;
    }
    function scrollToOffset(element,offset) {
        const old=element.scrollTop;
        element.scrollTop=offset;
        if(old!==element.scrollTop) element.dispatchEvent(new Event('scroll'));
        return element.scrollTop;
    }
    if(operation==="rows-start" || operation==="rows-current") {
        const current=operation==="rows-current";
        if(editor || preview || (current?selectionCount()>1:selectionCount()!==arg.count)) return fail("cambio-seleccion");
        const groups=new Set(all(document,rowSelector).filter(r=>eligible(r)&&checked(r)).map(owner).filter(Boolean));
        const preferred=[...groups].filter(l=>folderName.test(l.getAttribute('aria-label')||''));
        const list=preferred.length===1?preferred[0]:groups.size===1?[...groups][0]:null;
        if(!list) return {available:false};
        list.setAttribute(mark,token);
        if(all(document,'span,div,p,[role="status"]').some(e=>e.childElementCount<=1 && display(e) && !withinContent(e) &&
            /^(?:[\d., ]+ conversaciones? seleccionad[ao]s?|[\d., ]+ conversations? selected)$/i.test(clean(e.textContent)))) list.setAttribute('data-correo-conversaciones',token);
        const box=scroller(list,rowsOf(list)[0]);
        box.setAttribute(scrollMark,token);
        const saved=box.scrollTop;
        if(current) {
            const selected=rowsOf(list).filter(checked);
            if(selected.length!==1) return {available:false};
            const r=selected[0], y=Math.round(box.scrollTop+r.getBoundingClientRect().top-box.getBoundingClientRect().top);
            const key=identity(r),text=witness(r);
            if(!key || !text) return {available:false};
            return {available:true,row:{key,text,subjects:rowSubjects(r),top:saved,y,alreadyOpen:true}};
        }
        scrollToOffset(box,0);
        return {available:true,saved,visible:document.visibilityState==="visible"};
    }
    const list=document.querySelector(tag(mark)), box=document.querySelector(tag(scrollMark));
    if(!list || !box || !display(list) || editor || preview) return fail("lista-cambiada");
    const rows=rowsOf(list);
    const pos=r=>Math.round(box.scrollTop+r.getBoundingClientRect().top-box.getBoundingClientRect().top);
    const stamp=text=>{
        let hash=2166136261;
        for(let i=0;i<text.length;i++) hash=Math.imul(hash^text.charCodeAt(i),16777619);
        return text.length+'/'+hash;
    };
    const panelStamp=v=>stamp(v.parts.map(p=>p.innerText).join("\n"))+"|"+stamp([v.title,...v.headers].join("\n"))+"|"+(messageItemId(v.body.parentElement?.closest('[data-message-id],[data-item-id],[data-itemid]')) || "");
    const parts=r=>{
        const values=[...lines(r), ...all(r,'[title],span[aria-label]').filter(display).map(el=>clean(el.getAttribute('title') || el.getAttribute('aria-label')))];
        return [...new Set([...values,...all(r,'span,div').filter(e=>!e.childElementCount && display(e)).map(e=>clean(e.textContent))].filter(Boolean))];
    };
    function identity(r) {
        const wrapper=r.parentElement;
        const uniqueWrapper=wrapper && wrapper.querySelectorAll(rowSelector).length===1 ? wrapper : null;
        for(const field of ['data-item-id','data-itemid','data-convid','data-conversation-id','data-message-id','data-selection-key','data-conversationid']) {
            const id=r.getAttribute(field) || uniqueWrapper?.getAttribute(field);
            if(id) return field+'='+id;
        }
        const index=r.getAttribute('aria-posinset') || r.getAttribute('aria-rowindex');
        if(index && /^[1-9]\d*$/.test(index)) return 'posición='+index;
        if(r.id) return 'id='+r.id;
        const text=clean(r.innerText);
        if(text) return 'texto='+text;
        return r.getAttribute('aria-label') ? 'etiqueta='+clean(r.getAttribute('aria-label')) : '';
    }
    function witness(r) {
        if(!r.querySelector(rowSelector)) return clean(r.innerText) || accessibleName(r);
        return all(r,'div,span').filter(e=>!e.childElementCount && display(e) && e.closest(rowSelector)===r &&
            !e.closest('button,[role="button"]')).map(e=>clean(e.textContent)).filter(Boolean).join(" ") || accessibleName(r);
    }
    // Text on a row can change when the selection clears or a read/unread button appears.
    // A provider key permits that change only when the opened subject is also in the original snapshot.
    function rowSubjects(r) {
        const own=e=>display(e) && (r.matches(rowSelector)?e.closest(rowSelector)===r:r.contains(e)) &&
            !e.parentElement?.closest('time,input,[role="checkbox"]') && (!e.closest('button,a,[role="button"]') || e.closest('button,a,[role="button"]')===r);
        const labelled=all(r,'[data-app-section="MailSubject" i],[data-app-section="Subject" i],[data-testid="message-subject" i],[data-app-section="MessageSubject" i]').filter(own);
        const leaves=labelled.length?labelled:all(r,'span,div').filter(e=>own(e) && !e.childElementCount);
        return [...new Set(leaves.flatMap(e=>[clean(e.textContent),clean(e.title)])
            .filter(t=>t && t.length<=998 && !/^(?:\d+|seleccionado|no leído|leído|selected|unread|read)$/i.test(t)))];
    }
    const stableKey=r=>arg.parentKey?!!messageItemId(r):/^(?:data-item-id|data-itemid|data-message-id|data-convid|data-conversation-?id)=/.test(identity(r));
    function rowEvidence(r) {
        const wording=witness(r);
        if(wording===arg.text && !arg.changed) return {changed:false,titles:parts(r)};
        if(!stableKey(r) || !arg.subjects?.length) return null;
        const live=new Set(rowSubjects(r).map(lower));
        const agreed=arg.subjects.filter(t=>live.has(lower(t)));
        return agreed.length?{changed:true,titles:agreed}:null;
    }
    if(operation==="rows-page") {
        if(selectionCount()!==arg.count) return fail("cambio-seleccion");
        return {top:box.scrollTop,height:box.clientHeight,end:box.scrollTop+box.clientHeight>=box.scrollHeight-3,
            rows:rows.filter(checked).map(r=>({key:identity(r),text:witness(r),subjects:rowSubjects(r),y:pos(r),top:box.scrollTop}))};
    }
    if(operation==="rows-scroll") return scrollToOffset(box,arg.top);
    const toggleName=/^(?:expandir|contraer|expand|collapse|desplegar|plegar|mostrar|ocultar|show|hide)\s+(?:(?:la|esta|the|this)\s+)?(?:conversación|conversation)\b/iu;
    const toggle=r=>{
        const own=buttons(r).filter(b=>b.closest(rowSelector)===r);
        const named=own.filter(b=>toggleName.test(label(b)));
        if(named.length===1) return named[0];
        // Outlook sometimes puts the count on the row and just "Expandir" on its chevron.
        if(!/[1-9]\d*\s+(?:mensajes?|messages?|correos?)\b/i.test([accessibleName(r),r.getAttribute('aria-description'),r.title].join(' ')) &&
            !r.hasAttribute('aria-expanded')) return null;
        const controls=own.filter(b=>(b.hasAttribute('aria-expanded') || r.hasAttribute('aria-expanded')) &&
            (/^(?:expandir|contraer|desplegar|plegar|expand|collapse|mostrar mensajes|ocultar mensajes)$/i.test(label(b)) ||
             (!label(b) && (b.hasAttribute('aria-controls') || b.querySelector('[data-icon-name^="Chevron" i]')))));
        return controls.length===1?controls[0]:null;
    };
    function isExpanded(r,b) {
        const state=b?.getAttribute('aria-expanded') ?? r.getAttribute('aria-expanded');
        return state===null ? /^(?:contraer|collapse|plegar) /i.test(b?label(b):"") : state==="true";
    }
    const itemFields=['data-item-id','data-itemid','data-message-id','data-selection-key'];
    const itemId=e=>itemFields.map(k=>e.getAttribute(k)).find(Boolean);
    const memberKey=r=>{
        const wrapper=r.parentElement;
        const wrapped=wrapper && all(wrapper,rowSelector).length===1?itemId(wrapper):null;
        const position=r.getAttribute('aria-posinset');
        return itemId(r) || wrapped || r.id || (/^[1-9]\d*$/.test(position)?'posición-en-hilo='+position:null);
    };
    const threadId=r=>['data-convid','data-conversation-id','data-conversationid'].map(k=>r.getAttribute(k)).find(Boolean);
    const announced=r=>{
        const b=toggle(r);
        const text=[accessibleName(r),r.getAttribute('aria-description'),r.title,b && label(b),b?.getAttribute('aria-description')].join(' ');
        return [...text.matchAll(/\b(\d+)\s+(?:mensajes?|messages?|correos?)\b/ig)].map(m=>Number(m[1]));
    };
    const nativeItems='[data-item-id],[data-itemid],[data-message-id],[data-selection-key]';
    function buttonsWithItem(root) {
        const items=all(root,nativeItems).filter(e=>eligible(e) && !e.matches(rowSelector) &&
            (e.matches('[tabindex],[role="button"],button') || all(e,'button,[role="button"],[tabindex]').some(display)) &&
            !e.closest('button[aria-haspopup="menu"],[role="menu"]') && !e.querySelector(rowSelector));
        return items.filter(e=>!items.some(child=>child!==e && e.contains(child)));
    }
    function rememberGroup(parent) {
        const after=rows[rows.indexOf(parent)+1];
        list.correoDiarioGroup={parent,after,siblings:new Set(parent.parentElement.children),old:new Set(buttonsWithItem(list).map(memberKey))};
    }
    function activeInList(r) {
        return checked(r) || ['true','page'].includes(r.getAttribute('aria-current')) || r.contains(document.activeElement) ||
            !!r.id && list.getAttribute('aria-activedescendant')===r.id ||
            r.getAttribute('tabindex')==='0' && all(list,rowSelector).filter(e=>display(e) && e.getAttribute('tabindex')==='0').length===1;
    }
    function paneCount(parent) {
        const g=readingLayout(), scope=g.scope;
        if(!scope || !activeInList(parent) || rows.some(r=>r!==parent && checked(r)) ||
            scope.closest('[aria-busy="true"]') || all(scope,'[aria-busy="true"],[role="progressbar"]').some(display)) return [];
        const expected=rowSubjects(parent).map(lower);
        const heads=all(scope,subjectSelector).filter(h=>!withinContent(h) && display(h) && expected.includes(lower(titleOf(h))));
        if(heads.length!==1) return [];
        // Use only a count announced on the matching subject or its enclosing conversation.
        const ns=[heads[0].getAttribute('aria-description'),accessibleName(heads[0]),scope.getAttribute('aria-description'),accessibleName(scope)]
            .flatMap(t=>[...(t||'').matchAll(/\b(\d+)\s+(?:mensajes?|messages?|correos?)\b/ig)].map(m=>Number(m[1])));
        return ns.filter(n=>n>0);
    }
    function members(parent) {
        const b=toggle(parent);
        if(!b || !isExpanded(parent,b)) return [];
        const refs=[b,parent].flatMap(e=>['aria-controls','aria-owns'].flatMap(a=>(e.getAttribute(a)||'').split(/\s+/))).filter(Boolean);
        const owned=refs.map(id=>document.getElementById(id)).filter(e=>e && e!==parent && e!==list &&
            !withinContent(e) && !e.contains(parent) && !e.closest('nav,[role="navigation"]'));
        for(const group of all(list,'[role="group"][aria-labelledby],[role="list"][aria-labelledby]')) {
            const labels=(group.getAttribute('aria-labelledby')||'').split(/\s+/);
            if(!group.contains(parent) && display(group) && (parent.id && labels.includes(parent.id) || b.id && labels.includes(b.id))) owned.push(group);
        }
        let found=[...new Set([parent,...owned].flatMap(g=>[...(g!==parent && g.matches(rowSelector)?[g]:[]),...all(g,rowSelector)]))].filter(eligible);
        if(!found.length) {
            const level=Number(parent.getAttribute('aria-level'));
            const conversation=threadId(parent);
            const flat=all(list,rowSelector).filter(eligible);
            for(const r of flat.slice(flat.indexOf(parent)+1)) {
                const deeper=level>0 && Number(r.getAttribute('aria-level'))===level+1;
                const same=conversation && threadId(r)===conversation && memberKey(r) && !toggle(r);
                if(!deeper && !same) break;
                found.push(r);
            }
        }
        if(!found.length) {
            // Outlook also renders focusable items without ARIA row roles in a controlled group.
            found=[...new Set([parent,...owned].flatMap(buttonsWithItem))];
            const frame=list.correoDiarioGroup;
            if(!found.length && frame?.parent===parent && (!frame.after || frame.after.isConnected && list.contains(frame.after))) {
                const following=(a,b)=>!!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);
                // Admit only an inserted contiguous block immediately following this very row.
                // Late rendering elsewhere in a virtualized folder cannot establish membership.
                for(let group=parent.nextElementSibling;group && !frame.siblings.has(group);group=group.nextElementSibling) {
                    if(group===frame.after || group.matches(rowSelector) || group.querySelector(rowSelector)) break;
                    const items=group.matches(nativeItems) && group.matches('[tabindex],button,[role="button"]')?[group]:buttonsWithItem(group);
                    if(!items.length || items.some(e=>frame.old.has(memberKey(e)) || !following(parent,e) ||
                        frame.after && !following(e,frame.after))) break;
                    found.push(...items);
                }
            }
        }
        return found;
    }
    function findUnique(items,predicate) {
        const hits=items.filter(predicate);
        return hits.length===1?hits[0]:null;
    }
    const parent=arg.parentKey ? findUnique(rows,r=>identity(r)===arg.parentKey) : null;
    const matches=arg.parentKey ? (parent?members(parent).filter(r=>memberKey(r)===arg.key):[]) : rows.filter(r=>identity(r)===arg.key);
    if(matches.length>1) return fail("fila-ambigua");
    const row=matches[0];
    function screenStamp() {
        const groups=readingLayout().groups;
        if(groups.length>1) return "hilo|"+stamp(groups.map(g=>g.key+"#"+(cardHeader(g.area,g.parts[0])?.date || "")+"#"+g.parts.map(b=>b.innerText).join("\n")).join("\n"));
        const pane=view();return pane?panelStamp(pane):null;
    }
    if(operation==="rows-probe") {
        const original=arg.subjects || [], current=row?rowSubjects(row):[];
        return {found:!!row,strong:!!row && stableKey(row),same:!!row && witness(row)===arg.text,
            snapshot:original.length,common:original.filter(s=>current.some(t=>lower(t)===lower(s))).length};
    }
    if(operation==="rows-print-plan" || operation==="rows-print-current") {
        if(!row || !activeInList(row) || selectionCount()>1 || rows.some(r=>r!==row && r!==parent && !r.contains(row) && checked(r))) return null;
        if(operation==="rows-print-current") {
            const job=document.correoDiarioPrintPlan;
            return job && boundPrintCard() && job.row===row ? job.title : null;
        }
        const plan=bindPrintRow(row,token,prior,arg.before,!!arg.before && screenStamp()===arg.before);
        if(Array.isArray(plan) && arg.alreadyVisible) {
            const subject=subjectKey(document.correoDiarioPrintPlan.title);
            if(!stableKey(row) || rows.some(r=>r!==row && rowSubjects(r).some(t=>subjectKey(t)===subject))) return null;
        }
        return plan;
    }
    if(operation==="rows-before") return screenStamp();
    if(operation==="rows-plan") return visibleMemberPlan();
    if(operation==="rows-expand-card") return selectedCard()?.trigger || null;
    if(operation==="rows-metrics") return {top:box.scrollTop,height:box.clientHeight,end:box.scrollTop+box.clientHeight>=box.scrollHeight-3};
    if(operation==="rows-inspect") {
        if(!row) return null;
        const evidence=rowEvidence(row);
        if(!evidence) return fail("fila-cambiada");
        if(arg.first && (selectionCount()!==arg.count || !checked(parent || row))) return fail("cambio-seleccion");
        const b=toggle(row);
        const count=[accessibleName(row),row.getAttribute("aria-description"),row.title,b?label(b):"",b?.getAttribute("aria-description")].join(" ").match(/\b(\d+)\s+(?:mensajes?|messages?|correos?)\b/i);
        return {changed:evidence.changed,originalText:arg.text,snapshotSubjects:arg.subjects || [],itemId:itemId(row) || null,child:!!arg.parentKey,memberCount:count?Number(count[1]):null,
            conversation:!arg.parentKey && (!!b || list.hasAttribute('data-correo-conversaciones') || row.hasAttribute('data-convid') || row.hasAttribute('data-conversation-id') || Number(count?.[1])>1),
            group:!arg.parentKey && (!!b || row.hasAttribute('aria-expanded')),expanded:!!b && isExpanded(row,b),
            titles:evidence.changed?evidence.titles:[...new Set([...evidence.titles,...(arg.parentTitles || [])])], hasFile:fileHint(row) || all(row,'[aria-label],[title],[data-icon-name]').some(e=>
                e.closest(rowSelector)===row && (fileHint(e) || /^(?:attach|paperclip)$/i.test(e.getAttribute('data-icon-name') || '')))};
    }
    if(operation==="rows-toggle") {
        const b=row && toggle(row);
        if(!b || isExpanded(row,b)!==arg.expanded) return null;
        if(!arg.expanded) rememberGroup(row);
        return b;
    }
    if(operation==="rows-group-probe") {
        const b=row && toggle(row), visible=b?members(row):[];
        return {control:!!b,expanded:!!b && isExpanded(row,b),announced:row?[...new Set(announced(row))]:[],paneAnnounced:row?[...new Set(paneCount(row))]:[],
            visible:visible.length,keys:new Set(visible.map(memberKey).filter(Boolean)).size};
    }
    if(operation==="rows-members") {
        if(!row) return null;
        const found=members(row);
        if(!found.length) return null;
        const setSizes=found.map(r=>Number(r.getAttribute('aria-setsize'))).filter(n=>n>0);
        const counts=announced(row);
        const expected=new Set([...setSizes,...counts,...paneCount(row)]);
        if(expected.size!==1 || !expected.has(found.length)) return null;
        const keys=found.map(memberKey);
        if(keys.some(k=>!k) || keys.length!==new Set(keys).size || found.some(r=>toggle(r))) return null;
        return found.map((r,i)=>({key:keys[i],text:witness(r),subjects:rowSubjects(r),parentKey:arg.key,y:pos(r),top:box.scrollTop}));
    }
    if(operation==="rows-position") {
        if(!row || !rowEvidence(row)) return fail("fila-cambiada");
        const area=box===document.scrollingElement?{top:0,bottom:innerHeight}:box.getBoundingClientRect();
        const bounds=row.getBoundingClientRect();
        if(bounds.top>=area.top && bounds.bottom<=area.bottom) return false;
        row.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        return true;
    }
    if(operation==="rows-open" || operation==="rows-reopen") {
        if(!row || !rowEvidence(row)) return fail("fila-cambiada");
        // A driver can report a stale reference after Outlook processes the click.
        // In that case the ordinary pane/subject checks will confirm the opened mail.
        if(operation==="rows-reopen" && selectionCount()<=1 && (checked(row) || row.getAttribute('aria-current')==='true') &&
            !rows.some(r=>r!==row && r!==parent && !r.contains(row) && checked(r))) return true;
        if(arg.first && (selectionCount()!==arg.count || !checked(parent || row))) return fail("cambio-seleccion");
        if(operation==="rows-open") {
            for(const old of all(document,tag(prior))) old.removeAttribute(prior);
            for(const old of bodies) old.setAttribute(prior,token);
        }
        const leaf=all(row,'span,div').find(e=>display(e) && !e.childElementCount && e.closest(rowSelector)===row && clean(e.textContent) &&
            !e.closest('button,a,input,[role="button"],[role="checkbox"]') && e.getBoundingClientRect().width>8);
        const target=leaf || row;
        if(operation==="rows-reopen") {
            // Resolve the same marked folder row and activate it within one browser turn.
            // Attachments, message links, send, delete and download never use this path.
            target.click();
            return true;
        }
        return target;
    }
    if(operation==="rows-diagnostic") {
        const external=s=>all(document,s).filter(e=>display(e) && !withinContent(e) && !list.contains(e));
        return {bodies:bodies.length, documents:all(document,'[role="document"]').filter(display).length,
            headings:external(subjectSelector).length,replies:buttons(document).filter(e=>!list.contains(e) && replyAction.test(label(e))).length,
            sizes:external('span,div,small').filter(e=>!e.childElementCount && sizeLine(e.textContent)).length};
    }
    if(operation==="rows-native-begin") {
        if(!row || !activeInList(row) || selectionCount()>1 || rows.some(r=>r!==row && r!==parent && !r.contains(row) && checked(r))) return null;
        const candidate=nativeHeaderCandidate(readingLayout(),arg.proof,true);
        if(!candidate || arg.before && screenStamp()===arg.before || arg.before && candidate.parts.some(p=>p.getAttribute(prior)===token)) return null;
        const {scope,heading,parts,title}=candidate;
        scope.correoDiarioHeaderBinding={token:arg.proof,row,heading,title,parts,text:parts.map(p=>p.innerText),path:location.pathname};
        return title;
    }
    if(operation==="rows-ready") {
        if(!row) return "fila-fuera-de-vista";
        if(selectionCount()>1) return "seleccion-multiple";
        const layout=readingLayout(), chosen=selectedCard();
        if(layout.scope?.closest('[aria-busy="true"]') || layout.scope && all(layout.scope,'[aria-busy="true"],[role="progressbar"]').some(display)) return "cargando";
        if(!layout.groups.length) return "cuerpo-sin-identificar";
        const thread=!chosen && layout.groups.length>1 && !paneMember;
        if(chosen?.ambiguous || !chosen && !thread) return "regiones-ambiguas";
        // An unresolved group has no rendered identity to corroborate a reused pane.
        if(thread && arg.before && screenStamp()===arg.before) return "anterior";
        if(chosen?.parts.length && arg.before && chosen.parts[0].getAttribute(prior)===token &&
            stamp(chosen.parts.map(p=>p.innerText).join("\n"))===arg.before.split("|")[0]) {
            const previousId=arg.before.split("|")[2];
            const rendered=messageItemId(chosen.parts[0].parentElement?.closest('[data-item-id],[data-itemid],[data-message-id]'));
            // The old body is still visible. A row's new URL or highlight alone cannot identify it.
            if(!rendered || rendered!==itemId(row) || rendered!==previousId) return "anterior";
        }
        if(paneMember && chosen?.trigger && !chosen.parts.length) return "tarjeta-cerrada";
        const first=thread ? layout.groups.find(g=>g.parts.length && !g.ambiguous) : chosen;
        const pane=first?cardView(first):null;
        if(!pane) return thread?"hilo-incompleto":"cabecera-sin-identificar";
        if(pane.body.closest('[aria-busy="true"]') || pane.area.closest('[aria-busy="true"]')) return "cargando";
        // An Outlook message ID can be used as evidence only when Outlook itself
        // exposes the same value on the row and the open message or the current URL.
        const id=itemId(row);
        let urlId=null;
        try { const tail=/\/id\/([^/]+)\/?$/i.exec(location.pathname); if(tail) urlId=decodeURIComponent(tail[1]); } catch {}
        let node=pane.body.parentElement, paneId=null;
        for(;node && pane.area.contains(node);node=node.parentElement) {paneId=itemId(node);if(paneId || node===pane.area) break;}
        if(!thread && !paneMember && paneId && id && id!==paneId) return "identidad-distinta";
        const agrees=!!id && (id===paneId || id===urlId);
        const current=activeInList(row);
        const another=arg.final && rows.some(r=>r!==row && r!==parent && !r.contains(row) &&
            (checked(r) || ['true','page'].includes(r.getAttribute('aria-current')) || r.contains(document.activeElement) ||
             r.id && list.getAttribute('aria-activedescendant')===r.id));
        if(another) return "fila-activa-distinta";
        const retained=arg.final && row.getAttribute(bound)===token && pane.parts.every(p=>p.getAttribute(bound)===token);
        if(!current && !agrees && !retained) return "fila-sin-marca-activa";
        const subject=subjectKey(pane.title);
        const wording=lower(row.getAttribute('aria-label'));
        const candidates=activeRow?.titles || parts(row);
        if(activeRow?.changed || activeRow?.originalText && witness(row)!==activeRow.originalText) {
            const snapshot=activeRow.snapshotSubjects || [], live=rowSubjects(row);
            if(!stableKey(row) || !snapshot.some(t=>lower(t)===lower(pane.title)) ||
                !live.some(t=>lower(t)===lower(pane.title))) return "asunto-distinto";
        }
        if(!agrees && (!subject || !(candidates.some(t=>subjectKey(t)===subject) || (' '+wording+' ').includes(' '+subject+' ')))) return "asunto-distinto";
        if(!paneMember && !activeRow?.child && !activeRow?.group && activeRow?.conversation && layout.groups.length===1 &&
            [...memberCounts(layout.groups,layout.scope).total].some(n=>n>1)) return "hilo-incompleto";
        if(thread) {
            if(!activeRow?.conversation) return "regiones-ambiguas";
            return visibleMemberPlan()?"desglosar-panel":"hilo-incompleto";
        }
        const nativeMatch=id && id===paneId && (pane.body.getAttribute(prior)!==token || arg.before?.split("|")[2]===id);
        if(arg.before && !nativeMatch && (panelStamp(pane)===arg.before ||
            (pane.body.getAttribute(prior)===token && stamp(pane.parts.map(p=>p.innerText).join("\n"))===arg.before.split("|")[0]))) return "anterior";
        if(arg.bind) {
            for(const e of all(document,tag(bound))) e.removeAttribute(bound);
            for(const e of [row,...pane.parts]) e.setAttribute(bound,token);
        }
        return "listo";
    }
    return fail("operacion");
}
