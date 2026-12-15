import type { KeyObject } from 'node:crypto';

export type MediaOperation = 'probe' | 'trim' | 'compress' | 'normalize-audio';
export type MediaTicketClaims = { iss: string; aud: string; sub: string; op: MediaOperation; iat: number; exp: number; jti: string };
export const MEDIA_TICKET_TTL_SECONDS: number;
export const MEDIA_MAX_UPLOAD_BYTES: number;
export const MEDIA_OPERATIONS: readonly MediaOperation[];
export function isMediaOperation(value: unknown): value is MediaOperation;
export function mediaVerifierConfigured(env?: Record<string, string | undefined>): boolean;
export function mediaWorkerConfig(env?: Record<string, string | undefined>): { endpoint: string; signingKey: KeyObject } | null;
export function issueMediaTicket(input: { signingKey: string | KeyObject; operation: MediaOperation; subject: string; now?: number; jti?: string }): string;
export function verifyMediaTicket(token: string, input: { publicKey: string | KeyObject; now?: number }): MediaTicketClaims | null;
