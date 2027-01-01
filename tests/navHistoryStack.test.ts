import assert from 'node:assert/strict';
import test from 'node:test';
import { initialHistoryStack, pushHistoryTab, syncHistoryStackOnPop } from '../src/utils/navHistoryStack';

test('a deep link starts the stack on the tab it opens, with home behind it', () => {
  assert.deepEqual(initialHistoryStack('home'), ['home']);
  assert.deepEqual(initialHistoryStack(''), ['home']);
  assert.deepEqual(initialHistoryStack('store'), ['home', 'store']);
  assert.deepEqual(initialHistoryStack('productDetail'), ['home', 'productDetail']);
});

test('pushing a tab appends it once — re-pushing the current tab is a no-op', () => {
  assert.deepEqual(pushHistoryTab(['home'], 'store'), ['home', 'store']);
  assert.deepEqual(pushHistoryTab(['home', 'store'], 'store'), ['home', 'store']);
  assert.deepEqual(pushHistoryTab(['home', 'store'], 'perfumes'), ['home', 'store', 'perfumes']);
  assert.deepEqual(pushHistoryTab(['home'], ''), ['home']);
});

test('browser back slices exactly one entry', () => {
  assert.deepEqual(syncHistoryStackOnPop(['home', 'store', 'perfumes'], 'store'), ['home', 'store']);
  assert.deepEqual(syncHistoryStackOnPop(['home', 'store'], 'home'), ['home']);
});

test('arriving on the current tab (forward onto it) changes nothing and never duplicates', () => {
  assert.deepEqual(syncHistoryStackOnPop(['home', 'store'], 'store'), ['home', 'store']);
  assert.deepEqual(syncHistoryStackOnPop(['home'], 'home'), ['home']);
});

test('landing anywhere else rebuilds a sane two-step stack instead of appending forever', () => {
  assert.deepEqual(syncHistoryStackOnPop(['home', 'store'], 'perfumes'), ['home', 'perfumes']);
  assert.deepEqual(syncHistoryStackOnPop(['home', 'store', 'perfumes'], 'cosmetics'), ['home', 'cosmetics']);
  assert.deepEqual(syncHistoryStackOnPop(['store'], 'home'), ['home']);
  assert.deepEqual(syncHistoryStackOnPop(['home', 'store'], ''), ['home', 'store']);
});

test('a full session never loops: home → store → perfumes → back → back → home', () => {
  let stack = initialHistoryStack('home');
  stack = pushHistoryTab(stack, 'store');
  stack = pushHistoryTab(stack, 'perfumes');
  assert.deepEqual(stack, ['home', 'store', 'perfumes']);
  stack = syncHistoryStackOnPop(stack, 'store');
  assert.deepEqual(stack, ['home', 'store']);
  stack = syncHistoryStackOnPop(stack, 'home');
  assert.deepEqual(stack, ['home']);
});
