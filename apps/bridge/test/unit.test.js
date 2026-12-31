import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createConfig } from '../src/config.js';
import { formatInboxLine } from '../src/features/game-inbox.js';
import { findIconInWorkshop, pickWikiFile } from '../src/features/icons.js';
import { parseLinkRequests } from '../src/features/link-requests.js';
import { findStatsFile } from '../src/features/stats.js';
import { readBalance, vaultFile, withdraw } from '../src/features/vault.js';
import { isSafeName } from '../src/lib/safe.js';

const BAD_NAMES = ['', '..', '../x', 'a/b', 'a\\b', 'a|b', 'a\nb', 'a\rb', 'a\0b', '.hidden', 'C:x', ' a', 'a ', null, undefined, 5];

test('unsafe names are refused, normal ones pass', () => {
  for (const name of BAD_NAMES) assert.equal(isSafeName(name), false, JSON.stringify(name));
  for (const name of ['alice', 'Alice_99', 'two words', 'Ñandú', 'Base.Axe']) assert.equal(isSafeName(name), true, name);
});

test('inbox lines cannot be split or injected', () => {
  assert.equal(formatInboxLine('ITEM', 'alice', 'Base.Axe,1'), 'ITEM|alice|Base.Axe,1\n');
  for (const name of BAD_NAMES) assert.throws(() => formatInboxLine('ITEM', name, 'x'));
  assert.throws(() => formatInboxLine('MONEY', 'alice', '1\nMONEY|bob|9999'));
  assert.throws(() => formatInboxLine('MONEY', 'alice', '1|2'));
  assert.throws(() => formatInboxLine('ADMIN', 'alice', '1'));
});

test('file lookups cannot leave their folder', () => {
  assert.throws(() => vaultFile('/vault', '../../etc/passwd'));
  assert.equal(findStatsFile('/stats', '../secret'), null);
  assert.equal(findIconInWorkshop('/workshop', '../x'), null);
});

test('link requests: format, newest code wins, unsafe users ignored', () => {
  const rows = parseLinkRequests([
    'ts=1;user=alice;steam=1;code=OLD111', 'ts=2;user=alice;steam=1;code=NEW222', 'garbage',
    'ts=3;user=../evil;steam=2;code=BAD333', '',
  ].join('\r\n'));
  assert.deepEqual(rows, [{ username: 'alice', link_code: 'NEW222' }]);
});

test('withdrawals keep the rest of the file and refuse bad prices', () => {
  const file = 'account_number=12\r\nprimary=100\r\nsecondary=7\r\n';
  assert.equal(readBalance(file), 100);
  assert.deepEqual(withdraw(file, 30), { newBalance: 70, content: 'account_number=12\r\nprimary=70\r\nsecondary=7\r\n' });
  assert.equal(withdraw(file, 0).newBalance, 100);
  assert.throws(() => withdraw(file, 101), /Insufficient funds/);
  for (const price of [-5, 1.5, NaN, '5', null]) assert.throws(() => withdraw(file, price), /Invalid price/);
  assert.throws(() => withdraw('nothing here', 1), /Invalid bank file/);
});

test('wiki matches prefer files named after the icon', () => {
  assert.equal(pickWikiFile(['File:Aitor Wire.png', 'File:Wire Model.png'], 'Wire'), 'File:Wire Model.png');
  assert.equal(pickWikiFile([], 'Wire'), null);
});

test('missing configuration is explained', () => {
  assert.throws(() => createConfig({}), /SUPABASE_URL is not set/);
});
