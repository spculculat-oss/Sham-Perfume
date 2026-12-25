import type { AgentDocument } from '../types/agent';
import { trackInsight } from './insightsTracker';
import type { SupportedLanguage } from '../types/i18n';
import { budgetsToHome } from './chatPrices';
import { chatMoney, currentDisplayCurrency, followEntryCountry } from './storeCheckout';
import { removeMediaBlocks } from './mediaBlock';
import { findFormulaBlocks } from './aiFormulaExtractor';
import { greetingKind, greetingReply } from './shaheenGreeting';
import { quickAnswer } from './shaheenQuickApps';
import { needsImageEdit, needsImageGeneration, shouldUseAutonomousAgent } from './agentIntent';
import { maskSensitive } from './ownerAuthority';
import { browserMemory, type OfflineAnswer, type OfflineMemory } from './browserMemory';
import { isSourcesFollowUp, requestedSourcesReply } from './chatSources';
import { offlineNote } from './shaheenMemory';
import { understoodNote } from './shaheenSpelling';
import { meantText, planTypedTurn, savedTypedFixes, saveTypedFix, typedNote, type TypedPending } from './typedFix';
import { heardNote } from './heardFix';
import { ApiError, isStaticHosting, requestApi, visitorId, type ChatResponse } from './api';
import { savedDialectChoice } from './arabicDialect';
import { compareLegacyContext, createUnifiedConversationContext, shaheenMessageToUnifiedTurn } from './unifiedConversationContext';
import { selectRelevantExchangeIndices } from './conversationRecall';
import { forgetDrawings, freshReplies } from './shaheenDrawings';
import { IMAGE_READ, defaultFileQuestion, defaultImageQuestion, fileTurn, imageTurn, imageWords, parseImageDataUrl, withImageText, type FileReading, type ImageReading } from './imageReading';
import { readOnDevice } from './browserOcr';
import { readPictureText, readScannedPages } from './attachmentPick';
import { CHAT_STORAGE_KEY, clearChatSession, DEFAULT_WELCOME_MESSAGE, isChatMessage,
  loadStoredChatSession, saveChatSession, type ChatMessage, type ShaheenProvider } from './chatStorage';

/** Visitor-facing response modes (engine ids are still accepted by the API but never shown). */
export type ShaheenModelChoice = 'auto' | 'fast' | 'deep' | 'council' | ShaheenProvider;
const TURN_LIMIT = 4000;

/**
 * Long answers (a full formula is often > 4000 chars) used to stop the history loop, so Shaheen lost
 * the whole conversation right after its most useful reply. Shorten them instead, keeping the
 * machine-readable formula block when there is one.
 */
export function compactTurn(text: string): string {
  if (text.length <= TURN_LIMIT) return text;
  // The visual-aid topics are disposable: drop them rather than leave a half-cut block behind.
  text = removeMediaBlocks(text).trimEnd();
  if (text.length <= TURN_LIMIT) return text;
  const spans = findFormulaBlocks(text);
  const span = spans.filter((s) => s.formula).pop() || spans.pop();
  const formula = span && text.slice(span.start, span.end);
  const tail = formula && formula.length <= 1800 ? `\n…\n${formula}` : '\n…';
  return text.slice(0, TURN_LIMIT - tail.length).trimEnd() + tail;
}

/** `busy`: the server asked to come back shortly (many visitors at once) and the store is retrying by itself. */
interface Snapshot { messages: ChatMessage[]; isLoading: boolean; busy?: boolean; daysRemaining: number; expiresAt: number }
/** Automatic retries when Shaheen answers "busy" (503 SHAHEEN_BUSY), honouring Retry-After. */
export const BUSY_RETRIES = 3;
const busyDelay = (error: ApiError, attempt: number) =>
  Math.min(30_000, (error.retryAfterMs ?? 4000 * 2 ** attempt)) * (0.8 + Math.random() * 0.4);
const wait = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});
interface SendOptions {
  text: string; model: ShaheenModelChoice; language: SupportedLanguage;
  errorText: (error: unknown) => string;
  agent?: boolean; documents?: AgentDocument[]; webSearch?: boolean;
  /**
   * «سؤال مش مهمة»: the message came from a page (the designers' material panel) that just wants Shaheen's answer as
   * conversation. It must never be turned into an autonomous agent task — a long, structured question would burn the
   * agent's step budget and come back as «الوكيل لم يكمل المهمة».
   */
  plain?: boolean;
  /** «شاهين يقرا الصور»: a picture with the question — `dataUrl` to read now, or `reading` already read (a retry). */
  image?: { dataUrl?: string; thumb: string; name?: string; reading?: ImageReading };
  /** «استقبال الملفات»: a document with the question — its text, or its scanned pages to read, or `reading` (a retry). */
  file?: { name: string; text?: string; pages?: number; scans?: string[]; reading?: FileReading };
  /** «التحدث مع شاهين»: a spoken turn (the reply is read aloud); `interrupted` = what he had said when cut off. */
  voice?: { interrupted?: string;
    /** «شاهين يصحح اللي اتسمع غلط»: words heard as others and read as the word meant (shown under his message). */
    heard?: { from: string; to: string; confirmed?: boolean }[] };
}

/**
 * When the server cannot answer (no connection, server down, every engine busy or out of quota) Shaheen
 * answers from memory instead of an error. Not for a question the server refused (bad request, rate
 * limit…) or when the administration turned Shaheen off.
 */
export function canAnswerFromMemory(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true; // network failure, timeout, a non-JSON page
  if (error.code === 'SHAHEEN_DISABLED') return false;
  return error.status >= 500 || error.status === 408 || error.code === 'SHAHEEN_BUSY';
}

export function chatHistory(messages: ChatMessage[]) {
  type HistoryTurn = { role: 'user' | 'assistant'; text: string; sources?: ChatMessage['sources'] };
  const candidates: HistoryTurn[] = [];
  const latestAssistantIndex = messages.reduce((last, message, index) => message.role === 'assistant' ? index : last, -1);
  for (let index = 0; index < messages.length; index++) {
    const message = messages[index];
    if (message.id === 'welcome' || message.kind === 'error' || message.id.startsWith('bot-err-') ||
      message.id.startsWith('err-') || message.id.startsWith('expired-notice-')) continue;
    // The «🎧 سمعت … وفهمتها …» line under a spoken message is for the visitor, not part of what he said; under a typed
    // one, «✍️ فهمت سؤالك كده: «…»» holds what he meant (that is what the conversation carries).
    const said = message.role === 'user' ? withImageText(meantText(message.text), message.image?.text ?? message.file?.text, TURN_LIMIT) : message.text;
    const text = compactTurn(said.trim());
    if (!text) continue;
    const sources = message.role === 'assistant' && index === latestAssistantIndex ? message.sources : undefined;
    candidates.push({ role: message.role, text, ...(sources?.length ? { sources } : {}) });
  }

  // Keep a 16-turn recent tail and use the remaining request budget for up to four older,
  // complete exchanges (8 turns). Retrieval is local, extractive, same-chat only, and skips
  // likely contact/payment data. This preserves the API's 24-turn / 16k-character contract:
  // the tail plus the recalled turns are cut down to 24 turns and 16 000 characters here, so a
  // caller can never send more than the server accepts (tests/chatStore.test.ts pins both).
  const tailCount = 16;
  let tailStart = Math.max(0, candidates.length - tailCount);
  let tailSize = candidates.slice(tailStart).reduce((sum, turn) => sum + turn.text.length, 0);
  // The tail is cut only by the server's own ceiling (16 000 characters): the 16 most recent turns stay whole
  // whenever they fit, and recall gets whatever is left over — never a trade that squeezes the live conversation.
  while (tailStart < candidates.length - 1 && tailSize > 16000) {
    tailSize -= candidates[tailStart].text.length;
    tailStart++;
  }
  const latestQuestion = [...candidates].reverse().find((turn) => turn.role === 'user')?.text ?? '';
  const recalled = selectRelevantExchangeIndices(
    candidates,
    latestQuestion,
    { recentTurnCount: candidates.length - tailStart, maxTurns: 8, maxChars: 6000 },
  );
  const tail = Array.from({ length: candidates.length - tailStart }, (_, i) => tailStart + i);
  // Recall first: an old exchange is worth recalling only if it still fits after the recent tail.
  const room = { turns: Math.max(0, 24 - tail.length), chars: Math.max(0, 16000 - tailSize) };
  const recalledFit = recalled
    .filter((index) => room.turns > 0 && candidates[index].text.length <= room.chars)
    .sort((a, b) => a - b)
    .filter((index) => { const cost = candidates[index].text.length; if (room.turns <= 0 || cost > room.chars) return false; room.turns -= 1; room.chars -= cost; return true; });
  const selected = new Set([...recalledFit, ...tail]);
  const history = [...selected].sort((a, b) => a - b).map((index) => candidates[index]);
  // Shadow-only: snapshot the browser's available transcript alongside the bounded request history.
  // It is neither persisted nor logged, and comparison summaries never contain message text.
  try {
    const unifiedShadow = createUnifiedConversationContext({
      surface: 'shaheen',
      turns: messages.map((message) => shaheenMessageToUnifiedTurn(message)),
    });
    void compareLegacyContext(history, unifiedShadow);
  } catch { /* Shadow-only failures must never affect the answer path. */ }
  return history;
}

/**
 * «ترشيح المتجر»:  a shopping question («عايز عطر هدية بـ 500») that no engine could answer still gets the store's own
 * picks — real product pages — clearly labelled as an automatic pick, never as the expert's opinion. Formula and ratio
 * questions are left to the expert (a product list is not an answer to «اعمل لي تركيبة»).
 */
export type CatalogFallback = (text: string, lang: SupportedLanguage, history?: { role: 'user' | 'assistant'; text: string }[]) => Promise<string | undefined>;
const SHOPPING = /(?:عايز|عاوز|محتاج|بدور|أدور|ادور|ابحث|أبحث|رشح|رشّح|اقترح|انصحني|نصيحة)[^\n]{0,24}(?:عطر|ريحة|رائحة|برفان|بارفان|برفيوم)|هدية|هديه|بكام|سعر|اشتري|أشتري|شراء|المتجر|\b(?:buy|recommend|suggest|gift|price|shop|looking for)\b/i;
const NOT_SHOPPING = /نسب|تركيب|اعمل|أعمل|اصنع|خلطة|خلطه|معادلة|تخفيف|formula|ratio|blend|make my own|dilut/i;
export const isShoppingQuestion = (text: string) => SHOPPING.test(text) && !NOT_SHOPPING.test(text);

interface CatalogPick { product: { name: { ar: string; en: string }; slug: string; inStock: boolean }; why: string }
/** The fallback message: up to three in-stock picks with links, and an honest line saying what it is. */
export function catalogReply(picks: CatalogPick[], lang: SupportedLanguage, link: (slug: string) => string | undefined): string | undefined {
  const shown = picks.filter((p) => p.product.inStock).slice(0, 3);
  if (!shown.length) return undefined;
  const ar = lang === 'ar';
  const lines = shown.map(({ product, why }) => {
    const name = (ar ? product.name.ar : product.name.en) || product.name.en || product.name.ar;
    const url = link(product.slug);
    return `- ${url ? `[${name.replace(/[[\]]/g, '')}](${url})` : `**${name}**`}${why ? ` — ${why}` : ''}`;
  });
  return ar
    ? `دي ترشيحات من منتجات المتجر على حسب كلامك:\n\n${lines.join('\n')}\n\n_ترشيح من فلتر المتجر على حسب كلامك — راجع تفاصيل كل منتج قبل ما تختار._`
    : `Here are picks from the store's products based on your words:\n\n${lines.join('\n')}\n\n_Picked by the store filter from your words — check each product's details before choosing._`;
}

/** A product page as a full https link from wherever the chat runs (none on a plain-http dev page). */
const pageLink = (productPageUrl: (slug: string) => string) => (slug: string) => {
  const base = typeof location !== 'undefined' ? location.href : '';
  try { const url = new URL(productPageUrl(slug), base || undefined).href; return url.startsWith('https://') ? url : undefined; } catch { return undefined; }
};

/**
 * Default: «عقل شاهين الموصول» on the static catalogue the store page uses (loaded only when needed) — real products
 * with their price, notes and why they fit, read with the conversation before; the plain filter list if that fails.
 */
export const storeCatalogFallback: CatalogFallback = async (text, lang, history = []) => {
  const { loadStoreCatalog, localSuggestion, productPageUrl } = await import('./liveStore');
  const products = await loadStoreCatalog();
  const link = pageLink(productPageUrl);
  const brain = await import('./shaheenBrain').catch(() => undefined);
  const ctx = brain?.withContext(text, history);
  const seller = ctx ? await import('./shaheenSeller').catch(() => undefined) : undefined;
  const pitch = ctx ? await import('./shaheenPitch').catch(() => undefined) : undefined;
  const linked = ctx && (seller?.salesAnswer(products, ctx, lang, link) || pitch?.productAnswer(products, ctx, lang, link) || brain?.storeAnswer(products, ctx, lang, link))?.reply;
  return linked ?? catalogReply(localSuggestion(products, text, lang).picks, lang, link);
};

/** Under a formula he designed in the browser: the store's ready perfumes that share its notes. */
const designWithStore = async (text: string, lang: SupportedLanguage, previous?: string): Promise<string | undefined> => {
  // A cosmetic formula (cream, serum, balm …) first: the perfume designer steps aside for it.
  const cosmetic = await import('./cosmeticFormulator').then((m) => m.cosmeticFor(text, lang)).catch(() => undefined);
  if (cosmetic) return cosmetic.reply;
  const d = await import('./shaheenDesigner').then((m) => m.designFor(text, lang, previous)).catch(() => undefined);
  if (!d?.design) return d?.reply;
  try {
    const [{ loadStoreCatalog, productPageUrl }, brain] = await Promise.all([import('./liveStore'), import('./shaheenBrain')]);
    return d.reply + brain.designStoreNote(await loadStoreCatalog(), d.design, d.lang, pageLink(productPageUrl));
  } catch { return d.reply; }
};

/** One synchronous owner for both chat surfaces: no effect-driven rebroadcast loops. */
/** «عيون شاهين»: reads the words of a picture on the visitor's own device when the platform can't. */
export type DeviceReader = (dataUrl: string, lang: SupportedLanguage, signal?: AbortSignal) => Promise<ImageReading | undefined>;
export function createChatStore(request: typeof requestApi = requestApi, pause: typeof wait = wait, memory: OfflineMemory = browserMemory,
  catalog: CatalogFallback = storeCatalogFallback, deviceReader: DeviceReader = readOnDevice) {
  let snapshot: Snapshot | undefined;
  let controller: AbortController | undefined;
  let generation = 0;
  let sequence = 0;
  /** «قصدك «عنبر»؟» asked about a typed word: the answer («أيوه» / «لا») decides what is sent. */
  let typedPending: TypedPending | null = null;
  const listeners = new Set<() => void>();
  const getSnapshot = (): Snapshot => snapshot ??= { ...loadStoredChatSession(), isLoading: false };
  const publish = (next: Snapshot, persist = true) => {
    next = { ...next, messages: next.messages.slice(-200) };
    snapshot = next;
    if (persist) saveChatSession(next.messages);
    listeners.forEach((listener) => listener());
  };
  const syncStorage = (event: StorageEvent) => {
    // A full localStorage wipe also clears the conversation.
    if (event.key !== CHAT_STORAGE_KEY && event.key !== null) return;
    // Another open tab of the site merely saving its own chat used to abort the question in flight here,
    // so the answer silently never came. While waiting, only a real clear (key removed) cancels it.
    if (controller && event.key === CHAT_STORAGE_KEY && typeof event.newValue === 'string') return;
    controller?.abort(); generation++;
    publish({ ...loadStoredChatSession(), isLoading: false }, false);
  };
  const expire = () => {
    const current = getSnapshot();
    if (current.expiresAt <= Date.now()) {
      controller?.abort(); generation++;
      clearChatSession();
      publish({ ...loadStoredChatSession(), isLoading: false }, false);
    } else {
      const daysRemaining = Math.ceil((current.expiresAt - Date.now()) / 86400000);
      if (daysRemaining !== current.daysRemaining) publish({ ...current, daysRemaining }, false);
    }
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  const store = {
    getSnapshot,
    subscribe(listener: () => void) {
      expire();
      listeners.add(listener);
      if (listeners.size === 1) {
        if (typeof window !== 'undefined') window.addEventListener('storage', syncStorage);
        timer = setInterval(expire, 60000);
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          if (typeof window !== 'undefined') window.removeEventListener('storage', syncStorage);
          clearInterval(timer);
        }
      };
    },
    setMessages(update: ChatMessage[] | ((messages: ChatMessage[]) => ChatMessage[])) {
      const current = getSnapshot();
      const messages = typeof update === 'function' ? update(current.messages) : update;
      if (messages !== current.messages) publish({ ...current, messages });
    },
    clear() {
      controller?.abort(); generation++; typedPending = null;
      clearChatSession();
      forgetDrawings();
      publish({ ...loadStoredChatSession(), messages: [DEFAULT_WELCOME_MESSAGE], isLoading: false });
    },
    /** Re-asks the question behind a trailing error bubble (removes both, then sends again). */
    cancel() {
      controller?.abort(); generation++;
      publish({ ...getSnapshot(), isLoading: false, busy: false });
    },
    async retry(options: Omit<SendOptions, 'text'>) {
      const current = getSnapshot();
      const last = current.messages[current.messages.length - 1];
      if (current.isLoading || !last || last.kind !== 'error') return false;
      const userIndex = current.messages.length - 2;
      const question = current.messages[userIndex];
      if (!question || question.role !== 'user') return false;
      publish({ ...current, messages: current.messages.slice(0, userIndex) });
      const image = question.image ? { thumb: question.image.thumb, ...(question.image.name ? { name: question.image.name } : {}),
        ...(question.image.text !== undefined || question.image.description ? { reading: { text: question.image.text || '', ...(question.image.description ? { description: question.image.description } : {}), source: question.image.source || 'ai' } as ImageReading } : {}) } : undefined;
      const file = question.file ? { name: question.file.name, ...(question.file.text !== undefined
        ? { reading: { name: question.file.name, text: question.file.text, ...(question.file.pages ? { pages: question.file.pages } : {}), source: question.file.source || 'text' } as FileReading } : {}) } : undefined;
      return store.send({ ...options, text: meantText(question.text), ...(image ? { image } : {}), ...(file ? { file } : {}) });
    },
    async send(options: SendOptions) {
      expire();
      const current = getSnapshot();
      const picture = options.image && (options.image.reading || parseImageDataUrl(options.image.dataUrl)) ? options.image : undefined;
      const doc = !picture && options.file && (options.file.reading || options.file.text?.trim() || options.file.scans?.length) ? options.file : undefined;
      const attached = Boolean(picture || doc);
      const typedText = options.text.trim() || (picture ? defaultImageQuestion(options.language) : doc ? defaultFileQuestion(options.language) : '');
      if (!typedText || typedText.length > 4000 || current.isLoading) return false;
      const timestamp = () => new Date().toLocaleTimeString(options.language, { hour: '2-digit', minute: '2-digit' });
      const id = (role: string) => `${role}-${Date.now()}-${++sequence}`;
      // «شاهين يتدارك أخطاء الكتابة»: a typed message is read again first — the English keyboard («u'v ukfv» → «عطر
      // عنبر»), a missing, extra or doubled letter («ياسمبن» → «ياسمين») — and the visitor sees what Shaheen understood
      // under his message. Not sure about a perfume word: «قصدك «عنبر»؟» first, and nothing is sent until he answers.
      // (A spoken turn was already read by the voice mode.)
      let text = typedText; let typedRead = '';
      if (!options.voice && !attached) {
        const choice = options.language === 'ar' ? savedDialectChoice() : 'auto';
        const plan = planTypedTurn(typedText, { pending: typedPending, language: options.language, learned: savedTypedFixes(), ...(choice !== 'auto' ? { dialect: choice } : {}) });
        typedPending = null;
        if (plan.action === 'ask') {
          typedPending = plan.pending;
          publish({ ...current, messages: [...current.messages,
            { id: id('user'), role: 'user', text: typedText, timestamp: timestamp() },
            { id: id('bot-ask'), role: 'assistant', text: plan.say, timestamp: timestamp(),
              aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' } }] });
          return true;
        }
        if (plan.learn) saveTypedFix(plan.learn.from, plan.learn.to);
        text = plan.text || typedText;
        if (plan.changed) typedRead = typedNote(options.language, text);
      }
      // A spoken message whose words Shaheen corrected shows what he heard and what he understood under it.
      const heard = options.voice?.heard || [];
      const shown = heard.length ? `${text}\n\n${heardNote(options.language, heard)}` : typedRead ? `${typedText}\n\n${typedRead}` : text;
      // A bare greeting is answered here: instant, identical on every site, and no AI quota spent on «هاي».
      const greeting = attached ? undefined : greetingKind(text);
      if (greeting) {
        publish({ ...current, messages: [...current.messages,
          { id: id('user'), role: 'user', text: shown, timestamp: timestamp() },
          { id: id('bot'), role: 'assistant', text: greetingReply(greeting, options.language), timestamp: timestamp(),
            aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' } }] });
        return true;
      }
      if (!attached && isSourcesFollowUp(text)) {
        const previousAnswer = [...current.messages].reverse().find((message) => message.role === 'assistant');
        const sources = previousAnswer?.sources || [];
        if (sources.length || isStaticHosting) {
          publish({ ...current, messages: [...current.messages,
            { id: id('user'), role: 'user', text: shown, timestamp: timestamp() },
            { id: id('bot'), role: 'assistant', text: requestedSourcesReply(sources, options.language), timestamp: timestamp(), ...(sources.length ? { sources } : {}),
              aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' } }] });
          return true;
        }
      }
      // Automatic agent routing is for explicit research and multi-step tool tasks. Simple current-fact questions
      // use /api/chat, whose server-side live-search gate already retrieves and cites news before answering.
      // Greetings, local quick calculations and ordinary one-step chat stay on the faster normal route.
      const autonomousTask = !attached && !options.plain && shouldUseAutonomousAgent(text);
      const imageEditTask = Boolean(picture?.dataUrl && needsImageEdit(text));
      const agentMode = options.agent || ((options.model !== 'council' && autonomousTask) || needsImageGeneration(text) || imageEditTask);
      // «تطبيقات شاهين السريعة»: a simple task or social check-in (alcohol dilution, oil amounts, thanks…) is
      // calculated right here — instant, no queue, no AI quota — so the engines stay free for real questions.
      const quick = agentMode || attached ? undefined : quickAnswer(text, options.language);
      if (quick) {
        publish({ ...current, messages: [...current.messages,
          // A card/ID number is not even kept in this browser's chat history (it would travel with the next turn).
          { id: id('user'), role: 'user', text: quick.app === 'privacy' ? maskSensitive(text) : shown, timestamp: timestamp() },
          { id: id('bot'), role: 'assistant', text: quick.reply, timestamp: timestamp(),
            aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' } }] });
        return true;
      }
      if (isStaticHosting) return false;
      const token = ++generation;
      controller = new AbortController();
      const userId = id('user');
      publish({ ...current, isLoading: true,
        messages: [...current.messages, { id: userId, role: 'user', text: shown, timestamp: timestamp(),
          ...(picture ? { image: { thumb: picture.thumb, ...(picture.name ? { name: picture.name } : {}) } } : {}),
          ...(doc ? { file: { name: doc.name.slice(0, 120), ...(doc.pages ? { pages: doc.pages } : {}) } } : {}) }] });
      const signal = controller.signal;
      const history = chatHistory(current.messages);
      // «شاهين يقرا الصور»: the picture is read first (the platform's eyes, then his own on this device), and what was
      // read is kept under his message — the picture itself is not kept anywhere.
      let reading: ImageReading | undefined = imageEditTask ? undefined : picture?.reading;
      // An explicit edit uses the attached pixels as an input to the image generator, not as a document to OCR first.
      if (picture && !imageEditTask && !reading && picture.dataUrl) {
        reading = await readPictureText(picture.dataUrl, options.language, { request, device: deviceReader, signal });
        if (generation !== token) return false;
      }
      // «استقبال الملفات»: a document's text was read in the browser; a scanned one's pages are read now, like pictures.
      let fileReading: FileReading | undefined = doc?.reading || (doc?.text?.trim() ? { name: doc.name, text: doc.text.trim(), ...(doc.pages ? { pages: doc.pages } : {}), source: 'text' } : undefined);
      if (doc && !fileReading && doc.scans?.length) {
        const scanned = await readScannedPages(doc.scans, options.language, { request, device: deviceReader, signal });
        if (generation !== token) return false;
        if (scanned) fileReading = { name: doc.name, text: scanned.text, ...(doc.pages ? { pages: doc.pages } : {}), source: scanned.source };
      }
      if (doc) {
        const words = imageWords(options.language);
        if (!fileReading || !fileReading.text.trim()) {
          publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, { id: id('bot'), role: 'assistant', text: fileReading ? `${words.noText}.` : words.fileFailed, timestamp: timestamp(),
            aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' } }] });
          return true;
        }
        const kept = fileReading;
        publish({ ...getSnapshot(), messages: getSnapshot().messages.map((m) => (m.id === userId && m.file ? { ...m, file: { ...m.file,
          text: kept.text.slice(0, IMAGE_READ.keptChars), source: kept.source } } : m)) });
      }
      if (picture && !imageEditTask) {
        const words = imageWords(options.language);
        const shaheenSays = (say: string) => {
          publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, { id: id('bot'), role: 'assistant', text: say, timestamp: timestamp(),
            aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' } }] });
          return true;
        };
        if (!reading || (!reading.text && !reading.description)) return shaheenSays(reading ? `${words.noText}.` : words.failed);
        const kept = reading;
        publish({ ...getSnapshot(), messages: getSnapshot().messages.map((m) => (m.id === userId && m.image ? { ...m, image: { ...m.image,
          text: kept.text, ...(kept.description ? { description: kept.description } : {}), source: kept.source } } : m)) });
      }
      // «شاهين بعملة بلدك»: the visitor's own money («moins de 30 €») reaches the brain in the store's pounds.
      const ownWords = budgetsToHome(text, currentDisplayCurrency(options.language), options.language);
      // (only his own words are converted — the numbers written in his picture stay as they are)
      const brainText = reading ? imageTurn(ownWords, reading) : fileReading ? fileTurn(ownWords, fileReading) : ownWords;
      trackInsight('chat', { text }); // «خزنة فهم الزوار» (with consent; secrets, e-mails and numbers never kept)
      // «دولة الدخول قبل الرد»: the page's country and currency travel too; the server checks where he is entering
      // from and writes the reply's prices in that country's currency (and tells us which country it was).
      const money = chatMoney(options.language);
      // «لهجات شاهين»: his own dialect pick ('auto' = the server reads it from his words and his country), and
      // whether this turn is spoken.
      const talk = { ...(options.language === 'ar' ? { dialect: savedDialectChoice() } : {}),
        ...(options.voice ? { voice: { ...(options.voice.interrupted ? { interrupted: options.voice.interrupted.slice(-1500) } : {}),
          ...(heard.length ? { heard: heard.slice(0, 5) } : {}) } } : {}) };
      try {
        // The anonymous visitor id travels in the body, not in a custom header: a custom header needs CORS approval,
        // and a server one deploy behind would then block every question from the GitHub Pages site.
        const body = JSON.stringify({ message: brainText, model: agentMode && options.model === 'council' ? 'auto' : options.model, language: options.language,
          conversationHistory: history, visitorId: visitorId(), ...money, ...talk,
          ...(agentMode ? { documents: options.documents || [], webSearch: true, ...(options.image?.dataUrl ? { image: options.image.dataUrl } : {}) } : {}) });
        let data: ChatResponse | undefined;
        for (let attempt = 0; ; attempt++) {
          try {
            data = await request<ChatResponse>(agentMode ? '/api/agent/chat' : '/api/chat', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, signal, body,
            }, agentMode && (needsImageGeneration(text) || Boolean(options.image?.dataUrl && needsImageEdit(text))) ? 95_000 : 58_000); // image jobs need the actual generator's response window
            break;
          } catch (error) {
            // Many visitors at once: wait in line instead of showing an error (the server says how long).
            if (!(error instanceof ApiError && error.code === 'SHAHEEN_BUSY') || attempt >= BUSY_RETRIES || generation !== token) throw error;
            if (!getSnapshot().busy) publish({ ...getSnapshot(), busy: true }, false);
            await pause(busyDelay(error, attempt), signal);
            if (generation !== token) return false;
          }
        }
        if (generation !== token) return false;
        followEntryCountry(data?.country);
        const message: ChatMessage = { id: id('bot'), role: 'assistant', text: data?.reply, timestamp: timestamp(),
          toolReport: data?.toolReport, aiEngine: data?.engine, ...(data?.sources?.length ? { sources: data.sources } : {}) };
        if (!message.text?.trim() || !isChatMessage(message)) throw new Error('Invalid chat response');
        freshReplies.add(message.id); // a picture it asks for is drawn once, now — not again on every reload
        publish({ ...getSnapshot(), messages: [...getSnapshot().messages, message], isLoading: false, busy: false });
        // «ذاكرة شاهين»: this browser keeps its opening questions for the day the server cannot be reached.
        if (!agentMode && !reading && !fileReading && !history.length && options.model !== 'council') memory.learn({ question: text, lang: options.language, mode: options.model, answer: message.text });
      } catch (firstError) {
        let error: unknown = firstError;
        if (generation !== token) return false;
        // Agent failures must never fall through to ordinary chat or offline memory claiming execution.
        if (agentMode) {
          publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
            id: id('bot-err'), role: 'assistant', kind: 'error', text: options.errorText(error), timestamp: timestamp(),
          }] });
          return true;
        }
        // The chosen mode could not answer (its engines are down or out of quota) but the server is there:
        // Shaheen answers the same question in his fast mode before falling back to memory or an error.
        // (Not after a gateway timeout: the server already used its time, a second wait helps no one.)
        if (canAnswerFromMemory(error) && error instanceof ApiError && error.status !== 504 && options.model !== 'fast') {
          try {
            const fast = await request<ChatResponse>('/api/chat', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
              body: JSON.stringify({ message: brainText, model: 'fast', language: options.language, conversationHistory: history, visitorId: visitorId(), ...money, ...talk }),
            }, 30_000);
            if (generation !== token) return false;
            followEntryCountry(fast?.country);
            const message: ChatMessage = { id: id('bot'), role: 'assistant', text: fast?.reply, timestamp: timestamp(), aiEngine: fast?.engine,
              ...(fast?.sources?.length ? { sources: fast.sources } : {}) };
            if (message.text?.trim() && isChatMessage(message)) {
              freshReplies.add(message.id);
              publish({ ...getSnapshot(), messages: [...getSnapshot().messages, message], isLoading: false, busy: false });
              if (!history.length && !reading && !fileReading) memory.learn({ question: text, lang: options.language, mode: 'fast', answer: message.text });
              return true;
            }
          } catch (fastError) { error = fastError instanceof ApiError ? error : fastError; }
          if (generation !== token) return false;
        }
        // The document was read but no one could answer about it: at least what is in it, honestly labelled.
        if (fileReading && canAnswerFromMemory(error)) {
          const words = imageWords(options.language);
          const shown = fileReading.text.length > 3000 ? `${fileReading.text.slice(0, 3000)}…` : fileReading.text;
          publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
            id: id('bot'), role: 'assistant', text: `**${words.fileText} «${fileReading.name}»:**\n\n${shown}`, timestamp: timestamp(),
            aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
          }] });
          return true;
        }
        // The picture was read but no one could answer about it: at least what is written in it, honestly labelled.
        if (reading && canAnswerFromMemory(error)) {
          const words = imageWords(options.language);
          const body = reading.text ? `**${words.readText}:**\n\n${reading.text}` : `${words.noText}.`;
          publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
            id: id('bot'), role: 'assistant', text: `${body}${reading.description ? `\n\n${reading.description}` : ''}`, timestamp: timestamp(),
            aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
          }] });
          return true;
        }
        // «مصمم شاهين الذاتي»: a design request is answered by his own formula designer, right here in the browser.
        if (canAnswerFromMemory(error)) {
          const last = current.messages[current.messages.length - 1];
          const previous = last?.role === 'assistant' && last.text?.includes('sham-formula')
            ? [...current.messages].reverse().find((m) => m.role === 'user')?.text : undefined;
          const design = await designWithStore(text, options.language, previous);
          if (generation !== token) return false;
          if (design) {
            publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
              id: id('bot'), role: 'assistant', text: design, timestamp: timestamp(),
              aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
            }] });
            return true;
          }
        }
        // «شاهين ابن الناس»: a complaint, an angry visitor, wholesale, corporate gifts, a discount request, thanks, a
        // condolence or gift etiquette — answered with the store's real channels, in the browser too.
        if (canAnswerFromMemory(error)) {
          const [relations, mind] = await Promise.all([import('./shaheenRelations').catch(() => undefined), import('./shaheenBrain').catch(() => undefined)]);
          const relation = relations && mind ? relations.relationsAnswer(mind.withContext(brainText, history), options.language) : undefined;
          if (generation !== token) return false;
          if (relation) {
            publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
              id: id('bot'), role: 'assistant', text: relation.reply, timestamp: timestamp(),
              aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
            }] });
            return true;
          }
        }
        // «الربط المباشر»: the question read with the conversation before it («طب وللشتا؟»), and a wish for a perfume
        // answered from the store itself before anything else (an old answer from memory knows no product or price).
        const brain = canAnswerFromMemory(error) ? await import('./shaheenBrain').catch(() => undefined) : undefined;
        if (generation !== token) return false;
        const ctx = brain?.withContext(brainText, history);
        // «هاخده / غالي / مش متأكد» right after a reply with store products is the seller's turn.
        const sellerTurn = Boolean(brain && (ctx?.lastReply || ctx?.shownReply) && /\/p\/[a-z0-9-]+\.html/.test(`${ctx?.lastReply || ''}\n${ctx?.shownReply || ''}`) && (await import('./shaheenSeller').catch(() => undefined))?.saleMove(text));
        if (generation !== token) return false;
        const shopping = isShoppingQuestion(text) || sellerTurn || Boolean(ctx && brain?.wantsStore(ctx.text));
        if (canAnswerFromMemory(error) && shopping) {
          const picks = await catalog(brainText, options.language, history).catch(() => undefined);
          if (generation !== token) return false;
          if (picks) {
            publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
              id: id('bot'), role: 'assistant', text: picks, timestamp: timestamp(),
              aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
            }] });
            return true;
          }
        }
        const followed = ctx?.followUp ? ctx.text : text;
        // «المكتب السريع»: a science question is answered from his index — the curriculum travels with the page, so no
        // lesson file or memory file is downloaded and the answer is on screen in a fraction of a millisecond.
        if (canAnswerFromMemory(error) && memory.science && !shopping) {
          const researched = await memory.science(followed, options.language).catch(() => undefined);
          if (generation !== token) return false;
          if (researched) {
            publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
              id: id('bot'), role: 'assistant', text: researched, timestamp: timestamp(),
              aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
            }] });
            return true;
          }
        }
        // «وكيل شاهين»: no server — he still works the question out (the school's experts, his library, his memory, open
        // sources) instead of repeating the closest old answer. Shopping questions get the store's picks below.
        if (canAnswerFromMemory(error) && memory.agent && !shopping) {
          const worked = await memory.agent(followed, options.language).catch(() => undefined);
          if (generation !== token) return false;
          if (worked) {
            const answer = typeof worked === 'string' ? worked : worked.answer;
            const sources = typeof worked === 'string' ? undefined : worked.sources;
            publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
              id: id('bot'), role: 'assistant', text: answer, timestamp: timestamp(), ...(sources?.length ? { sources } : {}),
              aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
            }] });
            return true;
          }
        }
        let remembered = canAnswerFromMemory(error) ? await memory.recall(text, options.language).catch(() => undefined) : undefined;
        if (generation !== token) return false;
        // «فهم شاهين للغلطات»: nothing close as typed — the question as he understands it (a mistyped word read as the
        // word meant), with what he understood shown above the answer.
        let asked = text; let note = '';
        if (!remembered && canAnswerFromMemory(error) && memory.understand) {
          const understood = await memory.understand(text, options.language).catch(() => undefined);
          if (generation !== token) return false;
          if (understood?.changed) {
            asked = understood.text; note = understoodNote(options.language, understood);
            remembered = await memory.recall(asked, options.language).catch(() => undefined);
            if (generation !== token) return false;
          }
        }
        if (remembered) {
          publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
            id: id('bot'), role: 'assistant', text: note + remembered.answer + offlineNote(options.language, remembered.exact), timestamp: timestamp(),
            aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
          }] });
          return true;
        }
        // «مكتبة شاهين»: no server and nothing close in memory — what he knows from his lessons and encyclopaedia.
        const offline = !shopping && canAnswerFromMemory(error);
        let known = offline && memory.library ? await memory.library(asked, options.language).catch(() => undefined) : undefined;
        let knownSources: ChatMessage['sources'];
        if (generation !== token) return false;
        // «باحث شاهين»: not in his library either — he looks it up in open sources and answers naturally.
        if (!known && offline && memory.research) {
          const found = await memory.research(asked, options.language).catch(() => undefined);
          if (typeof found === 'string') known = found;
          else if (found) { known = found.answer; knownSources = found.sources; }
        }
        if (generation !== token) return false;
        if (known) {
          publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
            id: id('bot'), role: 'assistant', text: note + known, timestamp: timestamp(), ...(knownSources?.length ? { sources: knownSources } : {}),
            aiEngine: { id: 'auto', name: 'الخبير شاهين', badge: 'شاهين', provider: 'shaheen' },
          }] });
          return true;
        }
        publish({ ...getSnapshot(), isLoading: false, busy: false, messages: [...getSnapshot().messages, {
          id: id('bot-err'), role: 'assistant', kind: 'error', text: options.errorText(error), timestamp: timestamp(),
        }] });
      } finally {
        if (generation === token) controller = undefined;
      }
      return true;
    },
  };
  return store;
}
export const shaheenChatStore = createChatStore();
