// Mail providers. The first two are called straight from the visitor's browser.
//
// - Guerrilla Mail: public JSON API, readable from any website. Used by default.
// - Mail.gw: REST API with password-protected mailboxes. Offered as extra
//   domains, and as the fallback, whenever it can be reached.
// - Gmail: this site's own api/gmail.js, which reads one shared Gmail mailbox.
//   Offered only when the owner has set that mailbox up.
//
// A "box" is a plain object that is safe to store as JSON:
//   { id, provider, address, createdAt, sid }                       (guerrilla)
//   { id, provider, address, createdAt, password, token, accountId } (mailgw)
//   { id, provider, address, createdAt, token }                     (gmail)

export class MailError extends Error {
  /** @param {'network'|'busy'|'taken'|'gone'|'expired'|'invalid'|'server'} code */
  constructor(code, detail = '') {
    super(detail || code);
    this.code = code;
  }
}

const TIMEOUT_MS = 15000;

async function http(url, options = {}, timeout = TIMEOUT_MS) {
  let res;
  try {
    res = await fetch(url, {
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      ...options,
      signal: AbortSignal.timeout(timeout),
    });
  } catch (err) {
    throw new MailError('network', String(err));
  }
  if (res.status === 429) throw new MailError('busy');
  return res;
}

export function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

const pick = (chars) => chars[randomInt(chars.length)];

/** Easy to read, hard to guess, for example "gahevog618". */
export function randomName() {
  let name = '';
  for (let i = 0; i < 7; i++) name += pick(i % 2 ? 'aeiou' : 'bcdfghjklmnprstvwxyz');
  for (let i = 0; i < 3; i++) name += randomInt(10);
  return name;
}

const randomPassword = () =>
  Array.from({ length: 20 }, () =>
    pick('abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'),
  ).join('');

/** Lower-case letters, digits, dot, dash, underscore; 3 to 30 characters. */
export const isValidName = (name) => /^[a-z0-9](?:[a-z0-9._-]{1,28})[a-z0-9]$/.test(name);

function decodeEntities(text) {
  const doc = new DOMParser().parseFromString(`<!doctype html><textarea>`, 'text/html');
  const area = doc.querySelector('textarea');
  area.innerHTML = text;
  return area.value;
}

// ---------------------------------------------------------------- Guerrilla

const GUERRILLA_API = 'https://api.guerrillamail.com/ajax.php';
// One inbox per name: mail sent to any of these domains arrives in the same place.
// The API always answers with the first one, so the visitor's choice is kept here.
export const GUERRILLA_DOMAINS = [
  'guerrillamailblock.com',
  'sharklasers.com',
  'grr.la',
  'pokemail.net',
  'spam4.me',
  'guerrillamail.com',
];

async function guerrillaCall(f, params = {}) {
  const query = new URLSearchParams({ f, lang: 'en' });
  for (const [key, value] of Object.entries(params)) {
    for (const item of [value].flat()) query.append(key, item);
  }
  const res = await http(`${GUERRILLA_API}?${query}`);
  if (!res.ok) throw new MailError('server', `HTTP ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new MailError('server', 'Unexpected reply');
  }
}

async function guerrillaOpen(name, domain = GUERRILLA_DOMAINS[0]) {
  const data = await guerrillaCall('set_email_user', { email_user: name });
  if (!data.email_addr || !data.sid_token) throw new MailError('server', 'No address returned');
  return { address: `${data.email_addr.split('@')[0]}@${domain}`, sid: data.sid_token };
}

/** Sessions end after roughly 18 idle minutes, but the address can be reopened. */
async function guerrillaSession(box, f, params, isLive) {
  if (box.sid) {
    const data = await guerrillaCall(f, { ...params, sid_token: box.sid });
    if (isLive(data)) return data;
  }
  const opened = await guerrillaOpen(...box.address.split('@'));
  box.sid = opened.sid;
  box.address = opened.address;
  const data = await guerrillaCall(f, { ...params, sid_token: box.sid });
  if (!isLive(data)) throw new MailError(f === 'fetch_email' ? 'gone' : 'server');
  return data;
}

const guerrilla = {
  credit: { name: 'Guerrilla Mail', url: 'https://www.guerrillamail.com/' },
  keepsFor: '1h',
  hasSource: false,

  async domains() {
    return GUERRILLA_DOMAINS;
  },

  async create(name, domain) {
    return guerrillaOpen(name, domain);
  },

  async list(box) {
    const live = (d) =>
      !d.error &&
      Array.isArray(d.list) &&
      (!d.email || d.email.split('@')[0].toLowerCase() === box.address.split('@')[0].toLowerCase());
    // get_email_list returns the 20 newest messages, read or not.
    const data = await guerrillaSession(box, 'get_email_list', { offset: '0' }, live);
    return data.list
      .filter((m) => Number(m.mail_timestamp) > 0) // skips the provider's own welcome note
      .map((m) => ({
        id: String(m.mail_id),
        fromName: '',
        from: decodeEntities(String(m.mail_from || '')),
        subject: decodeEntities(String(m.mail_subject || '')),
        // The service sometimes loses the subject, so the first words stand in for it.
        excerpt: decodeEntities(String(m.mail_excerpt || '')).trim(),
        date: Number(m.mail_timestamp) * 1000,
        seen: Number(m.mail_read) === 1,
        hasFiles: Number(m.att) > 0,
      }));
  },

  async read(box, id) {
    const m = await guerrillaSession(
      box,
      'fetch_email',
      { email_id: id },
      (d) => Boolean(d && d.mail_id),
    );
    let body = String(m.mail_body || '');
    // Plain text arrives as the inside of a <pre>, with the closing tag left on.
    const isPre = /<\/pre>\s*$/i.test(body) && !/<pre[\s>]/i.test(body);
    if (isPre) body = body.replace(/<\/pre>\s*$/i, '');
    // The declared content_type is unreliable, so look at the body itself.
    const isHtml = /<\/?[a-z][^>]*>/i.test(body);
    if (isPre) body = isHtml ? `<pre>${body}</pre>` : decodeEntities(body);
    return {
      id: String(m.mail_id),
      fromName: '',
      from: decodeEntities(String(m.mail_from || '')),
      subject: decodeEntities(String(m.mail_subject || '')),
      date: Number(m.mail_timestamp) * 1000,
      html: isHtml ? body : '',
      text: isHtml ? '' : body,
      files: (Array.isArray(m.att_info) ? m.att_info : []).map((a) => ({
        name: String(a.f || 'file'),
        size: 0,
        url: '',
      })),
      fileCount: Number(m.att) || 0,
    };
  },

  async remove(box, id) {
    await guerrillaSession(box, 'del_email', { 'email_ids[]': id }, (d) =>
      Array.isArray(d.deleted_ids),
    );
  },

  // Addresses cannot be erased here, so delete the messages and let go of the name.
  async destroy(box, messageIds) {
    if (messageIds.length) await this.remove(box, messageIds);
    if (box.sid) await guerrillaCall('forget_me', { email_addr: box.address, sid_token: box.sid });
  },
};

// ------------------------------------------------------------------- Mail.gw

const GW_API = 'https://api.mail.gw';
const JSON_TYPE = { 'Content-Type': 'application/json' };
let gwDomains = null;
let gwDomainsAt = 0;

async function gwLogin(address, password) {
  const res = await http(`${GW_API}/token`, {
    method: 'POST',
    headers: JSON_TYPE,
    body: JSON.stringify({ address, password }),
  });
  if (res.status === 401) throw new MailError('gone');
  if (!res.ok) throw new MailError('server', `HTTP ${res.status}`);
  const data = await res.json();
  return { token: data.token, accountId: data.id };
}

async function gwCall(box, path, options = {}, timeout) {
  const send = () =>
    http(
      `${GW_API}${path}`,
      { ...options, headers: { ...options.headers, Authorization: `Bearer ${box.token}` } },
      timeout,
    );
  if (!box.token) Object.assign(box, await gwLogin(box.address, box.password));
  let res = await send();
  if (res.status === 401) {
    Object.assign(box, await gwLogin(box.address, box.password));
    res = await send();
  }
  if (res.status === 404) throw new MailError('gone');
  if (!res.ok) throw new MailError('server', `HTTP ${res.status}`);
  return res;
}

const mailgw = {
  credit: { name: 'Mail.gw', url: 'https://mail.gw/' },
  keepsFor: '7d',
  hasSource: true,

  async domains() {
    if (gwDomains && Date.now() - gwDomainsAt < 10 * 60000) return gwDomains;
    const res = await http(`${GW_API}/domains?page=1`, {}, 6000);
    if (!res.ok) throw new MailError('server', `HTTP ${res.status}`);
    const data = await res.json();
    gwDomains = (data['hydra:member'] || [])
      .filter((d) => d.isActive && !d.isPrivate)
      .map((d) => d.domain);
    gwDomainsAt = Date.now();
    return gwDomains;
  },

  async create(name, domain) {
    const address = `${name}@${domain}`;
    const password = randomPassword();
    const res = await http(`${GW_API}/accounts`, {
      method: 'POST',
      headers: JSON_TYPE,
      body: JSON.stringify({ address, password }),
    });
    if (res.status === 422) throw new MailError('taken');
    if (!res.ok) throw new MailError('server', `HTTP ${res.status}`);
    return { address, password, ...(await gwLogin(address, password)) };
  },

  async list(box) {
    const data = await (await gwCall(box, '/messages?page=1')).json();
    return (data['hydra:member'] || []).map((m) => ({
      id: m.id,
      fromName: m.from?.name || '',
      from: m.from?.address || '',
      subject: m.subject || '',
      date: Date.parse(m.createdAt) || 0,
      seen: Boolean(m.seen),
      hasFiles: Boolean(m.hasAttachments),
    }));
  },

  async read(box, id) {
    const path = `/messages/${encodeURIComponent(id)}`;
    const m = await (await gwCall(box, path)).json();
    if (!m.seen) {
      gwCall(box, path, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/merge-patch+json' },
        body: '{"seen":true}',
      }).catch(() => {}); // the read mark is also kept locally
    }
    const files = (m.attachments || []).map((a) => ({
      name: a.filename || 'file',
      size: a.size || 0,
      url: a.downloadUrl || '',
    }));
    return {
      id: m.id,
      fromName: m.from?.name || '',
      from: m.from?.address || '',
      subject: m.subject || '',
      date: Date.parse(m.createdAt) || 0,
      html: Array.isArray(m.html) ? m.html.join('\n') : m.html || '',
      text: m.text || '',
      files,
      fileCount: files.length,
    };
  },

  async remove(box, id) {
    await gwCall(box, `/messages/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async destroy(box) {
    await gwCall(box, `/accounts/${encodeURIComponent(box.accountId)}`, { method: 'DELETE' });
  },

  async source(box, id) {
    const data = await (await gwCall(box, `/sources/${encodeURIComponent(id)}`)).json();
    return String(data.data || '');
  },

  async file(box, url) {
    if (!url.startsWith('/')) throw new MailError('invalid');
    return (await gwCall(box, url, {}, 60000)).blob();
  },
};

// --------------------------------------------------------------------- Gmail

async function gmailCall(params) {
  const res = await http(
    'api/gmail',
    { method: 'POST', headers: JSON_TYPE, body: JSON.stringify(params) },
    30000,
  );
  if (res.status === 410) throw new MailError('expired');
  if (res.status === 404) throw new MailError('gone');
  if (!res.ok) throw new MailError('server', `HTTP ${res.status}`);
  return res;
}

const gmail = {
  credit: { name: 'Gmail', url: 'https://mail.google.com/' },
  keepsFor: '24h',
  hasSource: true,

  async create() {
    const { address, token } = await (await gmailCall({ action: 'create' })).json();
    return { address, token };
  },

  async list({ token }) {
    return (await (await gmailCall({ action: 'list', token })).json()).messages;
  },

  async read({ token }, id) {
    return (await gmailCall({ action: 'read', token, id })).json();
  },

  async remove({ token }, id) {
    await gmailCall({ action: 'remove', token, ids: [id].flat() });
  },

  // The address itself simply runs out.
  async destroy(box, messageIds) {
    if (messageIds.length) await this.remove(box, messageIds);
  },

  async source({ token }, id) {
    return (await gmailCall({ action: 'source', token, id })).blob();
  },

  async file({ token }, file, id) {
    return (await gmailCall({ action: 'file', token, id, file })).blob();
  },
};

/** Whether this copy of the site has a shared Gmail mailbox that answers. */
export async function hasGmail() {
  try {
    const res = await http('api/gmail', {}, 20000);
    return res.ok && (await res.json()).status === 'ready';
  } catch {
    return false;
  }
}

export const createGmailBox = async () => toBox('gmail', await gmail.create());

// ---------------------------------------------------------------- Public API

const providers = { guerrilla, mailgw, gmail };
export const providerOf = (box) => providers[box.provider];

/** Every domain a visitor can pick right now: [{ provider, domain }]. */
export async function availableDomains() {
  const found = GUERRILLA_DOMAINS.map((domain) => ({ provider: 'guerrilla', domain }));
  try {
    for (const domain of await mailgw.domains()) found.push({ provider: 'mailgw', domain });
  } catch {
    // Mail.gw is optional.
  }
  return found;
}

function toBox(provider, data) {
  return { id: `${provider}:${data.address}`, provider, createdAt: Date.now(), ...data };
}

/** Create the exact address asked for. */
export async function createBox(name, provider, domain) {
  if (!isValidName(name)) throw new MailError('invalid');
  return toBox(provider, await providers[provider].create(name, domain));
}

/** Create any address, using the second service if the first one is down. */
export async function createRandomBox() {
  try {
    return await createBox(randomName(), 'guerrilla');
  } catch (first) {
    try {
      const [domain] = await mailgw.domains();
      if (!domain) throw first;
      return await createBox(randomName(), 'mailgw', domain);
    } catch {
      throw first;
    }
  }
}

// A share link carries just enough to reopen the inbox on another device.

export function shareCode(box) {
  const parts = [box.provider, box.address];
  if (box.password) parts.push(box.password);
  else if (box.provider === 'gmail') parts.push(box.token);
  return parts.map(encodeURIComponent).join('/');
}

export function boxFromShareCode(code) {
  let parts;
  try {
    parts = code.split('/').map(decodeURIComponent);
  } catch {
    return null;
  }
  const [provider, address, password] = parts;
  if (provider === 'gmail')
    return password && /^[a-z0-9.+]+@gmail\.com$/.test(address)
      ? toBox(provider, { address, token: password })
      : null;
  const [name, domain, extra] = String(address).split('@');
  if (extra !== undefined || !isValidName(name) || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain || ''))
    return null;
  if (provider === 'guerrilla' && GUERRILLA_DOMAINS.includes(domain.toLowerCase()))
    return toBox(provider, { address, sid: '' });
  if (provider === 'mailgw' && password) return toBox(provider, { address, password, token: '' });
  return null;
}
