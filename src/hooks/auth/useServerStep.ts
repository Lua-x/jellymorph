import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { signOutOnServer } from '@/api/auth';
import { checkServerAddress, MINIMUM_VERSION, setUpServer } from '@/api/servers';
import { useSessionStore } from '@/api/session-store';
import { useAppConfig } from '@/config/context';
import type { ServerProblem } from '@/domain/types';
import { paths } from '@/navigation/paths';
import type { ServerStepModel } from './types';

export function useServerStep(): ServerStepModel {
  const config = useAppConfig();
  const navigate = useNavigate();
  const servers = useSessionStore((state) => state.servers);
  const sessions = useSessionStore((state) => state.sessions);
  const upsertServer = useSessionStore((state) => state.upsertServer);
  const selectServer = useSessionStore((state) => state.selectServer);
  const removeServer = useSessionStore((state) => state.removeServer);
  const [problem, setProblem] = useState<ServerProblem | null>(null);

  const check = useMutation({
    mutationFn: checkServerAddress,
    onSuccess: (result) => {
      if (!result.ok) {
        setProblem(result);
        return;
      }
      const server = upsertServer(result.server);
      selectServer(server.id);
      void navigate(paths.login);
    },
    onError: () => {
      setProblem({ reason: 'unreachable' });
    },
  });

  const setup = useMutation({
    mutationFn: setUpServer,
    onSuccess: (found) => {
      // From here on the container answers with the server, so the app starts over.
      if (found) setProblem(found);
      else window.location.assign(paths.home);
    },
    onError: () => {
      setProblem({ reason: 'unreachable' });
    },
  });

  return {
    step: 'server',
    // What this browser remembers from before does not choose the server for everybody.
    servers: config.setup
      ? []
      : [...servers]
          .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
          .map((server) => ({ ...server, removable: !server.fixed })),
    initialAddress: config.jellyfinUrl ?? '',
    // Stays busy until the page has started over.
    checking: check.isPending || setup.isPending || (setup.isSuccess && setup.data === null),
    problem,
    minimumVersion: MINIMUM_VERSION,
    forEveryDevice: config.setup,
    connect: (address) => {
      setProblem(null);
      (config.setup ? setup : check).mutate(address);
    },
    choose: (serverId) => {
      selectServer(serverId);
      void navigate(paths.login);
    },
    remove: (serverId) => {
      const server = servers.find((candidate) => candidate.id === serverId);
      if (server) {
        for (const session of sessions.filter((candidate) => candidate.serverId === serverId)) {
          void signOutOnServer(server, session);
        }
      }
      removeServer(serverId);
    },
  };
}
