import https from 'node:https';
import { GstSession } from './models.js';
import { HttpError } from './http.js';
import { cleanText, randomToken } from './utils.js';

const BASE = 'https://services.gst.gov.in/services';
const SOURCE = 'GST portal public search (https://services.gst.gov.in/services/searchtp)';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BLOCKED_MARKERS = ['Request Rejected', 'requested URL was rejected'];
const REQUEST_TIMEOUT_MS = 20000;

function portalFailure(error) {
  const code = error?.cause?.code || error?.code || '';
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError' || code === 'ETIMEDOUT') {
    return new HttpError(504, 'The GST portal timed out. Try again in a moment.', 'portal_timeout');
  }
  const detail = code ? ` (${code})` : '';
  return new HttpError(503, `The GST portal could not be reached${detail}. Try again later.`, 'portal_unavailable');
}

function absorbCookies(jar, setCookieHeader) {
  const lines = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  for (const line of lines) {
    const pair = line.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
  }
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([key, value]) => `${key}=${value}`).join('; ');
}

function sendHttpsOnce(url, { method, headers, body }) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const reqHeaders = { ...headers, Connection: 'close' };
    if (body) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }
    const req = https.request(
      target,
      {
        method,
        headers: reqHeaders,
        agent: false,
        timeout: REQUEST_TIMEOUT_MS,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            ok: (res.statusCode || 0) >= 200 && (res.statusCode || 0) < 300,
            headers: res.headers,
            bodyBuffer: Buffer.concat(chunks),
          });
        });
      },
    );
    req.on('timeout', () => {
      const err = new Error('GST portal request timed out');
      err.name = 'TimeoutError';
      req.destroy(err);
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function fetchWithCookies(url, jar, { method = 'GET', headers = {}, json } = {}) {
  let current = url;
  let verb = method;
  let body = json ? JSON.stringify(json) : undefined;
  for (let hop = 0; hop < 5; hop += 1) {
    let response;
    const reqHeaders = {
      'User-Agent': USER_AGENT,
      'Accept-Language': 'en-US,en;q=0.9',
      ...(cookieHeader(jar) ? { Cookie: cookieHeader(jar) } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    };
    try {
      response = await sendHttpsOnce(current, { method: verb, headers: reqHeaders, body });
    } catch (error) {
      if (error?.code === 'ECONNRESET' || error?.code === 'EPIPE') {
        try {
          response = await sendHttpsOnce(current, { method: verb, headers: reqHeaders, body });
        } catch (retryError) {
          throw portalFailure(retryError);
        }
      } else {
        throw portalFailure(error);
      }
    }
    absorbCookies(jar, response.headers['set-cookie']);
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.location;
      if (!location) return response;
      current = new URL(location, current).href;
      if (response.status === 303 || response.status === 302) {
        verb = 'GET';
        body = undefined;
      }
      continue;
    }
    return response;
  }
  throw new HttpError(502, 'The GST portal redirected too many times.', 'portal_error');
}

function formatAddress(pradr) {
  if (!pradr || typeof pradr !== 'object') return '';
  const addr = pradr.addr && typeof pradr.addr === 'object' ? pradr.addr : pradr;
  const parts = [addr.flno, addr.bno, addr.bnm, addr.st, addr.loc, addr.landMark, addr.city, addr.dst, addr.stcd, addr.pncd]
    .map(cleanText)
    .filter(Boolean);
  return parts.join(', ') || cleanText(addr.adr) || cleanText(pradr.adr) || '';
}

function isoDate(value) {
  const text = cleanText(value);
  if (!text) return '';
  const match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (match) return `${match[3]}-${match[2]}-${match[1]}`;
  return text.slice(0, 10);
}

export function normalizeTaxpayer(payload) {
  const nature = Array.isArray(payload.nba) ? payload.nba.map((item) => cleanText(item)).filter(Boolean) : [];
  return {
    gstin: cleanText(payload.gstin).toUpperCase(),
    legalName: cleanText(payload.lgnm) || '',
    tradeName: cleanText(payload.tradeNam) || '',
    address: formatAddress(payload.pradr),
    gstStatus: cleanText(payload.sts) || '',
    constitution: cleanText(payload.ctb) || '',
    taxpayerType: cleanText(payload.dty) || '',
    registrationDate: isoDate(payload.rgdt),
    natureOfBusiness: nature,
    stateJurisdiction: cleanText(payload.stj) || '',
    centralJurisdiction: cleanText(payload.ctj) || '',
    verificationSource: SOURCE,
    retrievedAt: new Date().toISOString(),
  };
}

export function interpretLookup(status, contentType, bodyText) {
  const body = String(bodyText || '');
  if (BLOCKED_MARKERS.some((marker) => body.includes(marker))) {
    return {
      ok: false,
      status: 503,
      code: 'portal_unavailable',
      message: 'The GST portal is temporarily refusing lookups from this network. Wait a few minutes and try again.',
    };
  }
  if (status >= 500) {
    return {
      ok: false,
      status: 503,
      code: 'portal_unavailable',
      message: 'The GST portal is unavailable right now. Try again shortly.',
    };
  }
  const type = String(contentType || '').toLowerCase();
  const trimmed = body.trim();
  if (!type.includes('json') && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return {
      ok: false,
      status: 502,
      code: 'portal_error',
      message: 'The GST portal returned an unexpected response.',
    };
  }
  let payload;
  try {
    payload = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      status: 502,
      code: 'portal_error',
      message: 'The GST portal returned an unreadable response.',
    };
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !payload.gstin) {
    const code = payload?.errorCode || payload?.error?.errorCode || '';
    const blob = JSON.stringify(payload || {}).toLowerCase();
    if (code === 'SWEB_9000' || blob.includes('captcha')) {
      return {
        ok: false,
        status: 400,
        code: 'captcha_invalid',
        message: 'That CAPTCHA is incorrect or has expired. Load a new image and try again.',
      };
    }
    if (code === 'SWEB_9035') {
      return {
        ok: false,
        status: 503,
        code: 'portal_unavailable',
        message: 'The GST portal has locked further lookups for now. Try again later.',
      };
    }
    if (blob.includes('gstin') && (blob.includes('invalid') || blob.includes('not found'))) {
      return {
        ok: false,
        status: 400,
        code: 'gstin_rejected',
        message: 'The GST portal did not recognise this GSTIN.',
      };
    }
    return {
      ok: false,
      status: 400,
      code: 'lookup_failed',
      message: 'The GST portal did not return taxpayer details. Check the GSTIN and CAPTCHA.',
    };
  }
  return { ok: true, taxpayer: normalizeTaxpayer(payload) };
}

export async function createCaptchaSession() {
  const jar = new Map();
  const search = await fetchWithCookies(`${BASE}/searchtp`, jar, {
    headers: { Accept: 'text/html,application/xhtml+xml' },
  });
  const searchText = search.bodyBuffer.toString('utf8');
  if (BLOCKED_MARKERS.some((marker) => searchText.includes(marker))) {
    throw new HttpError(503, 'The GST portal is temporarily refusing connections from this network. Wait and try again.', 'portal_unavailable');
  }
  const captcha = await fetchWithCookies(`${BASE}/captcha?rnd=${Math.random()}`, jar, {
    headers: {
      Accept: 'image/avif,image/webp,image/png,image/*,*/*;q=0.8',
      Referer: `${BASE}/searchtp`,
    },
  });
  const bytes = captcha.bodyBuffer;
  const mediaType = (String(captcha.headers['content-type'] || '')).split(';')[0].trim().toLowerCase();
  if (!captcha.ok || !mediaType.startsWith('image/') || bytes.length < 32) {
    const preview = bytes.toString('utf8').slice(0, 500);
    if (BLOCKED_MARKERS.some((marker) => preview.includes(marker))) {
      throw new HttpError(503, 'The GST portal is temporarily refusing connections from this network. Wait and try again.', 'portal_unavailable');
    }
    throw new HttpError(503, 'The GST portal did not return a CAPTCHA image. It may be down. Try again shortly.', 'portal_unavailable');
  }
  const sessionId = randomToken(24);
  await GstSession.create({
    sessionId,
    cookies: Object.fromEntries(jar),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  return {
    sessionId,
    imageDataUrl: `data:${mediaType};base64,${bytes.toString('base64')}`,
    expiresInSeconds: 600,
  };
}

export async function lookupTaxpayer(sessionId, gstin, captcha) {
  const session = await GstSession.findOne({ sessionId, expiresAt: { $gt: new Date() } });
  if (!session) {
    throw new HttpError(400, 'This CAPTCHA session has expired. Load a new image.', 'captcha_expired');
  }
  const jar = new Map(Object.entries(session.cookies || {}));
  await GstSession.deleteOne({ _id: session._id });
  const response = await fetchWithCookies(`${BASE}/api/search/taxpayerDetails`, jar, {
    method: 'POST',
    headers: {
      Accept: 'application/json, text/plain, */*',
      Referer: `${BASE}/searchtp`,
      Origin: 'https://services.gst.gov.in',
      'X-Requested-With': 'XMLHttpRequest',
    },
    json: { gstin, captcha: String(captcha || '').trim() },
  });
  const text = response.bodyBuffer.toString('utf8');
  const interpreted = interpretLookup(response.status, String(response.headers['content-type'] || ''), text);
  if (!interpreted.ok) throw new HttpError(interpreted.status, interpreted.message, interpreted.code);
  if (interpreted.taxpayer.gstin !== gstin) {
    throw new HttpError(502, 'The GST portal returned a different GSTIN than the one you entered.', 'portal_error');
  }
  return interpreted.taxpayer;
}
