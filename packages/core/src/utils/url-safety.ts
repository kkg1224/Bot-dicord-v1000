import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { ValidationError } from '../errors/index.js';

/** البروتوكولات المسموح بها للروابط الخارجية. */
const ALLOWED_PROTOCOLS = new Set(['https:']);

/** نطاقات عناوين IP الداخلية الممنوعة (حماية من هجمات SSRF). */
function isPrivateIPv4(address: string): boolean {
  const octets = address.split('.').map((part) => Number.parseInt(part, 10));
  const [first = 0, second = 0] = octets;
  if (first === 10 || first === 127 || first === 0) {
    return true;
  }
  if (first === 172 && second >= 16 && second <= 31) {
    return true;
  }
  if (first === 192 && second === 168) {
    return true;
  }
  // 169.254.0.0/16 يشمل خدمة البيانات الوصفية في المزوّدات السحابية
  return first === 169 && second === 254;
}

function isPrivateIPv6(address: string): boolean {
  const normalized = address.toLowerCase();
  return (
    normalized === '::1' ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80')
  );
}

/**
 * التحقق من أن الرابط الخارجي آمن قبل جلبه:
 * بروتوكول https فقط، ولا يشير إلى شبكة داخلية.
 */
export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new ValidationError('الرابط غير صالح', {
      userMessage: 'الرابط المُدخل غير صالح.',
      context: { rawUrl },
    });
  }

  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new ValidationError('بروتوكول الرابط غير مسموح به', {
      userMessage: 'يُسمح بروابط https فقط.',
      context: { protocol: url.protocol },
    });
  }

  const hostname = url.hostname.replace(/^\[|\]$/gu, '');
  const literalIpVersion = isIP(hostname);
  const addresses: string[] =
    literalIpVersion === 0
      ? (await lookup(hostname, { all: true })).map((entry) => entry.address)
      : [hostname];

  for (const address of addresses) {
    const version = isIP(address);
    if ((version === 4 && isPrivateIPv4(address)) || (version === 6 && isPrivateIPv6(address))) {
      throw new ValidationError('الرابط يشير إلى شبكة داخلية', {
        userMessage: 'لا يمكن استخدام روابط تشير إلى شبكة داخلية.',
        context: { hostname },
      });
    }
  }

  return url;
}
