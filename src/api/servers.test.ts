import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { DEMO_SERVER } from '@/mocks/fixtures';
import { server as mockServer } from '@/mocks/node';
import { checkServerAddress, setUpServer } from './servers';

const ADDRESS = 'http://jellyfin.test:8096';

describe('checkServerAddress', () => {
  it('accepts a supported Jellyfin server', async () => {
    const result = await checkServerAddress(ADDRESS);
    expect(result).toEqual({
      ok: true,
      server: {
        id: DEMO_SERVER.Id,
        name: DEMO_SERVER.ServerName,
        url: ADDRESS,
        version: DEMO_SERVER.Version,
      },
    });
  });

  it('rejects servers older than 10.10', async () => {
    mockServer.use(
      http.get('*/System/Info/Public', () =>
        HttpResponse.json({ ...DEMO_SERVER, Version: '10.9.11' }),
      ),
    );
    expect(await checkServerAddress(ADDRESS)).toEqual({
      ok: false,
      reason: 'unsupportedVersion',
      version: '10.9.11',
    });
  });

  it('accepts the new 12.x version scheme', async () => {
    mockServer.use(
      http.get('*/System/Info/Public', () =>
        HttpResponse.json({ ...DEMO_SERVER, Version: '12.0.1' }),
      ),
    );
    expect(await checkServerAddress(ADDRESS)).toMatchObject({ ok: true });
  });

  it('recognizes other software answering on the address', async () => {
    mockServer.use(
      http.get('*/System/Info/Public', () =>
        HttpResponse.json({ ...DEMO_SERVER, ProductName: 'Something else' }),
      ),
    );
    expect(await checkServerAddress(ADDRESS)).toEqual({ ok: false, reason: 'notJellyfin' });
  });

  it('reports unreachable servers', async () => {
    mockServer.use(http.get('*/System/Info/Public', () => HttpResponse.error()));
    expect(await checkServerAddress(ADDRESS)).toEqual({ ok: false, reason: 'unreachable' });
  });

  it('reports servers that still need the setup wizard', async () => {
    mockServer.use(
      http.get('*/System/Info/Public', () =>
        HttpResponse.json({ ...DEMO_SERVER, StartupWizardCompleted: false }),
      ),
    );
    expect(await checkServerAddress(ADDRESS)).toEqual({ ok: false, reason: 'setupIncomplete' });
  });

  it('rejects empty input without a request', async () => {
    expect(await checkServerAddress('   ')).toEqual({ ok: false, reason: 'invalidAddress' });
  });
});

describe('setUpServer', () => {
  /** The container: takes the address, then answers with this state (docker/entrypoint.sh). */
  const container = (state: string, version = '') => {
    let sent: string[] = [];
    mockServer.use(
      http.put('*/setup/server', async ({ request }) => {
        sent = (await request.text()).split('\n');
        return new HttpResponse(null, { status: 201 });
      }),
      http.get('*/setup/status', () => HttpResponse.json({ id: Number(sent[0]), state, version })),
    );
    return () => sent.slice(1);
  };

  it('sends the usual variants of the address and succeeds when one was kept', async () => {
    const sent = container('ok');
    expect(await setUpServer('192.168.1.10')).toBeNull();
    expect(sent()).toContain('http://192.168.1.10:8096/');
    expect(sent().at(-1)).toBe('');
  });

  it('passes on what is wrong', async () => {
    container('unsupportedVersion', '10.9.11');
    expect(await setUpServer(ADDRESS)).toEqual({
      reason: 'unsupportedVersion',
      version: '10.9.11',
    });
    container('notJellyfin');
    expect(await setUpServer(ADDRESS)).toEqual({ reason: 'notJellyfin' });
    expect(await setUpServer('  ')).toEqual({ reason: 'invalidAddress' });
  });

  it('goes on when another device has chosen the server meanwhile', async () => {
    mockServer.use(http.put('*/setup/server', () => new HttpResponse(null, { status: 405 })));
    expect(await setUpServer(ADDRESS)).toBeNull();
  });
});
