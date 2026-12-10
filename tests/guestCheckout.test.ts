/**
 * «الضيف يقدر يطلب من غير حساب» — task #403.
 *
 * The server is explicit: `/api/store/checkout/direct` answers «بنك شام» orders for a guest, and its own comment
 * says «متاح للزائر أيضاً … ولا يطلب حساباً مسجلاً» (server/checkout.ts). The storefront said the opposite: the
 * sign-in button sat directly above the very InstaPay/transfer/wallet/cash methods a guest can already use, so a
 * guest read "sign in to pay" and abandoned a basket he was allowed to submit.
 *
 * Only the gateway path (a card through Kashier) needs a verified account. These tests keep the two apart.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');
const storefront = read('src/components/Storefront.tsx');
const server = read('server/checkout.ts');
const direct = read('src/utils/directPayment.ts');

test('a guest can order through «بنك شام» without an account — on the server and in the browser', () => {
  // The server route takes the order with or without a session token.
  assert.match(server, /«بنك شام» للدفع المباشر متاح للزائر أيضاً/,
    'the direct-payment route documents the guest case');
  assert.match(direct, /\.\.\.\(token \? \{ Authorization: `Bearer \$\{token\}` \} : \{\}\)/,
    'the direct request sends the token when there is one and works without it');
  // No login guard on the direct branch of pay(): the guard belongs to the gateway branch below it.
  const pay = storefront.slice(storefront.indexOf('const pay = async'), storefront.indexOf('// الدفع عبر البوابة'));
  assert.doesNotMatch(pay, /requireCustomerLogin\(\)/, 'a guest must be able to submit a direct order');
});

test('the sign-in button never sits above payment methods a guest can already use', () => {
  // The panel is chosen in one ternary: signed-in → vault, direct methods available → guest note, else → sign-in.
  const at = storefront.indexOf("checkout-sign-in");
  assert.ok(at > 0, 'the sign-in button still exists for the gateway-only case');
  const before = storefront.slice(0, at);
  const gatewayOnly = before.lastIndexOf('directMethods.length > 0 ?');
  assert.ok(gatewayOnly > 0, 'the sign-in button must be behind a `directMethods.length > 0 ?` branch');
  // The guest note that replaces it must exist and say the truth.
  assert.match(storefront, /data-testid="checkout-guest-direct"/,
    'guests are told plainly that they can order now');
  assert.match(storefront, /تقدر تطلب دلوقتي من غير حساب/,
    'the note says it in Arabic (the site’s source language)');
  assert.match(storefront, /You can order right now without an account/,
    'and in English');
});

test('the card path still demands a verified account', () => {
  // The owner's rule stands for the gateway: no payment without a server-verified account.
  const gateway = storefront.slice(storefront.indexOf('// الدفع عبر البوابة'));
  assert.match(gateway, /if \(!signedIn && !requireCustomerLogin\(\)\)/,
    'the Kashier path keeps its sign-in guard');
  assert.match(storefront, /LOGIN_REQUIRED/,
    'and still surfaces the server’s LOGIN_REQUIRED when it comes back');
});
