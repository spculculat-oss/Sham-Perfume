import assert from 'node:assert/strict';
import test from 'node:test';
import { appHashRoute } from '../src/utils/appHashRoute';
import {
  buildCloudFormulaShareUrl,
  cloudFormulaShareTokenFromHash,
} from '../src/utils/intelligence/cloudVaultApi';

const token = 'AbCdEf0123456789_-AbCdEf';

test('cloud formula share URLs open the public preview route and keep only the token', () => {
  const url = buildCloudFormulaShareUrl(token, 'https://sham.example/app?old=1#home');
  assert.equal(url, `https://sham.example/app#formula_intelligence?cloudShare=${token}`);
  const { hash } = new URL(url);
  assert.equal(appHashRoute(hash), 'formula_intelligence');
  assert.equal(cloudFormulaShareTokenFromHash(hash), token);
});

test('cloud share hash parsing rejects unrelated routes and malformed tokens', () => {
  assert.equal(cloudFormulaShareTokenFromHash(`#home?cloudShare=${token}`), '');
  assert.equal(cloudFormulaShareTokenFromHash('#formula_intelligence?cloudShare=short'), '');
  assert.equal(buildCloudFormulaShareUrl('not-a-valid-token', 'https://sham.example/'), '');
});
