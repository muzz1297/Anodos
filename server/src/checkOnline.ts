// Checks a backend that is online, from the outside:
// npm run check-online -- https://your-backend.example
const address = (process.argv[2] ?? '').replace(/\/+$/, '');

let failed = false;

const check = async (name: string, run: () => Promise<string | null>) => {
  // What went wrong, or null.
  const problem = await run().catch((error) => String(error.message ?? error));

  if (problem) failed = true;
  console.log(problem ? `✗ ${name}\n    ${problem}` : `✓ ${name}`);
};

const get = async (url: string, headers: Record<string, string> = {}) => {
  const response = await fetch(url, {
    headers,
    // A sleeping server on a free plan takes about a minute to wake up.
    signal: AbortSignal.timeout(90_000),
  });
  const text = await response.text();

  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  return text;
};

const seenIp = async (headers?: Record<string, string>) =>
  JSON.parse(await get(`${address}/health`, headers)).ip as string | undefined;

const main = async () => {
  if (!/^https?:\/\/[^/]+$/.test(address)) {
    console.error(
      'Usage: npm run check-online -- https://your-backend.example'
    );
    process.exitCode = 1;
    return;
  }

  await check('The address is encrypted (https)', async () =>
    address.startsWith('https:') ? null : 'The app needs an https address.'
  );

  await check('The server and its database work', async () => {
    await get(`${address}/health`);
    return null;
  });

  await check('The server can tell users apart by IP address', async () => {
    const real = (await get('https://api.ipify.org')).trim();
    const seen = await seenIp();

    if (seen !== real) {
      return (
        `Your IP address is ${real}, but the server sees ${seen}. Change ` +
        'TRUST_PROXY, or all users share the limit on login attempts.'
      );
    }

    // Anyone can send this header, so it must not count.
    const faked = await seenIp({ 'X-Forwarded-For': '203.0.113.7' });

    return faked === real
      ? null
      : `A faked IP address is believed (${faked}). Lower TRUST_PROXY.`;
  });

  await check('The privacy policy is complete', async () => {
    const missing = (await get(`${address}/privacy`)).match(
      /\w+ is not set/g
    );
    return missing ? `${[...new Set(missing)].join(', ')}.` : null;
  });

  await check('The page for deleting an account opens', async () => {
    await get(`${address}/delete-account`);
    return null;
  });

  if (failed) process.exitCode = 1;
};

main();
