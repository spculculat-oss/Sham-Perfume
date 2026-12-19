import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, PhoneOff, Send, Volume2, X } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { apiUrl, isStaticHosting } from '../utils/api';
import { getSessionToken } from '../community/api';

interface LiveVoiceModalProps { open: boolean; onClose: () => void; currentLang: SupportedLanguage }
type CallState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'reconnecting' | 'error';
type TranscriptLine = { id: string; role: 'user' | 'shahin'; text: string };
type SessionResponse = { clientSecret?: string; model?: string; code?: string };

const words = (lang: SupportedLanguage) => {
  const ar = lang === 'ar';
  return {
    title: ar ? 'شاهين AI — محادثة مباشرة' : 'SHAHIN AI — Live conversation',
    start: ar ? 'ابدأ المكالمة' : 'Start conversation',
    end: ar ? 'إنهاء المكالمة' : 'End conversation',
    mute: ar ? 'كتم الميكروفون' : 'Mute microphone',
    unmute: ar ? 'تشغيل الميكروفون' : 'Unmute microphone',
    interrupt: ar ? 'أوقف الرد الصوتي' : 'Interrupt spoken reply',
    placeholder: ar ? 'اكتب رسالة لشاهين…' : 'Type a message to Shahin…',
    send: ar ? 'إرسال' : 'Send',
    retry: ar ? 'إعادة الاتصال' : 'Retry connection',
    consent: ar
      ? 'أوافق على إرسال صوتي لخدمة المحادثة المباشرة لمعالجته. لا يحفظ شام ملف الصوت أو نص المحادثة في حسابي من هذه الواجهة.'
      : 'I agree to send my audio to the live conversation service for processing. Sham does not save the audio file or transcript to my account from this interface.',
    states: ar
      ? { idle: 'جاهز', connecting: 'جارٍ الاتصال…', listening: 'شاهين بيسمعك', thinking: 'شاهين بيفكر…', speaking: 'شاهين بيتكلم', reconnecting: 'الاتصال انقطع؛ أعد المحاولة', error: 'تعذر تشغيل المكالمة' }
      : { idle: 'Ready', connecting: 'Connecting…', listening: 'Shahin is listening', thinking: 'Shahin is thinking…', speaking: 'Shahin is speaking', reconnecting: 'Connection lost; try again', error: 'Could not start the call' },
    errors: ar
      ? { member: 'سجّل الدخول أولًا لاستخدام شاهين الصوتي.', missing: 'خدمة الصوت المباشر غير مهيأة على الخادم حاليًا.', limit: 'وصلت إلى حد جلسات الصوت لهذا الوقت. حاول لاحقًا.', generic: 'تعذر بدء المحادثة الصوتية. حاول مرة أخرى بعد قليل.', mic: 'اسمح باستخدام الميكروفون ثم حاول مرة أخرى.', unsupported: 'المتصفح لا يدعم الاتصال الصوتي المباشر.' }
      : { member: 'Sign in to use live Shahin voice.', missing: 'Live voice is not configured on the server.', limit: 'You have reached the live voice session limit. Please try again later.', generic: 'Could not start the live conversation. Please try again.', mic: 'Allow microphone access, then try again.', unsupported: 'This browser does not support live voice calls.' },
  };
};

function apiErrorMessage(code: string | undefined, lang: SupportedLanguage, fallback: string): string {
  if (code === 'MEMBER_REQUIRED') return words(lang).errors.member;
  if (code === 'VOICE_NOT_CONFIGURED') return words(lang).errors.missing;
  if (code === 'VOICE_SESSION_LIMIT') return words(lang).errors.limit;
  return fallback;
}

export const ShaheenLiveVoiceModal: React.FC<LiveVoiceModalProps> = ({ open, onClose, currentLang }) => {
  const t = words(currentLang);
  const [state, setState] = useState<CallState>('idle');
  const [muted, setMuted] = useState(false);
  const [consented, setConsented] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const audioRef = useRef<HTMLAudioElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const channelRef = useRef<RTCDataChannel | null>(null);
  const generationRef = useRef(0);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const release = useCallback(() => {
    generationRef.current += 1;
    channelRef.current?.close();
    channelRef.current = null;
    peerRef.current?.getSenders().forEach((sender) => { try { sender.track?.stop(); } catch { /* already stopped */ } });
    peerRef.current?.close();
    peerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (audioRef.current) audioRef.current.srcObject = null;
    setMuted(false);
    setState('idle');
  }, []);

  useEffect(() => () => release(), [release]);
  useEffect(() => { if (!open) release(); }, [open, release]);
  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);

  const appendTranscript = useCallback((role: TranscriptLine['role'], id: string, text: string, append = false) => {
    if (!text) return;
    setLines((previous) => {
      const index = previous.findIndex((line) => line.id === id && line.role === role);
      if (index < 0) return [...previous, { id, role, text }].slice(-60);
      return previous.map((line, i) => i === index ? { ...line, text: append ? line.text + text : text } : line);
    });
  }, []);

  const onRealtimeEvent = useCallback((raw: MessageEvent<string>) => {
    let event: Record<string, unknown>;
    try { event = JSON.parse(raw.data) as Record<string, unknown>; } catch { return; }
    const type = String(event.type || '');
    if (type === 'input_audio_buffer.speech_started') { setState('listening'); return; }
    if (type === 'response.created') { setState('thinking'); return; }
    if (type === 'output_audio_buffer.started') { setState('speaking'); return; }
    if (type === 'output_audio_buffer.stopped' || type === 'response.done') { setState('listening'); return; }
    if (type === 'conversation.item.input_audio_transcription.completed') {
      const item = String(event.item_id || `user-${Date.now()}`);
      appendTranscript('user', item, String(event.transcript || ''));
      setState('thinking');
      return;
    }
    if (type === 'response.output_audio_transcript.delta') {
      const item = String(event.item_id || event.response_id || 'assistant-live');
      appendTranscript('shahin', item, String(event.delta || ''), true);
      return;
    }
    if (type === 'response.output_audio_transcript.done') {
      const item = String(event.item_id || event.response_id || 'assistant-live');
      appendTranscript('shahin', item, String(event.transcript || ''));
      return;
    }
    if (type === 'error') {
      const detail = event.error && typeof event.error === 'object' ? event.error as { code?: unknown } : undefined;
      setError(apiErrorMessage(String(detail?.code || ''), currentLang, t.errors.generic));
      setState('error');
    }
  }, [appendTranscript, currentLang, t.errors.generic]);

  const startCall = useCallback(async () => {
    if (isStaticHosting) { setError(t.errors.generic); setState('error'); return; }
    if (!consented) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      setError(t.errors.unsupported); setState('error'); return;
    }
    const token = getSessionToken();
    if (!token) {
      setError(t.errors.member);
      setState('error');
      onClose();
      window.dispatchEvent(new Event('sham-require-auth'));
      return;
    }
    release();
    const generation = generationRef.current;
    setError('');
    setLines([]);
    setState('connecting');
    let localStream: MediaStream | undefined;
    let peer: RTCPeerConnection | undefined;
    try {
      // Request permission in the user's click handler. No audio is kept by this component.
      localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (generation !== generationRef.current) { localStream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = localStream;
      const response = await fetch(apiUrl('/api/voice/live/session'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ language: currentLang }),
        cache: 'no-store',
      });
      const session = await response.json().catch(() => ({})) as SessionResponse;
      if (!response.ok || !session.clientSecret || !session.model) {
        if (response.status === 401) { onClose(); window.dispatchEvent(new Event('sham-require-auth')); }
        throw new Error(apiErrorMessage(session.code, currentLang, t.errors.generic));
      }
      if (generation !== generationRef.current) return;

      peer = new RTCPeerConnection();
      peerRef.current = peer;
      peer.ontrack = (event) => {
        const audio = audioRef.current;
        if (audio && event.streams[0]) {
          audio.srcObject = event.streams[0];
          void audio.play().catch(() => setError(t.errors.generic));
        }
      };
      peer.onconnectionstatechange = () => {
        if (peer?.connectionState === 'connected') setState('listening');
        else if (peer?.connectionState === 'disconnected' || peer?.connectionState === 'failed') {
          setState('reconnecting');
          setError(t.states.reconnecting);
        }
      };
      localStream.getAudioTracks().forEach((track) => { track.enabled = !mutedRef.current; peer!.addTrack(track, localStream!); });
      const channel = peer.createDataChannel('oai-events');
      channelRef.current = channel;
      channel.addEventListener('message', onRealtimeEvent as EventListener);

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const sdpResponse = await fetch(`https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(session.model)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.clientSecret}`, 'Content-Type': 'application/sdp' },
        body: offer.sdp,
      });
      if (!sdpResponse.ok) throw new Error(t.errors.generic);
      const answer = await sdpResponse.text();
      if (generation !== generationRef.current) return;
      await peer.setRemoteDescription({ type: 'answer', sdp: answer });
    } catch (cause) {
      localStream?.getTracks().forEach((track) => track.stop());
      peer?.close();
      if (peerRef.current === peer) peerRef.current = null;
      streamRef.current = null;
      channelRef.current?.close();
      channelRef.current = null;
      const message = cause instanceof Error && cause.message ? cause.message : t.errors.generic;
      if (/permission|denied|notallowed/i.test(message)) setError(t.errors.mic);
      else setError(message);
      setState('error');
    }
  }, [consented, currentLang, onClose, onRealtimeEvent, release, t.errors.generic, t.errors.member, t.errors.mic, t.errors.unsupported, t.states.reconnecting]);

  const sendText = useCallback((event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    const channel = channelRef.current;
    if (!text || channel?.readyState !== 'open') return;
    const id = `typed-${Date.now()}`;
    appendTranscript('user', id, text);
    channel.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } }));
    channel.send(JSON.stringify({ type: 'response.create', response: { output_modalities: ['audio', 'text'] } }));
    setDraft('');
    setState('thinking');
  }, [appendTranscript, draft]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    streamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !next; });
  };
  const interrupt = () => {
    if (channelRef.current?.readyState === 'open') {
      channelRef.current.send(JSON.stringify({ type: 'response.cancel' }));
      channelRef.current.send(JSON.stringify({ type: 'output_audio_buffer.clear' }));
    }
    if (audioRef.current) audioRef.current.pause();
    setState('listening');
  };

  const retryCall = () => {
    release();
    window.setTimeout(() => { void startCall(); }, 0);
  };

  if (!open) return null;
  const stateLabel = t.states[state];
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="shahin-live-title" dir={currentLang === 'ar' ? 'rtl' : 'ltr'} className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-950 px-4 py-3 text-white">
          <div><h2 id="shahin-live-title" className="font-black text-amber-200">{t.title}</h2><p role="status" className="mt-1 text-xs text-stone-300">{stateLabel}</p></div>
          <button type="button" onClick={() => { release(); onClose(); }} aria-label={currentLang === 'ar' ? 'إغلاق' : 'Close'} className="rounded-full p-2 hover:bg-white/10"><X className="h-5 w-5" /></button>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div className={`mx-auto flex size-24 items-center justify-center rounded-full border-4 transition ${state === 'speaking' ? 'border-amber-400 bg-amber-100 shadow-[0_0_50px_rgba(251,191,36,.45)]' : state === 'listening' ? 'border-emerald-400 bg-emerald-50' : 'border-stone-200 bg-stone-50'}`} aria-hidden="true">
            {state === 'connecting' ? <Loader2 className="h-8 w-8 animate-spin text-amber-700" /> : state === 'speaking' ? <Volume2 className="h-9 w-9 text-amber-800" /> : state === 'listening' ? <Mic className="h-9 w-9 text-emerald-700" /> : <span className="text-3xl">🧪</span>}
          </div>
          {!streamRef.current && <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-stone-700"><input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} className="mt-1" /><span>{t.consent}</span></label>}
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <div className="space-y-3" aria-live="polite">{lines.map((line) => <p key={line.id} className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed ${line.role === 'user' ? 'ms-auto bg-stone-100 text-stone-800' : 'me-auto bg-amber-50 text-stone-900'}`}>{line.text}</p>)}</div>
        </div>
        <audio ref={audioRef} autoPlay className="hidden" />
        {streamRef.current ? (
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-stone-200 p-3">
            <button type="button" onClick={toggleMute} aria-label={muted ? t.unmute : t.mute} className="inline-flex size-11 items-center justify-center rounded-full border border-stone-300 hover:bg-stone-100">{muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}</button>
            <button type="button" onClick={interrupt} className="rounded-full border border-stone-300 px-4 py-2 text-xs font-bold hover:bg-stone-100">{t.interrupt}</button>
            {(state === 'error' || state === 'reconnecting') && <button type="button" onClick={retryCall} className="rounded-full border border-amber-500 px-4 py-2 text-xs font-bold text-amber-900 hover:bg-amber-50">{t.retry}</button>}
            <label className="flex items-center gap-2 text-xs text-stone-600"><Volume2 className="h-4 w-4" /><input type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} aria-label={currentLang === 'ar' ? 'مستوى الصوت' : 'Volume'} /></label>
            <button type="button" onClick={() => { release(); }} className="inline-flex h-11 items-center gap-2 rounded-full bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800"><PhoneOff className="h-4 w-4" />{t.end}</button>
            <form onSubmit={sendText} className="flex w-full gap-2 pt-1"><input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} placeholder={t.placeholder} className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"/><button type="submit" disabled={!draft.trim()} aria-label={t.send} className="inline-flex size-10 items-center justify-center rounded-xl bg-stone-900 text-white disabled:opacity-40"><Send className="h-4 w-4" /></button></form>
          </div>
        ) : (
          <div className="border-t border-stone-200 p-3"><button type="button" onClick={() => { void startCall(); }} disabled={!consented || state === 'connecting' || isStaticHosting} className="mx-auto flex items-center gap-2 rounded-full bg-amber-800 px-5 py-3 text-sm font-black text-white hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-40"><Mic className="h-4 w-4" />{state === 'connecting' ? t.states.connecting : t.start}</button></div>
        )}
      </section>
    </div>
  );
};
