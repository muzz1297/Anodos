import assert from 'node:assert/strict';
import { test } from 'node:test';
import { baseUrl, describeApi } from './helpers';

// As in render.yaml.
process.env.TRUST_PROXY = '3';

describeApi('Behind the proxies of the hosting company', () => {
  // Render adds the visitor's address and those of two proxies at the end.
  const ipFor = async (sent: string) => {
    const response = await fetch(`${baseUrl}/health`, {
      headers: {
        'X-Forwarded-For': `${sent}81.107.0.110, 172.71.2.3, 10.4.5.6`,
      },
    });
    return ((await response.json()) as { ip: string }).ip;
  };

  test('the server sees the address of the visitor', async () => {
    assert.equal(await ipFor(''), '81.107.0.110');
  });

  test('a faked address does not count', async () => {
    assert.equal(await ipFor('203.0.113.7,'), '81.107.0.110');
  });
});
