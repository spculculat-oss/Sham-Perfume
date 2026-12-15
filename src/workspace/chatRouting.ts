import { shouldUseAutonomousAgent } from '../utils/agentIntent';
import { needsLiveWeb } from '../utils/liveWeb';

export interface WorkspaceChatRoute {
  /** The regular workspace endpoint will search first, then stream the written answer. */
  useWeb: boolean;
  /** Only autonomous research turns use the slower, non-streaming agent protocol. */
  useAgent: boolean;
}

/**
 * The composer’s web chip is a search preference, not an instruction to run the multi-step agent.
 * Live questions and an explicitly enabled/forced web search stay on the streaming workspace path;
 * explicit research tasks still use the agent when the visitor has not selected that faster path.
 */
export function workspaceChatRoute(
  message: string,
  { webEnabled = false, forceWeb = false }: { webEnabled?: boolean; forceWeb?: boolean } = {},
): WorkspaceChatRoute {
  const live = needsLiveWeb(message);
  const autonomousIntent = shouldUseAutonomousAgent(message);
  const directSearch = webEnabled || forceWeb || live;
  return {
    useWeb: directSearch || autonomousIntent,
    useAgent: autonomousIntent && !directSearch,
  };
}
