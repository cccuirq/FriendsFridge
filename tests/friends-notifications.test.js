import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

test('Friends dot combines invitations and messages', async () => {
  const element = () => ({ hidden: true, attributes: {}, setAttribute(key, value) { this.attributes[key] = value; }, removeAttribute(key) { delete this.attributes[key]; } });
  const summary = element(), invite = element(), link = element(), peer = element();
  peer.dataset = { unreadPeer: 'bob' };
  const context = {
    document: { querySelectorAll: (selector) => selector === '[data-unread-summary]' ? [summary] : [peer] },
    $: (selector) => selector === '#invite-dot' ? invite : link,
  };
  runInNewContext(`
    let unreadPeers = new Set(), pendingInvites = false;
    ${source.slice(source.indexOf('function renderUnread()'), source.indexOf('async function loadUnread()'))}
    globalThis.controls = { renderInvites, unread(value) { unreadPeers = new Set(value); renderUnread(); } };
  `, context);
  const controls = context.controls;
  controls.renderInvites(true);
  assert.equal(summary.hidden, false);
  assert.equal(invite.hidden, false);
  assert.equal(peer.hidden, true);
  assert.match(summary.attributes['aria-label'], /Pending friend invitations/);
  controls.unread(['bob']);
  controls.renderInvites(false);
  assert.equal(summary.hidden, false);
  assert.equal(invite.hidden, true);
  assert.equal(peer.hidden, false);
  controls.unread([]);
  assert.equal(summary.hidden, true);
});
