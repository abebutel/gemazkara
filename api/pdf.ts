// Makes the booklet as a real PDF file: opens the site's own print layout in a
// headless browser on the server and saves it, so Hebrew vowels and line breaks
// come out exactly as in the browser, on every phone and computer.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const ORIGIN =
  process.env.PDF_ORIGIN ??
  (process.env.VERCEL_ENV === 'preview' ? `https://${process.env.VERCEL_URL}` : 'https://azkarapp.com');
const MAX_NAME = 80;
const MAX_PHOTO = 2_000_000;

export async function POST(request: Request): Promise<Response> {
  const from = request.headers.get('origin');
  if (from && from !== ORIGIN && from !== `https://${request.headers.get('host')}`) return new Response('Forbidden', { status: 403 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!body || !/[א-ת]/.test(name) || /[a-z<>]/i.test(name) || name.length > MAX_NAME) return new Response('Bad request', { status: 400 });

  const query = new URLSearchParams({
    name,
    gender: body.gender === 'female' ? 'female' : 'male',
    nusach: body.nusach === 'baladi' ? 'baladi' : 'shami',
    neshama: String(body.neshama === true),
    zohar: String(body.zohar === true),
    tfilot: String(body.tfilot === true),
  });
  if (typeof body.hdate === 'string' && /^\d{1,4}-\d{1,2}-\d{1,2}$/.test(body.hdate)) query.set('hdate', body.hdate);
  // Older copies of the site still send the civil date.
  else if (typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    query.set('date', body.date);
    query.set('sunset', String(body.sunset === true));
  }

  const photo = typeof body.photo === 'string' && body.photo.length <= MAX_PHOTO && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(body.photo) ? body.photo : '';

  const browser = await puppeteer.launch({
    args: process.env.CHROME_PATH ? [] : await puppeteer.defaultArgs({ args: chromium.args, headless: 'shell' }),
    executablePath: process.env.CHROME_PATH ?? (await chromium.executablePath()),
    headless: 'shell',
    defaultViewport: { width: 1000, height: 1200 },
  });
  try {
    const page = await browser.newPage();
    // Preview copies of the site sit behind a Vercel login; reuse the visitor's own pass there.
    const pass = request.headers.get('cookie')?.match(/_vercel_jwt=([^;]+)/)?.[1];
    if (process.env.VERCEL_ENV === 'preview' && pass) {
      await browser.setCookie({ name: '_vercel_jwt', value: pass, domain: new URL(ORIGIN).hostname, path: '/', secure: true });
    }
    await page.emulateTimezone('Asia/Jerusalem'); // "next azkara" counts from today in Israel
    await page.setRequestInterception(true);
    // Our own PDF visits must not count as visitors.
    page.on('request', (r) => void (/\/_vercel\/|registerSW/.test(r.url()) ? r.abort() : r.continue()));
    // The name is handed to the page inside the browser, so it never appears in a web address or a log.
    await page.evaluateOnNewDocument((q) => history.replaceState(null, '', `/?${q}`), query.toString());
    // The photo too: it exists only in this browser, which closes when the file is ready.
    if (photo) {
      await page.evaluateOnNewDocument((name, photo) => {
        try { sessionStorage.setItem('azkara-photo', JSON.stringify({ name, photo })); } catch { /* the blank first page has no storage */ }
      }, name, photo);
    }
    await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle0', timeout: 30_000 });
    await page.waitForSelector('#kaddish', { timeout: 10_000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
    });
    const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true, outline: true });
    return new Response(pdf as Uint8Array<ArrayBuffer>, {
      headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' },
    });
  } finally {
    await browser.close();
  }
}
