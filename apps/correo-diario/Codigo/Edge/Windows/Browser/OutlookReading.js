// Reading panes can show one message, quoted sections of one message, or distinct cards.
function messageItemId(e) {
    return e && ['data-item-id','data-itemid','data-message-id'].map(a=>e.getAttribute(a)).find(Boolean);
}
function quotedPart(body) {
    if(body.closest('blockquote,[data-app-section="QuotedText" i],[data-app-section="QuotedBody" i],[id*="divRplyFwdMsg" i]')) return true;
    const opening=clean(body.innerText).slice(0,1800);
    return /^(?:de|from)\s*:/i.test(opening) &&
        /(?:enviado(?: el)?|sent|fecha|date)\s*:.+?(?:para|to)\s*:.+?(?:asunto|subject)\s*:/i.test(opening);
}
function cardHeader(area,body) {
    if(!area || !body || !area.contains(body)) return null;
    const inHeader=e=>!withinContent(e) && display(e) && !e.contains(body) &&
        !!(e.compareDocumentPosition(body)&Node.DOCUMENT_POSITION_FOLLOWING);
    const fields=all(area,'time,[datetime],span,div,button,a,address,h3,[role="heading"]').filter(inHeader);
    const leaves=fields.filter(e=>!e.childElementCount);
    const to=leaves.find(e=>recipient(clean(e.innerText)));
    const explicit=fields.find(e=>e.matches('[data-app-section="Sender" i],[data-testid="sender" i],address') ||
        /^(?:de|from|remitente|sender)\s*:/i.test(accessibleName(e) || (!e.childElementCount?clean(e.innerText):'')));
    const person=explicit || (to && leaves.find(e=>
        !!(e.compareDocumentPosition(to)&Node.DOCUMENT_POSITION_FOLLOWING) && !e.closest(subjectSelector+',button[aria-haspopup="menu"]') &&
        !replyAction.test(label(e)) && !dateLine(label(e)) && /\p{L}{3}/u.test(clean(e.innerText))));
    const date=fields.filter(e=>!e.childElementCount || e.matches('time,[datetime]')).flatMap(e=>
        [e.getAttribute('datetime'),e.title,e.getAttribute('aria-label'),!e.childElementCount ? e.innerText : ''].map(clean))
        .find(t=>t.length<110 && /\d{4}/.test(t) && /\d{1,2}:\d{2}/.test(t) && !/completad|seguimiento|follow.up|completed/i.test(t));
    if(!person || !date || !(to || explicit && buttons(area).some(e=>inHeader(e) && replyAction.test(label(e))))) return null;
    const sender=clean(person.innerText || accessibleName(person) || person.title);
    return sender?{sender,date}:null;
}
// A native sender header can be a sibling of the first article in a one-message thread.
function singleHeaderArea(first, parts, scope) {
    if(!scope || !parts.length || !scope.contains(first) || !scope.matches(mailRegion+', [role="list"]')) return null;
    const inScope=bodies.filter(b=>scope.contains(b));
    if(inScope[0]!==first || inScope.length!==parts.length || !inScope.every(b=>parts.includes(b))) return null;
    for(let p=first.parentElement;p && scope.contains(p);p=p.parentElement) {
        if(p.querySelector('[data-correo-lista],nav,[role="tree"],[contenteditable="true"]')) break;
        // An intervening header, even one drawn outside both articles, belongs to another message.
        if(!cardHeader(p,first)) { if(p===scope) break;continue; }
        const before=e=>display(e) && !withinContent(e) && !e.contains(first) &&
            !!(e.compareDocumentPosition(first)&Node.DOCUMENT_POSITION_FOLLOWING);
        const personal=all(p,'[data-app-section="Sender" i],[data-testid="sender" i],address').filter(before);
        const senders=personal.filter(e=>!personal.some(other=>other!==e && e.contains(other)));
        const heads=all(p,'header,[data-app-section="MessageHeader" i]').filter(before);
        if(senders.length>1 || heads.filter(e=>!heads.some(child=>child!==e && e.contains(child))).length>1) return null;
        return p;
    }
    return null;
}
function memberCounts(groups,scope) {
    const total=new Set();
    const include=n=>{if(Number(n)>0) total.add(Number(n));};
    const countIn=name=>{for(const m of (name||'').matchAll(/\b(\d+)\s+(?:mensajes?|messages?|correos?)\b/ig)) include(m[1]);};
    include(activeRow?.memberCount);if(scope) countIn(accessibleName(scope));
    for(const g of groups) include(g.area?.getAttribute('aria-setsize'));
    const list=groups[0]?.area?.parentElement?.closest('[role="list"],ol,ul,[data-app-section="ConversationItems" i]');
    // Some mail panes wrap each card in a layout div and put the total on the heading.
    if(scope) for(const h of all(scope,subjectSelector+', [role="status"],[data-app-section="ConversationHeader" i]'))
        if(display(h) && !withinContent(h) && !groups.some(g=>g.area?.contains(h))) {
            countIn(h.getAttribute('aria-description'));countIn(accessibleName(h));
        }
    const explicit=!!list && groups.every(g=>list.contains(g.area));
    if(explicit) {countIn(accessibleName(list));include(list.getAttribute('aria-setsize'));}
    return {total,list,explicit};
}
function ownedBodySections(group,declaredSingle) {
    const {area,parts}=group;
    if(!area || !cardHeader(area,parts[0]) ||
        !(messageItemId(area) || declaredSingle || area.matches('[data-app-section="MessageCard" i],[data-app-section="ConversationItem" i]'))) return false;
    let shared=parts[0].parentElement;
    while(shared && !parts.every(p=>shared.contains(p))) shared=shared.parentElement;
    if(!shared || shared===area || !area.contains(shared)) return false;
    if(all(shared,'[data-item-id],[data-itemid],[data-message-id],article,[role="article"],[role="listitem"],[aria-expanded],button,[role="button"],time,address').some(e=>
        display(e) && !withinContent(e))) return false;
    // All visible text in the common wrapper must belong to those documents.
    // A second heading or sender between them establishes a different boundary.
    const nodes=document.createTreeWalker(shared,NodeFilter.SHOW_TEXT);
    while(nodes.nextNode()) {
        const n=nodes.currentNode;
        if(clean(n.nodeValue) && !parts.some(p=>p.contains(n)) && display(n.parentElement)) return false;
    }
    const content=parts.map(p=>clean(p.innerText));
    return content.every(Boolean) && new Set(content).size===parts.length;
}
function readingLayout() {
    if(layoutCache) return layoutCache;
    let candidates=preview ? bodies.filter(b=>preview.contains(b)) : bodies;
    const inPane=candidates.filter(b=>b.closest(mailRegion));
    if(!preview && inPane.length) candidates=inPane;
    let root=preview || candidates[0]?.closest(mailRegion);
    while(root && !candidates.every(b=>root.contains(b))) root=root.parentElement?.closest(mailRegion);
    const native='[data-item-id],[data-itemid],[data-message-id],[data-app-section="ConversationItem" i],[data-app-section="ConversationItemPart" i],[data-app-section="MessageCard" i],[role="listitem"],[role="article"],article';
    const expandLabel=e=>/^(?:expandir|mostrar|expand|show) (?:este |this |el |the )?(?:mensaje|message)(?:$|[:,·]|\s+(?:from|de)\b)/i.test(label(e));
    function owner(e) {
        let shell=e.parentElement?.closest(native);
        if(shell && (shell.closest('[data-correo-lista]') || (root && !root.contains(shell)))) shell=null;
        const nearest=normalCard(e);
        if(shell && nearest && shell.contains(nearest) && candidates.some(b=>shell.contains(b) && !nearest.contains(b) && normalCard(b)!==nearest))
            return nearest;
        return shell || nearest;
    }
    let groups=[];
    for(const body of candidates) {
        const card=owner(body);
        let g=card && groups.find(g=>g.area===card);
        if(!g){g={area:card,parts:[],trigger:null};groups.push(g);}
        g.parts.push(body);
    }
    let scope=root;
    if(!scope && groups.length) {
        scope=groups[0].area;
        while(scope && !groups.every(g=>g.area && scope.contains(g.area))) scope=scope.parentElement;
        // Without a reading landmark, use only an explicit conversation list or its card.
        scope=scope?.closest('[role="list"],[data-app-section="ConversationContainer" i]') || scope;
        if(scope?.matches('body,html,main') || scope?.querySelector('[data-correo-lista]')) scope=null;
    }
    // A quoted reply can be rendered in its own sibling article after the reply toolbar.
    // Join it only when both sections have a common reading pane and the second has
    // neither its own message identity nor an independent Outlook header or action.
    const totals=memberCounts(groups,scope).total;
    const declaredSingle=totals.size===1 && totals.has(1);
    const envelope='[data-item-id],[data-itemid],[data-message-id],[data-app-section="MessageCard" i],[data-app-section="ConversationItem" i],[role="listitem"][aria-posinset]';
    let joined=0,quoteReason="ninguna",sharedHeaders=0;
    const merged=[];
    for(const g of groups) {
        const previous=merged.at(-1), body=g.parts[0];
        const region=body?.closest(mailRegion);
        const shell=g.area;
        const previousId=messageItemId(previous?.area), nextId=messageItemId(shell);
        const earlier=previous?.parts.at(-1);
        let common=earlier?.parentElement;
        while(common && !common.contains(body)) common=common.parentElement;
        const sameRegion=common && (root?.contains(common) || (region ? earlier?.closest(mailRegion)===region :
            !earlier?.closest(mailRegion) && !common.matches('body,html') && !common.querySelector('nav,[data-correo-lista],[role="tree"],[contenteditable="true"]')));
        const separateHeader=common && earlier && quotedPart(body) && all(common,'time,[datetime],[data-app-section="Sender" i],span,div').some(e=>
            !e.childElementCount && !withinContent(e) && display(e) && !e.contains(body) &&
            !(previous.area?.contains(e) && !previous.area.contains(body) && e.closest('footer,[role="status"],[role="toolbar"]')) &&
            !!(earlier.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING) &&
            !!(e.compareDocumentPosition(body)&Node.DOCUMENT_POSITION_FOLLOWING) &&
            (e.matches('time,[datetime],[data-app-section="Sender" i]') || /^(?:de|from)\s*:/i.test(clean(e.innerText)) ||
            /\d{1,2}[/.]\d{1,2}[/.]\d{4}.*\d{1,2}:\d{2}/.test(clean(e.innerText))));

        const ownedShell=shell && !shell.contains(previous?.parts[0] || document.body);
        const isQuote=previous && g.parts.every(quotedPart);
        if(!isQuote) {merged.push(g);continue;}
        const firstEnvelope=earlier?.parentElement?.closest(envelope), nextEnvelope=body.parentElement?.closest(envelope);
        const sameEnvelope=!!firstEnvelope && firstEnvelope===nextEnvelope;
        const conflictingId=nextId && previousId!==nextId ||
            messageItemId(nextEnvelope) && messageItemId(firstEnvelope)!==messageItemId(nextEnvelope);
        const ownStart=shell && !shell.contains(earlier) && !!cardHeader(shell,body);
        const tools=ownedShell?buttons(shell):[];
        const ownSender=ownedShell && all(shell,'[data-app-section="Sender" i],[data-testid="sender" i],address,time,[datetime]').some(e=>
            display(e) && !withinContent(e) && !!(e.compareDocumentPosition(body)&Node.DOCUMENT_POSITION_FOLLOWING));
        const hasFiles=ownedShell && (lists(shell).length || all(shell,'[aria-label],[title],small,span').some(e=>
            !withinContent(e) && display(e) && (fileHint(e) || !e.childElementCount && sizeLine(e.textContent))));
        const separateMember=ownedShell && (expandLabel(shell) || tools.some(expandLabel) ||
            firstEnvelope && nextEnvelope && !sameEnvelope && nextEnvelope.hasAttribute('aria-posinset') &&
            firstEnvelope.getAttribute('aria-posinset')!==nextEnvelope.getAttribute('aria-posinset'));
        const ownMain=previous.parts.some(p=>cardHeader(previous.area,p));
        const siblingHeader=!ownMain && declaredSingle && !previous.parts.some(quotedPart) ?
            singleHeaderArea(previous.parts[0],[...previous.parts,...g.parts],scope):null;
        let reason="unida";
        if(!sameRegion) reason="otro-panel";
        else if(conflictingId) reason="id-de-mensaje-distinto";
        else if(ownStart || ownSender || separateHeader || separateMember) reason="cabecera-o-miembro-propio";
        else if(!ownMain && !siblingHeader) reason="falta-cabecera-principal";
        else if(hasFiles) reason="adjuntos-en-sección";
        else if(!sameEnvelope && !declaredSingle && tools.some(b=>replyAction.test(label(b)) || b.getAttribute('aria-expanded')==='false')) reason="acciones-sin-vínculo";
        if(reason==="unida") {
            if(siblingHeader) {previous.headerArea=siblingHeader;sharedHeaders++;}
            previous.parts.push(...g.parts);joined++;
        }
        else merged.push(g);
        quoteReason=reason;
    }
    groups=merged;
    if(scope && !preview) {
        const controls=all(scope,'[aria-expanded="false"]').filter(e=>display(e) && !withinContent(e) &&
            !e.closest('[data-correo-lista]') && (expandLabel(e) || (e.matches(native) && (messageItemId(e) || e.hasAttribute('aria-controls')))));
        for(const ctl of controls) {
            const card=ctl.closest(native) || (ctl.hasAttribute('aria-controls') ? ctl : null);
            if(!card || groups.some(g=>g.area===card && g.parts.length)) continue;
            if(!groups.some(g=>g.area===card)) groups.push({area:card,parts:[],trigger:ctl});
        }
    }
    const key=g=>{
        if(!g.area) return "";
        const id=messageItemId(g.area);
        if(id) return "correo="+id;
        const reference=(g.trigger || g.area).getAttribute('aria-controls');
        if(g.area.id) return "tarjeta="+g.area.id;
        if(reference) return "control="+reference;
        const header=cardHeader(g.area,g.parts[0]);
        return header?"cabecera="+JSON.stringify([lower(header.sender),header.date]):"";
    };
    let split=0;
    for(const g of groups) {
        g.key=key(g);
        // Separate semantic bodies may be sections of an explicitly quoted message.
        // An unlabelled second body never certifies the whole card.
        g.ambiguous=g.parts.length>1 && !g.parts.slice(1).every(quotedPart);
        if(g.ambiguous && ownedBodySections(g,declaredSingle)) {g.ambiguous=false;split+=g.parts.length-1;}
    }
    if(groups.length===1 && !groups[0].headerArea && groups[0].parts.length && !cardHeader(groups[0].area,groups[0].parts[0]) &&
        declaredSingle && !groups[0].ambiguous) {
        const g=groups[0];g.headerArea=singleHeaderArea(g.parts[0],g.parts,scope);
        if(g.headerArea) sharedHeaders++;
    }
    layoutCache={groups,scope,joined,quoteReason,split,sharedHeaders,announced:totals};
    if(nativeProof && activeRow && !paneMember) {
        const bound=nativeHeaderCandidate(layoutCache,nativeProof.token);
        if(bound && lower(bound.title)===lower(nativeProof.title)) {
            layoutCache.groups=[{area:scope,parts:bound.parts,key:"",ambiguous:false,verified:true}];
            layoutCache.joined=bound.parts.length-1;
            layoutCache.quoteReason="cabecera-oficial";
        }
    }
    return layoutCache;
}

// The single-message count, selected row, native subject and unchanged body nodes bind the
// official dialog to this message. A signature or a sender in a quoted document supplies no evidence.
function nativeHeaderCandidate(layout,token,begin=false) {
    if(!/^[a-f0-9]{32}$/.test(token) || preview || paneMember || editor) return null;
    const {scope,groups}=layout;
    if(!scope?.matches(mailRegion) || layout.announced.size!==1 || !layout.announced.has(1) ||
        layout.quoteReason!=="falta-cabecera-principal" || groups.length<2 ||
        groups.some(g=>g.trigger || g.ambiguous || !g.parts.length) || !groups.slice(1).every(g=>g.parts.every(quotedPart))) return null;
    const parts=groups.flatMap(g=>g.parts);
    if(quotedPart(parts[0]) || parts.length!==bodies.length || !parts.every(p=>scope.contains(p)) ||
        scope.closest('[aria-busy="true"]') || all(scope,'[aria-busy="true"],[role="progressbar"]').some(display)) return null;
    const matches=(activeRow?.titles || []).map(lower);
    const headings=all(scope,subjectSelector).filter(h=>display(h) && !withinContent(h) && !h.closest('button,[role="button"],[role="toolbar"]') && matches.includes(lower(titleOf(h))));
    if(headings.length!==1) return null;
    const title=titleOf(headings[0]), binding=scope.correoDiarioHeaderBinding;
    if(!begin && (!binding || binding.token!==token || !binding.row.isConnected || binding.heading!==headings[0] ||
        binding.title!==title || binding.path!==location.pathname || !binding.row.closest('[data-correo-lista]') ||
        binding.parts.length!==parts.length || !parts.every((e,i)=>e===binding.parts[i] && e.innerText===binding.text[i]))) return null;
    return {scope,title,heading:headings[0],parts};
}
function selectedCard() {
    const {groups}=readingLayout();
    if(paneMember) return groups.find(g=>g.key===paneMember) || null;
    if(groups.length===1) return groups[0];
    if(activeRow?.itemId && (activeRow.child || !activeRow.conversation))
        return groups.find(g=>messageItemId(g.area)===activeRow.itemId) || null;
    return null;
}
function visibleMemberPlan(facts={}) {
    facts.reason="una-tarjeta";
    const {groups,scope}=readingLayout();
    if(groups.length<2) return null;
    if(!scope) {facts.reason="sin-panel-común";return null;}
    if(groups.some(g=>g.ambiguous)) {facts.reason="cuerpos-sin-atribuir";return null;}
    if(groups.some(g=>!g.key)) {facts.reason="tarjeta-sin-identidad";return null;}
    if(new Set(groups.map(g=>g.key)).size!==groups.length) {facts.reason="identidades-repetidas";return null;}
    facts.reason="carga-en-curso";
    if(groups.some(g=>!scope.contains(g.area)) || scope.closest('[aria-busy="true"]') ||
        all(scope,'[aria-busy="true"],[role="progressbar"]').some(display)) return null;
    const {total,list,explicit}=memberCounts(groups,scope);
    facts.expected=total.size===1?[...total][0]:total.size>1?-1:0;
    facts.reason="cantidad-distinta";
    if(total.size) { if(total.size!==1 || !total.has(groups.length)) return null; }
    else {
        facts.reason="lista-sin-total-comprobable";
        const children=explicit?[...list.children].filter(e=>display(e) && !e.matches('hr,[role="separator"]')):[];
        const mounted=explicit && children.length===groups.length && children.every(c=>groups.filter(g=>c===g.area || c.contains(g.area)).length===1);
        if(!mounted ||
            list.scrollHeight>list.clientHeight+2 || groups.some(g=>getComputedStyle(g.area).position==='absolute') ||
            buttons(scope).some(b=>/^(?:cargar más|mostrar más mensajes|load more|show more messages)/i.test(label(b)))) return null;
    }
    facts.reason="completo";
    return groups.slice().sort((a,b)=>a.area.compareDocumentPosition(b.area)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1).map(g=>g.key);
}

function paneReport() {
    const layout=readingLayout(), groups=layout.groups;
    const hasHeader=g=>g.parts.length>0 && !!cardHeader(g.area,g.parts[0]);
    const choice=selectedCard();
    const v=choice?.parts.length && !choice.ambiguous?cardView(choice):null;
    const meta=v?outlookControls():null;
    const facts={},plan=visibleMemberPlan(facts);
    const total=new Set([...layout.announced,...memberCounts(groups,layout.scope).total]);
    // Structural evidence only. Values are fixed vocabulary and small counts, never labels or IDs.
    const shape=groups.slice(0,6).map(g=>{
        const primary=g.parts[0],place=g.area?.matches('article,[role="article"]')?'artículo':
            g.area?.matches('[role="listitem"]')?'elemento':g.area?'zona':'sin zona';
        const nodes=g.parts.map(b=>quotedPart(b)?'cita':'texto').slice(0,5).join('+') || 'cerrada';
        const other=primary && layout.scope && cardHeader(layout.scope,primary) && !cardHeader(g.area,primary);
        return place+'('+nodes+', '+(hasHeader(g)?'cabecera dentro':other?'cabecera fuera':'sin cabecera')+')';
    }).join(' / ');
    // Anonymous ordered tree of the actual reading controls. Never serialize HTML, free text,
    // data attributes, URLs or accessible names. A repeated test case can recreate these relationships.
    const structure=layout.scope?controlStructure(layout.scope):'';
    const printable=printControls();
    const subjects=activeRow?.changed?activeRow.snapshotSubjects:activeRow?.titles;
    const printTitle=printable && subjects?.length?printSubject(printable,subjects):null;
    return {structure,shape,printMenus:printable?.items.length || 0,printSubject:subjects?.length?(printTitle?'reconocido':'sin coincidencia'):'sin selección de referencia',
        sharedHeaders:layout.sharedHeaders,bodies:bodies.length,documents:all(document,'[role="document"]').filter(painted).length,
        sections:layout.split,inactive:mountedBodies.length-bodies.length,joined:layout.joined,quoteReason:layout.quoteReason,nativeIds:groups.filter(g=>messageItemId(g.area)).length,groups:groups.length,ownHeaders:groups.filter(hasHeader).length,withIds:groups.filter(g=>!!g.key).length,
        quoted:bodies.filter(quotedPart).length,closed:groups.filter(g=>g.trigger).length,expected:facts.expected ?? (total.size===1?[...total][0]:0),reason:facts.reason,
        scope:!!layout.scope,plan:!!plan,recipient:!!meta?.recipientMarker,
        senderControls:meta?.senderControls || 0,nativeSenders:meta?.explicitSenders || 0,address:!!meta?.sender,
        date:!!meta?.dates?.length};
}

function controlStructure(scope) {
    const types=new Map(), chain=new Set([scope]);
    function record(el,type) {
        if(types.size>=45 || types.has(el)) return;
        types.set(el,type);
        for(let p=el;p && scope.contains(p);p=p.parentElement) chain.add(p);
    }
    for(const b of bodies.filter(e=>scope.contains(e))) record(b,quotedPart(b)?'cita':'cuerpo');
    for(const h of all(scope,subjectSelector+','+heading3).filter(e=>display(e) && !withinContent(e))) record(h,'título');
    for(const c of buttons(scope)) {
        const name=label(c);
        if(replyAction.test(name)) record(c,/^(?:reenviar|forward)/i.test(name)?'reenviar':'responder');
        else if(/^(?:…|\.\.\.|más|more)/i.test(name) || c.querySelector('[data-icon-name^="More" i]')) record(c,'opciones');
        else if(c.hasAttribute('aria-haspopup') || c.hasAttribute('aria-expanded')) record(c,'desplegable');
        else if(!name) record(c,'sin-etiqueta');
    }
    for(const f of all(scope,'time,[datetime],[data-app-section="Sender" i],address').filter(e=>display(e) && !withinContent(e))) record(f,f.matches('time,[datetime]')?'fecha':'remitente');
    const roles=new Set(['button','toolbar','group','list','listitem','heading','document','article','region']);
    const tags=new Set(['main','article','header','section','span','div','button','h1','h2','h3','time']);
    function show(node) {
        const kind=types.get(node);
        if(kind==='cita' || kind==='cuerpo') return kind;
        const children=[...node.children].filter(e=>chain.has(e)).map(show);
        const role=node.getAttribute('role');
        const name=roles.has(role)?role:tags.has(node.localName)?node.localName:'otro';
        if(!kind && name==='div' && children.length===1) return children[0];
        return name+(kind?'='+kind:'')+(children.length?'('+children.join(',')+')':'');
    }
    return show(scope).slice(0,1300);
}
