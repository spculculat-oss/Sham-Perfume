/**
 * Browser-only Shaheen memory checks. No external server, database, provider, or network.
 * Uses synthetic questions and an in-memory localStorage stand-in.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { browserMemory } from '../src/utils/browserMemory';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
  clear() { this.values.clear(); }
}

const storage = new MemoryStorage();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });

test('browser memory saves and recalls a useful answer without any server', async () => {
  storage.clear();
  const question = 'ازاي أوازن بين العود والورد في تركيبة شتوية؟';
  const answer = 'ابدأ بقاعدة عود ناعمة ثم أضف الورد تدريجياً على دفعات صغيرة، واختبر التوازن بعد التخفيف ووقت الاستقرار.';
  browserMemory.learn({ question, lang: 'ar', mode: 'auto', answer });
  const recalled = await browserMemory.recall(question, 'ar');
  assert.equal(recalled?.answer, answer);
  assert.equal(recalled?.exact, true);
  assert.ok(storage.getItem('shaheen_memory_v1'), 'the answer should be persisted in browser storage');
});

test('browser memory keeps language variants isolated', async () => {
  storage.clear();
  const question = 'How do I balance oud and rose in a winter fragrance?';
  const answer = 'Start with a restrained oud base, add rose gradually, dilute the trial, and evaluate it after resting.';
  browserMemory.learn({ question, lang: 'en', mode: 'auto', answer });
  assert.equal(await browserMemory.recall(question, 'ar'), undefined);
  assert.equal((await browserMemory.recall(question, 'en'))?.answer, answer);
});

test('browser memory never learns time-sensitive news or personal details', async () => {
  storage.clear();
  browserMemory.learn({
    question: 'ايه أحدث أخبار العطور النهارده؟',
    lang: 'ar',
    mode: 'auto',
    answer: 'هذه إجابة اختبارية طويلة بما يكفي لكنها لا ينبغي أن تحفظ لأنها تتعلق بأخبار اليوم وتتغير باستمرار.',
  });
  browserMemory.learn({
    question: 'اسمي سلمى ورقم تليفوني 01012345678',
    lang: 'ar',
    mode: 'auto',
    answer: 'هذه إجابة اختبارية طويلة بما يكفي لكنها تحتوي على معلومات شخصية ولا ينبغي الاحتفاظ بها في الذاكرة.',
  });
  assert.equal(storage.getItem('shaheen_memory_v1'), null);
});

test('browser memory is non-blocking when browser storage is unavailable', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('storage denied'); },
  });
  assert.doesNotThrow(() => browserMemory.learn({
    question: 'ازاي أوازن بين العود والورد في تركيبة شتوية؟',
    lang: 'ar',
    mode: 'auto',
    answer: 'ابدأ بقاعدة عود ناعمة ثم أضف الورد تدريجياً على دفعات صغيرة، واختبر التوازن بعد التخفيف ووقت الاستقرار.',
  }));
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
});

test('browser memory recalls an older answer after many unrelated turns', async () => {
  storage.clear();
  const target = 'ازاي أوازن بين العود والورد في تركيبة شتوية؟';
  const answer = 'ابدأ بقاعدة عود ناعمة ثم أضف الورد تدريجياً واختبر التركيبة بعد التخفيف ووقت الاستقرار.';
  browserMemory.learn({ question: target, lang: 'ar', mode: 'auto', answer });
  for (let i = 0; i < 80; i++) {
    browserMemory.learn({
      question: `ما أفضل طريقة لاختبار ثبات العطر رقم ${i}؟`,
      lang: 'ar',
      mode: 'auto',
      answer: `اختبر العينة ${i} على ورق وعلى الجلد وسجل النتيجة بعد فترات زمنية مختلفة مع مقارنة التركيز.`,
    });
  }
  const recalled = await browserMemory.recall(target, 'ar');
  assert.equal(recalled?.answer, answer);
  assert.equal(recalled?.exact, true);
});

test('expired browser memory is removed before it can be recalled or refreshed', async () => {
  storage.clear();
  const oldDate = new Date(Date.now() - 61 * 24 * 60 * 60 * 1000).toISOString();
  storage.setItem('shaheen_memory_v1', JSON.stringify({
    version: 1,
    updatedAt: oldDate,
    entries: [{
      id: 'ar|auto|ازاي احافظ على ثبات العطر',
      question: 'ازاي احافظ على ثبات العطر؟',
      lang: 'ar',
      style: 'auto',
      answer: 'احفظ العطر بعيداً عن الحرارة والضوء المباشر وأغلق العبوة جيداً بعد كل استخدام.',
      at: oldDate,
      hits: 0,
      source: 'chat',
    }],
  }));
  assert.equal(await browserMemory.recall('ازاي احافظ على ثبات العطر؟', 'ar'), undefined);
  const saved = JSON.parse(storage.getItem('shaheen_memory_v1') || '{}');
  assert.equal(saved.entries?.length, 0);
});
