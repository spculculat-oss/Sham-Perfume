import { shouldUseAutonomousAgent } from '../utils/agentIntent';
import { isContextFollowUp, type ConversationTurn } from '../utils/conversationContext';
import { isLiveWebTalk, needsLiveWeb } from '../utils/liveWeb';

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
  { webEnabled = false, forceWeb = false, history = [] }: { webEnabled?: boolean; forceWeb?: boolean; history?: readonly ConversationTurn[] } = {},
): WorkspaceChatRoute {
  const live = needsLiveWeb(message);
  // Keep a context-bound live-news follow-up on the workspace route. The server can search it
  // from the previous user topic even when this short phrase is not a standalone web query;
  // sending it to the autonomous model lane would bypass that fallback when writing engines are off.
  const contextualLiveFollowUp = isContextFollowUp(message, history) && isLiveWebTalk(message, history);
  const autonomousIntent = shouldUseAutonomousAgent(message);
  const directSearch = webEnabled || forceWeb || live || contextualLiveFollowUp;
  return {
    useWeb: directSearch || autonomousIntent,
    useAgent: autonomousIntent && !directSearch,
  };
}
