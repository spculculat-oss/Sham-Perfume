import type { Server } from 'node:http';

export type MediaToolCall = {
  tool: string;
  arguments: Record<string, unknown>;
  jobDir: string;
  signal: AbortSignal;
  env: Record<string, string | undefined>;
};
export type MediaMcpSession = {
  call(input: MediaToolCall): Promise<unknown>;
  close(): Promise<void>;
};
export type MediaMcpSessionContext = Pick<MediaToolCall, 'jobDir' | 'signal' | 'env'>;
export function createMcpSession(input: MediaMcpSessionContext): Promise<MediaMcpSession>;
export function callMcpTool(input: MediaToolCall): Promise<unknown>;
export function createMediaWorker(options?: {
  env?: Record<string, string | undefined>;
  executeTool?: (input: MediaToolCall) => Promise<any>;
  mcpSessionFactory?: (input: MediaMcpSessionContext) => Promise<MediaMcpSession>;
  tempRoot?: string;
  now?: () => number;
}): Server;
