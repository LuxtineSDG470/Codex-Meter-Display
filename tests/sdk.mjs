import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const req=createRequire(import.meta.url);
const {default:deck,SingletonAction,action}=await import('@elgato/streamdeck');
let registered=false;
const original=globalThis.setInterval;
try {
 globalThis.setInterval=()=>0;
 req('./plugin.js').start({actions:{registerAction(instance){
  assert.equal(instance.manifestId,req('./manifest.json').Actions[0].UUID);
  deck.actions.registerAction(instance);
  registered=true;
 }},connect(){assert.ok(registered)}},SingletonAction,action);
 assert.ok(registered);
 console.log('SDK registration passed.');
} finally {globalThis.setInterval=original}

