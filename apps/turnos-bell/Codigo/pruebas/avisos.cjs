'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');
const source = fs.readFileSync(path.join(__dirname, '../app/desktop.js'), 'utf8').replace('@VERSION@', '1.9.9');
const channel = 'https://raw.githubusercontent.com/xycel95/Apps/turnos-bell/apps/turnos-bell/actualizaciones/estable.txt';
const manifest = v => 'TurnosBell/1\nversion=' + v + '\nsize=32768\nsha256=' + 'a'.repeat(64) + '\n';
const ok = text => ({ok:true, text:async () => text});
const firstSession = '1234567890abcdef';
const nextSession = '1234567890abcdf0';

function open({store = new Map(), session = firstSession, online = true, body = manifest('1.10.0'), fetchReply, mode = 'escritorio'} = {}) {
  const requests = [], launches = [], messages = [];
  const handlers = {}, offer = {hidden:true, contains:() => false}, version = {}, dialog = {open:false};
  const action = {focus() {}};
  const nodes = {'#update-offer':offer, '#update-version':version, '#dialog':dialog, '#update-offer [data-do="install-update"]':action};
  const location = {protocol:'file:', hash:'#' + mode + '?ventana=' + session};
  let form;
  function closeModal() { if (form) form.isConnected = false; dialog.open = false; }
  function modal(title) { closeModal(); dialog.open = true; messages.push(title); return form = {isConnected:true}; }
  const context = vm.createContext({
    handlers, location, navigator:{onLine:online}, localStorage:{getItem:k => store.get(k) || null, setItem:(k,v) => store.set(k,v)},
    window:{addEventListener() {}}, document:{addEventListener() {}, querySelector:() => action, body:{append() {}},
      createElement:() => ({click() { launches.push(this.href); }, remove() {}})},
    $:selector => nodes[selector], closeModal, modal, message:modal, cleanModal:null, URLSearchParams, AbortController, crypto:require('node:crypto').webcrypto,
    setTimeout:(fn,ms) => ms === 7000 ? setTimeout(fn,ms) : 0, clearTimeout,
    fetch:async (url,options) => {requests.push(url); assert.equal(options.credentials,'omit'); return fetchReply ? fetchReply(options) : ok(body);}
  });
  const api = vm.runInContext(source + '\nUpdateUI;',context);
  return {api, handlers, requests, launches, messages, offer, version, dialog, closeModal, location};
}

test('la × se recuerda durante el arranque y el siguiente arranque comprueba de nuevo', async () => {
  const store = new Map();
  const app = open({store});
  await Promise.all([app.api.checkOnOpen(),app.api.checkOnOpen()]);
  assert.deepEqual(app.requests,[channel]);
  assert.equal(app.version.textContent,'1.10.0');
  assert.equal(app.offer.hidden,false);
  assert.deepEqual(app.messages,[]);
  assert.deepEqual(app.launches,[]);
  const visible = open({store});
  await visible.api.checkOnOpen();
  assert.equal(visible.offer.hidden,false);
  assert.deepEqual(visible.requests,[]);
  visible.handlers['dismiss-update']();
  const reopened = open({store});
  await reopened.api.checkOnOpen();
  assert.equal(reopened.offer.hidden,true);
  assert.deepEqual(reopened.requests,[]);
  const next = open({store,session:nextSession});
  await next.api.checkOnOpen();
  assert.deepEqual(next.requests,[channel]);
  assert.equal(next.offer.hidden,false);
});

test('solo Actualizar abre el manejador, tras la búsqueda automática o manual', async () => {
  const app = open();
  await app.api.checkOnOpen();
  app.handlers['dismiss-update']();
  app.handlers['install-update']();
  await app.handlers.update();
  assert.deepEqual(app.requests,[channel,channel]);
  assert.equal(app.offer.hidden,false);
  assert.deepEqual(app.launches,[]);
  app.handlers['install-update']();
  assert.equal(app.launches.length,1);
  assert.match(app.launches[0],/^xycel-turnosbell:\/\/actualizar\/[0-9a-f]{32}$/);
  assert.equal(app.offer.hidden,true);
  app.handlers['install-update']();
  assert.equal(app.launches.length,1);
});

test('sin red, versión igual o anterior, formato inválido y errores HTTP no se anuncia nada', async () => {
  for (const options of [{online:false}, {body:manifest('1.9.9')}, {body:manifest('1.8.10')},
    {body:manifest('1.10.00')}, {body:manifest('65536.0.0')}, {body:manifest('1.10.0')+'\n'},
    {body:manifest('1.10.0').replace('32768','41943041')}, {body:manifest('1.10.0').replace('sha256=a','sha256=G')},
    {fetchReply:async () => ({ok:false})}, {fetchReply:async () => {throw Error('NetworkError');}}]) {
    const app = open(options);
    await app.api.checkOnOpen();
    assert.equal(app.offer.hidden,true);
    assert.deepEqual(app.messages,[]);
    assert.deepEqual(app.launches,[]);
    assert.deepEqual(app.requests,options.online === false ? [] : [channel]);
  }
});

test('buscar mientras arranca comparte la petición y al cancelar no reaparece el aviso', async () => {
  let resolve;
  const app = open({fetchReply:() => new Promise(done => {resolve = done;})});
  const automatic = app.api.checkOnOpen(), manual = app.handlers.update();
  app.closeModal();
  resolve(ok(manifest('2.0.0')));
  await Promise.all([automatic,manual]);
  assert.deepEqual(app.requests,[channel]);
  assert.equal(app.dialog.open,false);
  assert.equal(app.offer.hidden,true);
  assert.deepEqual(app.launches,[]);
});

test('la confirmación de salida omite la consulta y volver al horario la comprueba una sola vez', async () => {
  const app = open({mode:'escritorio-salida'});
  await app.api.checkOnOpen();
  assert.deepEqual(app.requests,[]);
  app.location.hash = app.location.hash.replace('-salida','');
  await app.api.checkOnOpen();
  await app.api.checkOnOpen();
  assert.deepEqual(app.requests,[channel]);
  assert.equal(app.offer.hidden,false);
});
