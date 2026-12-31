import type { Api } from '@jellyfin/sdk/lib/api';
import {
  ProductNameIssue,
  SystemInfoIssue,
  VersionUnsupportedIssue,
  type RecommendedServerInfo,
} from '@jellyfin/sdk/lib/models';
import { getSystemApi } from '@jellyfin/sdk/lib/utils/api/system-api';
import { compareVersions } from '@jellyfin/sdk/lib/utils/versioning';
import { MINIMUM_VERSION } from '@jellyfin/sdk/lib/versions';
import type { ServerProblem, ServerSummary } from '@/domain/types';
import { delay } from '@/lib/async';
import { getJellyfin } from './client';

export type ServerCheckResult =
  { ok: true; server: ServerSummary } | ({ ok: false } & ServerProblem);

export { MINIMUM_VERSION };

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function toSummary(info: RecommendedServerInfo): ServerSummary | null {
  const system = info.systemInfo;
  if (!system?.Id || !system.Version) return null;
  const name = system.ServerName?.trim() ?? '';
  return {
    id: system.Id,
    name: name === '' ? new URL(info.address).host : name,
    url: trimTrailingSlash(info.address),
    version: system.Version,
  };
}

function isSupported(version: string): boolean {
  try {
    return compareVersions(version, MINIMUM_VERSION) >= 0;
  } catch {
    return false;
  }
}

function classify(candidates: RecommendedServerInfo[]): ServerCheckResult {
  const reachable = candidates
    .filter((candidate) => candidate.systemInfo?.ProductName === 'Jellyfin Server')
    .sort((a, b) => b.score - a.score || a.responseTime - b.responseTime);

  for (const candidate of reachable) {
    const summary = toSummary(candidate);
    if (!summary) continue;
    if (!isSupported(summary.version)) continue;
    if (candidate.systemInfo?.StartupWizardCompleted === false) {
      return { ok: false, reason: 'setupIncomplete' };
    }
    return { ok: true, server: summary };
  }

  const outdated = candidates
    .flatMap((candidate) => candidate.issues)
    .find((issue): issue is VersionUnsupportedIssue => issue instanceof VersionUnsupportedIssue);
  if (outdated) return { ok: false, reason: 'unsupportedVersion', version: outdated.version };

  const answeredWithoutJellyfin = candidates.some((candidate) =>
    candidate.issues.some((issue) => issue instanceof ProductNameIssue),
  );
  if (answeredWithoutJellyfin) return { ok: false, reason: 'notJellyfin' };

  const allFailed = candidates.every((candidate) =>
    candidate.issues.some((issue) => issue instanceof SystemInfoIssue),
  );
  return { ok: false, reason: allFailed ? 'unreachable' : 'notJellyfin' };
}

/** The address variants Jellyfin servers commonly use (https first, default ports). */
function candidatesFor(input: string): string[] {
  const value = input.trim();
  if (value === '') return [];
  try {
    return getJellyfin().discovery.getAddressCandidates(value);
  } catch {
    return [];
  }
}

/** Checks what the user typed: reads /System/Info/Public and verifies the version. */
export async function checkServerAddress(input: string): Promise<ServerCheckResult> {
  const addresses = candidatesFor(input);
  if (addresses.length === 0) return { ok: false, reason: 'invalidAddress' };
  return classify(await getJellyfin().discovery.getRecommendedServers(addresses));
}

const SETUP_TIMEOUT_MS = 60_000;

/**
 * Has the container check what the user typed and keep it for every device
 * (docker/entrypoint.sh, wait_for_server). Without a problem, the next page load has the server.
 */
export async function setUpServer(input: string): Promise<ServerProblem | null> {
  const addresses = candidatesFor(input);
  if (addresses.length === 0) return { reason: 'invalidAddress' };
  const id = Date.now();
  const sent = await fetch('/setup/server', {
    method: 'PUT',
    body: [id, ...addresses, ''].join('\n'),
  });
  // Another device was faster and has already chosen the server.
  if (sent.status === 405) return null;
  if (!sent.ok) return { reason: 'unreachable' };
  for (const end = id + SETUP_TIMEOUT_MS; Date.now() < end;) {
    await delay(500);
    const response = await fetch('/setup/status', { cache: 'no-store' }).catch(() => null);
    if (!response?.ok) continue;
    const status = (await response.json()) as { id: number; state: string; version: string };
    if (status.state === 'ok') return null;
    if (status.id !== id) continue;
    switch (status.state) {
      case 'invalidAddress':
      case 'notJellyfin':
      case 'setupIncomplete':
        return { reason: status.state };
      case 'unsupportedVersion':
        return { reason: 'unsupportedVersion', version: status.version };
      default:
        return { reason: 'unreachable' };
    }
  }
  return { reason: 'unreachable' };
}

/** Checks one exact address, used for servers pinned by the deployment. */
export async function checkFixedServer(url: string): Promise<ServerCheckResult> {
  return classify(await getJellyfin().discovery.getRecommendedServers([url]));
}

/** The country chosen on the server for the metadata ("DE"); every signed-in user may read it. */
export async function fetchMetadataCountry(api: Api, signal?: AbortSignal): Promise<string> {
  const { data } = await getSystemApi(api).getConfiguration({ signal });
  return data.MetadataCountryCode ?? '';
}
