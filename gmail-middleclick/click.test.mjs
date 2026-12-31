import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('./gmail-middleclick.user.js', import.meta.url), 'utf8');

function row(id) {
  return {
    closest(selector) { return selector.includes('tr.zA') ? this : null; },
    matches: () => true,
    querySelector: () => null,
    getAttribute: () => 'thread-f:' + id,
  };
}

for (const manager of ['GM_openInTab', 'GM.openInTab']) {
  test(manager + ' focuses only Shift+middle-clicked threads', () => {
    const listeners = {};
    const opened = [];
    const openInTab = (url, { active }) => opened.push([url, active]);
    runInNewContext(script, {
      document: { addEventListener: (type, fn) => { listeners[type] = fn; } },
      location: { pathname: '/mail/u/1/', hash: '#inbox' },
      ...(manager === 'GM_openInTab' ? { GM_openInTab: openInTab } : { GM: { openInTab } }),
    });

    function fire(type, target, shiftKey) {
      listeners[type]({ button: 1, target, shiftKey, preventDefault() {}, stopPropagation() {} });
    }

    const thread = row('123');
    for (const [down, up] of [[false, false], [true, false], [false, true], [true, true]]) {
      fire('mousedown', thread, down);
      fire('auxclick', thread, up);
      assert.deepEqual(opened.pop(), ['https://mail.google.com/mail/u/1/#inbox/123', down || up]);
    }

    fire('mousedown', thread, true);
    fire('auxclick', row('456'), false);
    assert.deepEqual(opened.pop(), ['https://mail.google.com/mail/u/1/#inbox/456', false]);

    const link = { closest: () => link, protocol: 'https:', href: 'https://example.org/' };
    fire('mousedown', link, true);
    fire('auxclick', link, true);
    assert.deepEqual(opened.pop(), [link.href, false]);
    assert.equal(opened.length, 0);
  });
}
