// Bind a menu to the tile or sender which opened it. Never follow a link in the message.
function outlookControls() {
    if(!/^[a-f0-9]{32}$/.test(arg.token)) return fail("control-cambiado");
    const token=arg.token, mark='data-cd-disparador', old='data-cd-control-previo', emptyMenu='data-cd-menu-vacio';
    const tagged=a=>'['+a+'="'+token+'"]';
    const actionSelector='button,a[href],[role="menuitem"],[role="button"],[role="option"],[tabindex]';
    const nativePopup='[role="menu"],[role="listbox"],[role="dialog"],[role="tooltip"],[data-is-focus-trap-zone],[data-popper-placement],.ms-Callout,.fui-PopoverSurface,[data-lpc-card],.ms-Layer,iframe[title],iframe[aria-label]';
    const unique=nodes=>nodes.length===1 ? nodes[0] : null;
    const outer=nodes=>nodes.filter(e=>!nodes.some(p=>p!==e && p.contains(e)));
    const trusted=e=>display(e) && !withinContent(e) && !e.closest('[data-correo-lista],nav,[role="navigation"]');
    const enabled=e=>!e.closest('[aria-disabled="true"],[disabled]');
    const words=e=>[accessibleName(e),clean(e.getAttribute('title')),clean(e.innerText)].filter(Boolean);
    function download(e) {
        return [commandLabel(e),...words(e)].some(t=>/^(?:descargar|download)(?: (?:una copia|a copy|archivo(?: adjunto)?|attachment|file))?$/i.test(t) ||
            !!arg.name && [lower('Descargar '+arg.name),lower('Download '+arg.name)].includes(lower(t)));
    }
    function choices(root) {
        const nodes=outer(all(root,actionSelector).filter(e=>trusted(e) && download(e)));
        for(const leaf of all(root,'span,div').filter(e=>!e.childElementCount && trusted(e) && download(e)))
            if(!nodes.some(e=>e.contains(leaf))) nodes.push(leaf);
        return nodes;
    }
    function linked(trigger,popup) {
        return ['aria-controls','aria-owns'].some(a=>(trigger.getAttribute(a)||'').split(/\s+/).some(id=>{
            const p=document.getElementById(id);return p && (p===popup || p.contains(popup));
        }));
    }
    if(operation==="control-clear") {
        for(const a of [mark,old,emptyMenu]) for(const el of all(document,tagged(a))) el.removeAttribute(a);
        return true;
    }
    if(operation==="file-menu-visible") {
        const e=document.querySelector(tagged(mark));return !!e && e.getAttribute('aria-expanded')==='true';
    }
    if(operation==="file-start" || operation==="file-action") {
        const v=paneMember?.startsWith('imprimir:')?printView():view();if(!v || arg.dialog && !preview) return fail("cambio-mensaje");
        const card=resolveTile(attachmentCards(v));
        if(!card || mailCard(card)) return fail("cambio-adjunto");
        if(operation==="file-start") {
            const direct=unique(choices(card).filter(enabled));
            if(direct) return {mode:"direct",element:direct};
            const ctl=menus(card);
            if(!ctl && thumbnailLabel(card)) return {mode:"thumbnail",element:card};
            if(!ctl) return fail("acciones-adjunto");
            for(const e of choices(document)) e.setAttribute(old,token);
            ctl.setAttribute(mark,token);
            return {mode:"menu",element:ctl};
        }
        const trigger=card.querySelector(tagged(mark));
        if(!trigger) return fail("cambio-adjunto");
        const fresh=choices(document).filter(e=>e.getAttribute(old)!==token && !e.closest(tagged(old)));
        function fileMenuFor(e) {
            if(card.contains(e) || linked(trigger,e)) return true;
            // Outlook portals can render the four commands without menuitem roles.
            // Require an opened native menu or the surrounding attachment commands.
            for(let p=e.parentElement;p && p!==document.body;p=p.parentElement) {
                if(p.contains(v.body) || p.contains(trigger) || p.matches('main,[data-correo-lista]')) break;
                if(p.matches('[role="menu"]')) return true;
                const names=lines(p);
                if(names.length<=22 && names.some(t=>/^(?:vista previa|preview)$/i.test(t)) &&
                    names.some(t=>/^(?:copiar|copy|guardar en onedrive|save to onedrive)\b/i.test(t))) return true;
            }
            return false;
        }
        const options=fresh.filter(fileMenuFor);
        if(options.length>1) return fail("descarga-ambigua");
        if(options.length===1 && !enabled(options[0])) return fail("descarga-bloqueada");
        return options[0] || null;
    }
    if(operation.startsWith("details-")) {
        const detailName=/^(?:(?:(?:ver|mostrar)(?: los)? )?detalles (?:del? (?:mensaje|correo(?: electrónico)?))|(?:(?:view|show) (?:the )?)?message details|encabezados (?:de internet|del mensaje)|internet headers)$/i;
        const readScope=readingLayout().scope;
        const ownPopup=(e,trigger)=>{
            if(!trusted(e) || e.getAttribute(old)===token) return false;
            const menu=e.closest('[role="menu"],.ms-Callout,.fui-MenuPopover,.fui-MenuList,[data-popper-placement]');
            return menu ? menu.getAttribute(old)!==token || menu.getAttribute(emptyMenu)===token || linked(trigger,menu) : linked(trigger,e) || e.matches('[role="menuitem"]') && !e.closest(tagged(old));
        };
        const detailPanel=()=>{
            const selectors='[role="dialog"],[role="alertdialog"],dialog[open],[aria-modal="true"],[role="region"][aria-label],[role="region"][aria-labelledby],.ms-Dialog-main,.fui-DialogSurface';
            const matching=all(document,selectors).filter(p=>trusted(p) && p.getAttribute(old)!==token &&
                (detailName.test(accessibleName(p)) || all(p,'h1,h2,h3,[role="heading"],[data-automation-id="dialogTitle"]').some(e=>display(e) && detailName.test(clean(e.innerText)))));
            return unique(matching.filter(p=>!matching.some(child=>child!==p && p.contains(child))));
        };
        if(operation==="details-start") {
            const v=view(), layout=readingLayout();
            // A quoted body may be a sibling of the main body. Its own toolbar is never used.
            const proof=arg.proof && nativeHeaderCandidate(layout, arg.proof);
            const scope=proof?.scope || v?.headerArea || v?.card || (v && normalCard(v.body)) || v?.area;
            if(!scope) return null;
            const tiles=v?attachmentCards(v)||[]:[];
            const blocked=b=>b.closest('[data-correo-lista],[role="listbox"],[role="menubar"],[data-attachment-id],[data-attachmentid]') ||
                tiles.some(tile=>tile.contains(b));
            const more=b=>words(b).some(t=>/^(?:más (?:acciones|opciones|comandos)|more (?:message )?(?:actions|options)|otras acciones|menú del mensaje|message menu)(?:$|\s*\(| (?:para|de|del|for|on|of) )/i.test(t)) ||
                ['…','...','más','more'].includes(lower(label(b))) ||
                /^(?:más opciones del mensaje|más acciones del mensaje|message (?:actions|options))$/i.test(clean(b.getAttribute('aria-describedby')?.split(/\s+/).map(id=>document.getElementById(id)?.textContent||'').join(' '))) ||
                /^(?:MoreHorizontal|MoreOptions|MoreActions|Ellipsis)/i.test(b.getAttribute('data-automation-id')||'') ||
                !!b.querySelector('[data-icon-name^="More" i],svg[class*="MoreHorizontal" i],[data-icon-name="Ellipsis" i],[data-icon-name="MoreVertical" i]');
            // Outlook's reply strip can be a set of plain divs. Use the nearest strip with
            // both Reply and Forward. Ignore similarly named controls in the outer ribbon or the message.
            const contextual=root=>{
                const bs=buttons(root), candidates=bs.filter(b=>!blocked(b) && more(b));
                return candidates.filter(b=>{
                    for(let a=b.parentElement;a && root.contains(a);a=a.parentElement) {
                        if(bodies.some(body=>a.contains(body)) || a.querySelector('[data-correo-lista],nav,[role="menubar"]')) break;
                        const names=all(a,'button,[role="button"],[role="menuitem"]').filter(trusted).map(commandLabel);
                        if(names.some(t=>/^(?:responder|reply)(?:$|\s*\()/i.test(t)) && names.some(t=>/^(?:reenviar|forward)(?:$|\s*\()/i.test(t))) return true;
                    }
                    return false;
                });
            };
            let candidates=contextual(scope);
            const allowPane=readScope && !paneMember && (proof || layout.groups.length===1) && readScope!==scope;
            if(!candidates.length && allowPane) candidates=contextual(readScope);
            // Existing Outlook layouts put a named message menu before the body even without reply buttons.
            if(!candidates.length && v && !proof) candidates=buttons(scope).filter(b=>!blocked(b) && more(b) &&
                (!!(b.compareDocumentPosition(v.body)&Node.DOCUMENT_POSITION_FOLLOWING) || b.closest('[role="toolbar"],[role="group"],header') &&
                buttons(b.closest('[role="toolbar"],[role="group"],header')).some(c=>replyAction.test(label(c)))));
            const button=unique(candidates);
            if(!button) return null;
            // A visible but empty menu host is reused by some Outlook layouts. A newly
            // inserted item may belong to this click while an item visible beforehand cannot.
            for(const m of all(document,'[role="menu"],.fui-MenuPopover,.fui-MenuList,.ms-Callout,[data-popper-placement]').filter(trusted))
                if(!all(m,actionSelector).some(trusted)) m.setAttribute(emptyMenu,token);
            for(const e of all(document,nativePopup+',.fui-MenuPopover,[role="menuitem"],[role="region"][aria-label],[role="region"][aria-labelledby],[aria-modal="true"],dialog[open]').filter(trusted)) e.setAttribute(old,token);
            button.setAttribute(mark,token);return button;
        }
        if(operation==="details-action") {
            const trigger=document.querySelector(tagged(mark)); if(!trigger) return null;
            const isView=e=>words(e).some(t=>/^(?:ver|vista|view)$/i.test(t));
            const isDetails=e=>words(e).some(t=>detailName.test(t));
            const items=outer(all(document,actionSelector).filter(e=>ownPopup(e,trigger) && enabled(e) && (isDetails(e) || !arg.submenu && isView(e))));
            const direct=unique(items.filter(isDetails));
            if(direct) return {kind:"details",element:direct};
            return items.length===1 && isView(items[0])?{kind:"submenu",element:items[0]}:null;
        }
        const panel=detailPanel();if(!panel) return null;
        if(operation==="details-close") return named(buttons(panel),/^(?:cerrar|aceptar|close|ok)$/i);
        const blocks=all(panel,'textarea,pre,[role="textbox"]').filter(display).map(e=>e.value || e.innerText);
        if(!blocks.length) blocks.push(panel.innerText);
        for(const block of blocks) {
            const fields=String(block).replace(/\r\n?/g,'\n').replace(/\n[ \t]+/g,' ');
            function field(re) {
                const hits=[...fields.matchAll(re)];return hits.length===1?clean(hits[0][1]):hits.length===0?'':null;
            }
            // Return only these displayed header fields. Received, routing and authentication data stay in the dialog.
            const sender=field(/^(?:From|De):[ \t]*(.+)$/gmi),date=field(/^(?:Date|Fecha):[ \t]*(.+)$/gmi);
            const subject=field(/^(?:Subject|Asunto):[ \t]*(.*)$/gmi),to=field(/^(?:To|Para):[ \t]*(.+)$/gmi),cc=field(/^Cc:[ \t]*(.+)$/gmi);
            if(sender && date!==null && subject!==null) return {sender,date,subject,to:to||'',cc:cc||''};
        }
        return null;
    }
    const email=txt=>[...new Set((txt||'').match(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+/ig)||[])];
    if(operation==="sender-value" || operation==="sender-close" || operation==="sender-probe") {
        const trigger=document.querySelector(tagged(mark));if(!trigger) return null;
        const person=lower(arg.person), identity=p=>[accessibleName(p),p.title,...all(p,'h1,h2,h3,[role="heading"]').filter(trusted).map(e=>e.innerText)]
            .some(t=>person && lower(t).includes(person));
        const outsideMail=p=>!p.matches('body,html,main,[role="main"]') && !bodies.some(b=>p.contains(b)) && !p.querySelector('[data-correo-lista],nav,[role="tree"]');
        const related=['aria-controls','aria-owns','aria-describedby'].flatMap(k=>(trigger.getAttribute(k)||'').split(/\s+/))
            .map(id=>id && document.getElementById(id)).filter(p=>p && trusted(p) && outsideMail(p) && p!==trigger && !p.contains(trigger));
        const frameLabel=p=>/(?:ficha|tarjeta) (?:de |del )?(?:perfil|contacto)|(?:profile|contact|persona) card/i.test([accessibleName(p),p.title].join(' '));
        const fresh=all(document,nativePopup).filter(p=>trusted(p) && outsideMail(p) && p.getAttribute(old)!==token && !p.contains(trigger) &&
            (linked(trigger,p) || identity(p) || trigger.id && (p.getAttribute('aria-labelledby')||'').split(/\s+/).includes(trigger.id)));
        const outermost=outer(related.length?related:fresh);
        const p=unique(outermost);
        if(!p) return operation==="sender-probe"?{card:false,frames:0,readable:0,shadows:0,fields:0}:null;
        if(operation==="sender-close") return named(buttons(p),/^(?:cerrar(?: tarjeta(?: de perfil)?)?|close(?: profile card)?)$/i);
        const roots=[p],frames=[p,...all(p,'iframe')].filter(e=>e.matches('iframe') && trusted(e) && frameLabel(e));
        let readable=0,shadows=0;
        // Read only the rendered, associated card. A separate origin stays under Edge's normal origin policy.
        for(const frame of frames) {
            let doc;try {doc=frame.contentDocument;} catch {continue;}
            if(doc?.body) {roots.push(doc.body);readable++;}
        }
        const visible=e=>{
            if(!e.getClientRects().length || e.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
            if(e.ownerDocument===document && withinContent(e)) return false;
            return e.ownerDocument.defaultView?.getComputedStyle(e).visibility!=='hidden';
        };
        for(let i=0;i<roots.length && roots.length<10;i++) {
            const host=roots[i];
            for(const e of [host,...all(host,'*')]) if(e.nodeType===1 && e.shadowRoot && visible(e) && !roots.includes(e.shadowRoot) && roots.length<10) {
                roots.push(e.shadowRoot);shadows++;
            }
        }
        const els=selector=>[...new Set(roots.flatMap(r=>all(r,selector)))].filter(visible);
        const own=new Set(),contactField=/^(?:(?:copiar|copy) (?:la |the )?)?(?:(?:dirección de )?correo(?: electrónico)?|e-?mail(?: address)?)(?:\s*(?:[:·]|$)|\s+(?=[^\s]+@))/i;
        const relatedPeople=e=>e.closest('[data-app-section="RelatedPeople" i],[data-app-section="Manager" i],[aria-label="Organization" i],[aria-label="Organización" i]');
        const add=(set,values)=>{for(const v of values) for(const address of email(v)) set.add(address.toLowerCase());};
        let fieldCount=0;
        for(const field of els('[aria-label],[title],dt,th,label,span,div')) {
            if(relatedPeople(field)) continue;
            const descriptions=[accessibleName(field),field.title,!field.childElementCount?clean(field.innerText):''].filter(Boolean);
            const labels=descriptions.filter(t=>contactField.test(t));
            if(!labels.length) continue;
            fieldCount++;add(own,labels);
            if(labels.some(t=>email(t).length)) continue;
            const direct=field.getAttribute('href');
            if(direct && /^mailto:/i.test(direct)) {add(own,[direct.split('?')[0]]);continue;}
            const candidates=[field,field.nextElementSibling];
            if(!field.nextElementSibling && field.parentElement?.childElementCount===1) candidates.push(field.parentElement.nextElementSibling);
            for(const value of candidates) if(value && value!==p && roots.some(r=>r.contains(value)) && visible(value) && !relatedPeople(value)) {
                const text=clean(value.innerText);
                if(text.length>230) continue;
                add(own,[text,value.title,value.getAttribute('aria-label'),value.getAttribute('href')?.split('?')[0]]);
            }
        }
        if(operation==="sender-probe") return {card:true,frames:frames.length,readable,shadows,fields:fieldCount};
        if(own.size) return own.size===1?[...own][0]:null;
        const addrs=new Set();
        for(const e of els('a[href^="mailto:" i],[aria-label],[title]')) if(!relatedPeople(e))
            add(addrs,[e.getAttribute('href')?.split('?')[0],e.getAttribute('aria-label'),e.title]);
        if(!addrs.size) for(const r of roots) add(addrs,[r.innerText]);
        return addrs.size===1?[...addrs][0]:null;
    }
    const v=view();if(!v) return null;
    const area=v.headerArea || normalCard(v.body) || v.card || v.area;
    const tiles=attachmentCards(v) || [];
    const before=e=>trusted(e) && !e.contains(v.body) && !!(e.compareDocumentPosition(v.body)&Node.DOCUMENT_POSITION_FOLLOWING) &&
        !tiles.some(c=>c.contains(e)) && !e.closest('[role="toolbar"],[role="listbox"],[role="menu"]');
    const fields=all(area,'span,div,button,a,time,address,h3,[role="heading"],[datetime]').filter(before);
    const recipientNode=fields.find(e=>!e.childElementCount && /^(?:para|to|cc)\s*:/i.test(clean(e.innerText))) ||
        fields.find(e=>/^(?:para|to|cc)\s*:/i.test(clean(e.innerText)) && (!e.childElementCount || clean(e.innerText).length<100));
    const explicit=fields.filter(e=>e.matches('[data-app-section="Sender" i],[data-testid="sender" i]') ||
        /^(?:de|from|remitente|sender)\s*:/i.test(accessibleName(e) || (!e.childElementCount?clean(e.innerText):'')));
    const inSender=e=>explicit.some(s=>s===e || s.contains(e)) ||
        (recipientNode && !!(e.compareDocumentPosition(recipientNode)&Node.DOCUMENT_POSITION_FOLLOWING) && !e.contains(recipientNode));
    const senders=fields.filter(e=>inSender(e) && !e.closest(subjectSelector) && !e.querySelector(subjectSelector) &&
        !e.closest('[data-app-section="Recipients" i]') && !e.contains(recipientNode));
    const names=e=>[accessibleName(e),e.getAttribute('title'),e.matches('a[href^="mailto:" i]')?e.getAttribute('href').split('?')[0]:'',!e.childElementCount?e.innerText:''].filter(Boolean).join(' ');
    const addresses=new Set(senders.flatMap(e=>email(names(e))).map(s=>s.toLowerCase()));
    const dateText=t=>/\d{1,2}:\d{2}/.test(t) && /\d{4}/.test(t) && (/\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/.test(t) || /\d{1,2}\s+(?:de\s+)?[a-záéíóú.]{3,}\s+(?:de\s+)?\d{4}/i.test(t));
    const dated=fields.filter(e=>e.matches('time,[datetime]') || !e.childElementCount)
        .flatMap(e=>[e.getAttribute('datetime'),e.getAttribute('title'),e.getAttribute('aria-label'),e.innerText].map(clean))
        .filter(t=>t.length<110 && dateText(t) && !/seguimiento|completad|follow.up|completed/i.test(t));
    const dates=[...new Set(dated)];
    // Outlook can expose the person's name as a button or focusable persona before “Para”.
    // Only use a unique named control from the sender area, outside recipient and action controls.
    const personControl=e=>{
        const text=clean(e.innerText || e.title || accessibleName(e));
        return text.length>2 && text.length<200 && /\p{L}{2}/u.test(text) && !replyAction.test(text) &&
            !e.matches('a[href],time') && !e.closest('[role="toolbar"],[data-app-section="Recipients" i]') &&
            !/^(?:más acciones|more actions|resumir|summarize|para\s*:|cc\s*:|to\s*:)/i.test(text);
    };
    const personas=outer(senders.filter(e=>personControl(e) &&
        (e.matches('button,[role="button"],[data-lpc-hover-target-id],[data-lpc-hover-target],[aria-haspopup="dialog"]') ||
         e.matches('[tabindex]') && !e.matches('[tabindex="-1"]'))));
    const contact=senders.find(e=>e.matches('[aria-haspopup="dialog"],[data-app-section="Sender" i] [role="button"],[data-app-section="Sender" i] button') ||
        e.matches('button,[role="button"],[tabindex]') && /perfil|contacto|profile|contact card/i.test(accessibleName(e) || e.title)) ||
        unique(senders.filter(e=>e.matches('button,[role="button"]') && !e.closest('a[href]') && !e.querySelector('button,[role="button"]') && explicit.some(s=>s===e || s.contains(e)) && !replyAction.test(label(e)) && clean(e.innerText).length>2)) || unique(personas);
    const person=contact?clean(contact.innerText) || clean(contact.title) || accessibleName(contact):"";
    const linkedContact=!!contact && (person || contact.hasAttribute('aria-controls') || contact.hasAttribute('aria-owns')) ? contact : null;
    if(operation==="metadata" || operation==="probe-panel") return {senderControls:personas.length,recipientMarker:!!recipientNode,explicitSenders:explicit.length,language:document.documentElement.lang || "es",sender:addresses.size===1?[...addresses][0]:"",dates,person,canOpen:!!linkedContact};
    if(operation==="sender-details") {
        const controls=fields.filter(e=>enabled(e) && e.matches('button,[role="button"]') && e.getAttribute('aria-expanded')!=='true' &&
            words(e).some(t=>/^(?:mostrar|ver|expandir|show|view|expand) (?:más |los |el |more |the )?(?:detalles(?: (?:del (?:mensaje|remitente)|de los (?:destinatarios|participantes)))?|(?:message |sender |recipient )?details)$/i.test(t)));
        const b=unique(controls);
        if(b) b.setAttribute(mark,token);
        return b;
    }
    if(operation==="sender-details-value" || operation==="sender-details-close") {
        const b=document.querySelector(tagged(mark));
        if(!b || !area.contains(b)) return null;
        if(operation==="sender-details-close") return b.getAttribute('aria-expanded')==='true'?b:null;
        const related=b.getAttribute('aria-controls')?.split(/\s+/).map(id=>document.getElementById(id)).filter(e=>e && trusted(e)) || [];
        // Only the explicitly labelled From field is authoritative in a recipient disclosure.
        const sources=related.length?related:[area];
        const found=new Set();
        for(const panel of sources) {
            for(const label of all(panel,'dt,th,span,div,label').filter(e=>!e.childElementCount && trusted(e) && /^(?:de|from|remitente|sender)\s*:?$/i.test(clean(e.innerText)))) {
                let value=label.nextElementSibling;
                if(!value && label.parentElement?.childElementCount===1) value=label.parentElement.nextElementSibling;
                if(!value || !panel.contains(value) || !trusted(value) || /(?:^|\n)\s*(?:para|to|cc|asunto|subject)\s*:/i.test(value.innerText)) continue;
                for(const node of [value,...all(value,'a,span,[title],[aria-label]')].filter(trusted)) {
                    const data=[node.innerText,node.title,accessibleName(node),node.matches('a[href^="mailto:" i]')?node.getAttribute('href').split('?')[0]:''];
                    for(const addr of email(data.join(' '))) found.add(addr.toLowerCase());
                }
            }
        }
        return found.size===1?[...found][0]:null;
    }
    if(operation==="sender-open" && linkedContact && enabled(contact) && !contact.closest('a[href]') && person===arg.person) {
        for(const p of all(document,nativePopup).filter(trusted)) if(!linked(contact,p)) p.setAttribute(old,token);
        contact.setAttribute(mark,token); return contact;
    }
    return null;
}
