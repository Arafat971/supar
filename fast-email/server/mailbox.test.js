import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { ImapFlow } from 'imapflow';
import hoodiecrow from 'hoodiecrow-imap';
import { freeAddress, makeKey, plainName, readKey, recipients } from './addresses.js';
import { createMailbox } from './mailbox.js';
import { readSettings } from './settings.js';

const USER = 'fast.mailbox26@gmail.com';
const PASS = 'abcdefghijklmnop';
let server;
let imap;
let sender; // a second client, playing the part of Gmail's delivery
let clock = 0;
const open = [];
const now = () => Date.now() + clock;

function mailbox(options = {}) {
  const box = createMailbox({ user: USER, password: 'abcd efgh ijkl mnop', imap, now, ...options });
  open.push(box);
  return box;
}

async function deliver(address, { folder = 'INBOX', from = 'Shop <hi@shop.test>', to = address, body = 'code 482913', trace = true } = {}) {
  const raw = [
    ...(trace
      ? [
          'Delivered-To: fastmailbox26@gmail.com',
          'Received: by 2002:a05:6000:1 with SMTP id a1; Wed, 23 Dec 2026 10:00:00 -0800 (PST)',
          'Received: from mail.shop.test (mail.shop.test. [192.0.2.1])',
          '        by mx.google.com with ESMTPS id x1',
          `        for <${address}>`,
          '        (version=TLS1_3); Wed, 23 Dec 2026 10:00:00 -0800 (PST)',
        ]
      : []),
    `From: ${from}`,
    `To: ${to}`,
    'Subject: Your code',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary=b1',
    '',
    '--b1',
    'Content-Type: text/html; charset=utf-8',
    '',
    `<p>${body}</p>`,
    '--b1',
    'Content-Type: application/pdf; name=a.pdf',
    'Content-Disposition: attachment; filename=a.pdf',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from('PDFDATA').toString('base64'),
    '--b1--',
    '',
  ].join('\r\n');
  await sender.append(folder, raw, [], new Date(now()));
}

/** Skips the shared five-second wait by looking through a new server. */
const listFresh = async (key) => mailbox().list(key);
const code = (expected) => (err) => err.code === expected;

before(async () => {
  server = hoodiecrow({
    plugins: ['ID', 'SPECIAL-USE', 'NAMESPACE', 'UIDPLUS', 'MOVE', 'LITERALPLUS', 'UNSELECT', 'IDLE'],
    users: { [USER]: { password: PASS } },
    storage: {
      INBOX: { messages: [] },
      '': {
        separator: '/',
        folders: {
          '[Gmail]': {
            flags: ['\\Noselect'],
            folders: { Spam: { 'special-use': '\\Junk' }, Bin: { 'special-use': '\\Trash' } },
          },
        },
      },
    },
  });
  await new Promise((done) => server.listen(0, done));
  const port = server.server?.address().port ?? server.address().port;
  imap = { host: '127.0.0.1', port, secure: false, doSTARTTLS: false };
  sender = new ImapFlow({ ...imap, auth: { user: USER, pass: PASS }, logger: false });
  await sender.connect();
});

after(async () => {
  open.forEach((box) => box.close());
  sender.close();
  server.close(() => {});
  setTimeout(() => process.exit(), 200).unref();
});

test('Gmail names', () => {
  assert.equal(plainName(' Jane.Doe9+x@GoogleMail.com'), 'janedoe9');
  for (const bad of ['', 'janedoe', 'janedoe@yahoo.com', 'a@b@gmail.com', 'ab@gmail.com']) assert.equal(plainName(bad), '');
});

test('versions reach the same mailbox and never repeat', () => {
  const given = new Set();
  for (let i = 0; i < 3000; i++) {
    const address = freeAddress(USER, (a) => given.has(a));
    assert.equal(plainName(address), 'fastmailbox26');
    assert.notEqual(address, USER);
    assert.notEqual(address, 'fastmailbox26@gmail.com');
    assert.match(address, /^[a-z0-9]+(\.[a-z0-9]+)*(\+[a-z]{9})?@gmail\.com$/);
    assert.ok(!given.has(address));
    given.add(address);
  }
});

test('settings are found under mistyped names', () => {
  const password = 'abcd efgh ijkl mnop';
  assert.deepEqual(readSettings({ gmailapikey: password, Gmailkey: ` ${USER} `, PATH: 'x' }), { user: USER, password });
  assert.deepEqual(readSettings({ aGmail: 'other.one@gmail.com', GMAIL_USER: USER, GMAIL_APP_PASSWORD: password }), { user: USER, password });
  assert.deepEqual(readSettings({ Gmailkey: 'AIzaSyD-not-an-app-password', OTHER: password }), { user: '', password: '' });
});

test('keys cannot be changed', () => {
  const key = makeKey('s', 'a.b@gmail.com', 5);
  assert.equal(readKey('s', key).address, 'a.b@gmail.com');
  const other = Buffer.from(JSON.stringify(['c.d@gmail.com', 5])).toString('base64url');
  for (const bad of ['', 'x', 'x.y', 'a.b.c', `${other}.${key.split('.')[1]}`, makeKey('t', 'a.b@gmail.com', 5)])
    assert.equal(readKey('s', bad), null);
});

test('the address Google delivered to wins over the To line', () => {
  const trace = 'Received: from x\r\n by mx.google.com with ESMTPS id 1\r\n for <A.b@gmail.com>\r\n (TLS); now\r\nTo: c.d@gmail.com\r\n';
  assert.deepEqual(recipients(trace), ['a.b@gmail.com']);
  assert.deepEqual(recipients('Received: from x by evil.test for <e.f@gmail.com>; now\r\nTo: "X" <c.d+t@googlemail.com>,\r\n y@z.test\r\n'), ['c.d+t@gmail.com']);
});

test('not set up, or a wrong password', async () => {
  assert.equal(await mailbox({ user: '', password: '' }).status(), 'setup');
  assert.equal(await mailbox({ user: 'x@yahoo.com' }).status(), 'no-address');
  assert.equal(await mailbox({ password: '' }).status(), 'no-password');
  const wrong = mailbox({ password: 'nope' });
  assert.equal(await wrong.status(), 'login');
  assert.equal(await wrong.status(), 'login');
  await assert.rejects(wrong.create('1'), code('login'));
  assert.equal(await mailbox({ imap: { ...imap, port: 1 } }).status(), 'offline');
});

test('one visitor gets mail, another does not', async () => {
  const site = mailbox();
  assert.equal(await site.status(), 'ready');
  const [a, b] = [await site.create('1.1.1.1'), await site.create('2.2.2.2')];
  assert.notEqual(a.address, b.address);
  assert.deepEqual(await site.list(a.token), []);
  await deliver(a.address);
  await deliver(a.address.toUpperCase().replace('GMAIL.COM', 'gmail.com'), { folder: '[Gmail]/Spam', to: 'you' });
  await deliver('fastmailbox26@gmail.com');
  await deliver(USER);
  await deliver(a.address, { from: 'Google <no-reply@accounts.google.com>' });

  const reader = mailbox();
  const list = await reader.list(a.token);
  assert.equal(list.length, 2);
  assert.deepEqual(await reader.list(b.token), []);
  const { id } = list[0];
  assert.equal(list[0].from, 'hi@shop.test');
  assert.equal(list[0].fromName, 'Shop');
  assert.equal(list[0].hasFiles, true);
  assert.equal(list[0].to, undefined);

  const mail = await reader.read(a.token, id);
  assert.match(mail.html, /482913/);
  assert.deepEqual(mail.files, [{ name: 'a.pdf', size: 7, url: '0' }]);
  assert.equal(Buffer.from(await reader.file(a.token, id, 0)).toString(), 'PDFDATA');
  assert.match((await reader.source(a.token, id)).toString(), /^Delivered-To/);
  assert.match((await reader.read(a.token, list[1].id)).html, /482913/);

  for (const wrong of ['i2', 'i3', 'i4', 'i99', 'x', '', 'i1:*'])
    await assert.rejects(reader.read(a.token, wrong), code('gone'), wrong);
  await assert.rejects(reader.read(b.token, id), code('gone'));
  await assert.rejects(reader.source(b.token, id), code('gone'));
  await assert.rejects(reader.file(b.token, id, 0), code('gone'));
  await assert.rejects(reader.remove(b.token, [id]), code('gone'));
  await assert.rejects(reader.list('x.y'), code('expired'));

  await reader.remove(a.token, [id]);
  assert.equal((await reader.list(a.token)).length, 1);
  assert.equal((await listFresh(a.token)).length, 1);
  assert.equal((await sender.status('INBOX', { messages: true })).messages, 3);
});

test('new mail shows up on a running server, and mail removed elsewhere goes', async () => {
  const site = mailbox();
  const box = await site.create('3.3.3.3');
  assert.deepEqual(await site.list(box.token), []);
  await deliver(box.address, { trace: false });
  assert.deepEqual(await site.list(box.token), []); // still inside the five seconds
  await new Promise((done) => setTimeout(done, 5100));
  const [mail] = await site.list(box.token);
  assert.equal(mail.subject, 'Your code');
  await mailbox().remove(box.token, [mail.id]);
  await new Promise((done) => setTimeout(done, 5100));
  assert.deepEqual(await site.list(box.token), []);
});

test('servers working at the same moment never share an address', async () => {
  const sites = Array.from({ length: 4 }, () => mailbox());
  const made = await Promise.all(sites.flatMap((s, i) => Array.from({ length: 6 }, () => s.create(`9.9.9.${i}`))));
  assert.equal(new Set(made.map((m) => m.address)).size, 24);
});

test('a visitor cannot collect addresses', async () => {
  const site = mailbox();
  for (let i = 0; i < 20; i++) await site.create('7.7.7.7');
  await assert.rejects(site.create('7.7.7.7'), code('busy'));
  await assert.rejects(mailbox().create('7.7.7.7'), code('busy'));
  await site.create('8.8.8.8');
});

test('a dropped connection is reopened', async () => {
  const site = mailbox();
  const box = await site.create('5.5.5.5');
  site.close();
  assert.deepEqual(await site.list(box.token), []);
});

test('addresses expire, rest, and old notes are cleared', async () => {
  const site = mailbox();
  const box = await site.create('6.6.6.6');
  await deliver(box.address);
  assert.equal((await listFresh(box.token)).length, 1);
  clock = 25 * 3600000;
  await assert.rejects(site.list(box.token), code('expired'));
  clock = 15 * 24 * 3600000;
  await mailbox().create('6.6.6.6');
  assert.equal((await sender.status('FAST EMAIL addresses', { messages: true })).messages, 1);
  clock = 0;
});
