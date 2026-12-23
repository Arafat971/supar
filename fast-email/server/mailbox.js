// The one Gmail mailbox behind every shared Gmail address, read over IMAP.
//
// Handed-out addresses are recorded as tiny messages in a label of the same
// mailbox, so no database is needed and two visitors never hold one address.

import { createHmac, randomBytes } from 'node:crypto';
import { ImapFlow } from 'imapflow';
import PostalMime from 'postal-mime';
import {
  LIFETIME_MS,
  REST_MS,
  freeAddress,
  isFromGoogle,
  makeKey,
  plainName,
  readKey,
  recipients,
  visitorMark,
} from './addresses.js';

const LEDGER = 'FAST EMAIL addresses';
const REFRESH_MS = 5000;
const IDLE_MS = 45000; // a paused server may have lost its connection
const HOURLY_LIMIT = 20;
const MAX_FILE = 4000000; // Vercel sends at most 4.5 MB in one reply

export class MailboxError extends Error {
  /** @param {'setup'|'login'|'offline'|'busy'|'expired'|'gone'|'large'} code */
  constructor(code, detail = '') {
    super(detail || code);
    this.code = code;
  }
}

const isFile = (node) => node.disposition === 'attachment' || Boolean(node.dispositionParameters?.filename);
const hasFiles = (node) => Boolean(node && (isFile(node) || node.childNodes?.some(hasFiles)));

export function createMailbox({ user = '', password = '', imap = {}, now = Date.now } = {}) {
  const owner = user.trim().toLowerCase();
  const pass = password.replace(/\s/g, '');
  const secret = createHmac('sha256', pass).update('fast-email keys').digest();
  const isSetUp = Boolean(plainName(owner) && pass);

  let client = null;
  let usedAt = 0;
  let loginFailedAt = 0;
  let folders = null; // { i: inbox, j: spam, trash }
  let queue = Promise.resolve();
  let refreshing = null;
  let refreshedAt = 0;
  const messages = new Map(); // id -> message
  const firstUid = {}; // folder key -> oldest UID still worth looking at
  let ledger = []; // [{ uid, address, visitor, nonce, at }]

  // ------------------------------------------------------------ Connection

  function drop() {
    client?.close();
    client = null;
  }

  async function connect() {
    if (client?.usable && Date.now() - usedAt < IDLE_MS) return;
    drop();
    // Repeating a refused password quickly makes Google block the account.
    if (Date.now() - loginFailedAt < 60000) throw new MailboxError('login');
    const fresh = new ImapFlow({
      host: 'imap.gmail.com',
      port: 993,
      secure: true,
      auth: { user: owner, pass },
      logger: false,
      disableAutoIdle: true,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 60000,
      ...imap,
    });
    fresh.on('error', () => {
      if (client === fresh) client = null;
    });
    try {
      await fresh.connect();
    } catch (err) {
      fresh.close();
      if (!err.authenticationFailed) throw err;
      loginFailedAt = Date.now();
      throw new MailboxError('login');
    }
    client = fresh;
    if (folders) return;
    const list = await client.list();
    const special = (use) => list.find((f) => f.specialUse === use)?.path;
    if (!list.some((f) => f.path === LEDGER)) await client.mailboxCreate(LEDGER);
    folders = { i: 'INBOX', j: special('\\Junk'), trash: special('\\Trash') };
  }

  /** One job at a time on one connection, with a second try on a new one. */
  function use(job) {
    const run = async () => {
      for (let attempt = 1; ; attempt++) {
        try {
          await connect();
          const result = await job();
          usedAt = Date.now();
          return result;
        } catch (err) {
          if (err instanceof MailboxError) throw err;
          drop();
          if (attempt === 2) throw new MailboxError('offline', err.message);
        }
      }
    };
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  }

  async function inFolder(path, job) {
    const lock = await client.getMailboxLock(path);
    try {
      await client.noop(); // the folder may have changed since it was opened
      return await job();
    } finally {
      lock.release();
    }
  }

  // --------------------------------------------------------------- Reading

  async function scan(key) {
    if (!folders[key]) return;
    await inFolder(folders[key], async () => {
      const oldest = now() - LIFETIME_MS;
      if (!firstUid[key]) {
        const found = await client.search({ since: new Date(oldest) }, { uid: true });
        firstUid[key] = found?.length ? Math.min(...found) : client.mailbox.uidNext;
      }
      const present = client.mailbox.exists
        ? (await client.fetchAll(`${firstUid[key]}:*`, { uid: true }, { uid: true })).map((m) => m.uid)
        : [];
      const ids = new Set(present.map((uid) => `${key}${uid}`));
      for (const id of messages.keys()) if (id[0] === key && !ids.has(id)) messages.delete(id);

      const unknown = present.filter((uid) => !messages.has(`${key}${uid}`));
      if (unknown.length) {
        const query = {
          uid: true,
          envelope: true,
          internalDate: true,
          bodyStructure: true,
          headers: ['received', 'to', 'cc'],
        };
        for (const m of await client.fetchAll(unknown.join(','), query, { uid: true })) {
          const sender = m.envelope.from?.[0] || {};
          const id = `${key}${m.uid}`;
          messages.set(id, {
            id,
            to: isFromGoogle(sender.address || '') ? [] : recipients(m.headers.toString()),
            fromName: sender.name || '',
            from: sender.address || '',
            subject: m.envelope.subject || '',
            date: new Date(m.internalDate).getTime(),
            seen: false,
            hasFiles: hasFiles(m.bodyStructure),
          });
        }
      }
      const recent = present.filter((uid) => messages.get(`${key}${uid}`)?.date >= oldest);
      if (recent.length) firstUid[key] = Math.min(...recent);
    });
  }

  /** Every visitor shares one look at the mailbox, at most once in 5 seconds. */
  function refresh() {
    if (Date.now() - refreshedAt < REFRESH_MS) return Promise.resolve();
    refreshing ??= use(async () => {
      await scan('i');
      await scan('j');
      refreshedAt = Date.now();
    }).finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  function open(key) {
    if (!isSetUp) throw new MailboxError('setup');
    const box = readKey(secret, key);
    // Another mailbox may have been connected since the address was made.
    if (!box || plainName(box.address) !== plainName(owner)) throw new MailboxError('expired');
    if (now() > box.until) throw new MailboxError('expired');
    return box;
  }

  // Mail dates have no milliseconds, so allow for the lost part.
  const belongs = (m, { address, from }) => m.to.includes(address) && m.date >= from - 1000;

  async function find(key, id) {
    const box = open(key);
    await refresh();
    const message = messages.get(id);
    if (!message || !belongs(message, box)) throw new MailboxError('gone');
    return message;
  }

  const source = (message) =>
    use(() =>
      inFolder(folders[message.id[0]], async () => {
        const found = await client.fetchOne(message.id.slice(1), { source: true }, { uid: true });
        if (!found?.source) throw new MailboxError('gone');
        return found.source;
      }),
    );

  // ------------------------------------------------------------- Addresses

  async function readLedger() {
    if (!client.mailbox.exists) {
      ledger = [];
      return;
    }
    const last = ledger.at(-1)?.uid || 0;
    const found = await client.fetchAll(`${last + 1}:*`, { uid: true, envelope: true, internalDate: true }, { uid: true });
    for (const m of found) {
      const [address, visitor, nonce] = String(m.envelope.subject).split(' ');
      if (m.uid > last) ledger.push({ uid: m.uid, address, visitor, nonce, at: new Date(m.internalDate).getTime() });
    }
    ledger.sort((a, b) => a.uid - b.uid);
    const old = ledger.filter((e) => e.at < now() - REST_MS);
    if (!old.length) return;
    if (folders.trash) await client.messageMove(old.map((e) => e.uid).join(','), folders.trash, { uid: true });
    ledger = ledger.filter((e) => !old.includes(e));
  }

  async function record(address, visitor) {
    const nonce = randomBytes(8).toString('hex');
    const at = new Date(now());
    const note = [
      'From: FAST EMAIL <fast-email@localhost>',
      `Subject: ${address} ${visitor} ${nonce}`,
      `Date: ${at.toUTCString().replace('GMT', '+0000')}`,
      `Message-ID: <${nonce}@fast-email.localhost>`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      'FAST EMAIL gave this address to a visitor. Do not delete this note: it stops the address being given to someone else.',
      '',
    ].join('\r\n');
    await client.append(LEDGER, note, ['\\Seen'], at);
    await client.noop();
    await readLedger();
    // Another server may have picked the same address at the same moment: first one wins.
    return ledger.find((e) => e.address === address)?.nonce === nonce;
  }

  return {
    /** 'ready', or the reason why not. */
    async status() {
      if (!isSetUp) return plainName(owner) ? 'no-password' : pass ? 'no-address' : 'setup';
      try {
        await refresh();
        return 'ready';
      } catch (err) {
        return err.code || 'offline';
      }
    },

    async create(ip) {
      if (!isSetUp) throw new MailboxError('setup');
      const visitor = visitorMark(secret, ip);
      return use(() =>
        inFolder(LEDGER, async () => {
          await readLedger();
          const recent = ledger.filter((e) => e.visitor === visitor && e.at > now() - 3600000);
          if (recent.length >= HOURLY_LIMIT) throw new MailboxError('busy');
          for (let i = 0; i < 5; i++) {
            const taken = new Set(ledger.map((e) => e.address));
            const address = freeAddress(owner, (a) => taken.has(a));
            const from = now();
            if (await record(address, visitor))
              return { address, token: makeKey(secret, address, from), until: from + LIFETIME_MS };
          }
          throw new MailboxError('busy');
        }),
      );
    },

    async list(key) {
      const box = open(key);
      await refresh();
      return [...messages.values()].filter((m) => belongs(m, box)).map(({ to, ...m }) => m);
    },

    async read(key, id) {
      const { to, ...message } = await find(key, id);
      const parsed = await PostalMime.parse(await source(message), { attachmentEncoding: 'arraybuffer' });
      const files = parsed.attachments.map((a, index) => ({
        name: a.filename || 'file',
        size: a.content.byteLength,
        url: a.content.byteLength <= MAX_FILE ? String(index) : '',
      }));
      return { ...message, html: parsed.html || '', text: parsed.text || '', files, fileCount: files.length };
    },

    async file(key, id, index) {
      const parsed = await PostalMime.parse(await source(await find(key, id)), { attachmentEncoding: 'arraybuffer' });
      const file = parsed.attachments[index];
      if (!file) throw new MailboxError('gone');
      if (file.content.byteLength > MAX_FILE) throw new MailboxError('large');
      return file.content;
    },

    async source(key, id) {
      const raw = await source(await find(key, id));
      if (raw.length > MAX_FILE) throw new MailboxError('large');
      return raw;
    },

    async remove(key, ids) {
      for (const id of ids.slice(0, 100)) {
        const message = await find(key, id);
        await use(() =>
          inFolder(folders[id[0]], () => client.messageMove(id.slice(1), folders.trash, { uid: true })),
        );
        messages.delete(message.id);
      }
    },

    close: drop,
  };
}
