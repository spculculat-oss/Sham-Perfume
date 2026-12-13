import assert from 'node:assert/strict';
import test from 'node:test';

/**
 * Intelligence Phase 1 (R2): مشاريع المعمل والمكتبة القديمة ونسخها الاحتياطية
 * يجب أن تُمسح ضمن «حق النسيان» وتظهر ضمن التصدير — كانت خارج نطاق wipe/export.
 */

class MemStorage {
  private map = new Map<string, string>();
  get length(): number { return this.map.size; }
  key(index: number): string | null { return Array.from(this.map.keys())[index] ?? null; }
  getItem(key: string): string | null { return this.map.has(key) ? this.map.get(key)! : null; }
  setItem(key: string, value: string): void { this.map.set(key, String(value)); }
  removeItem(key: string): void { this.map.delete(key); }
  clear(): void { this.map.clear(); }
}

test('wipe covers lab projects & formula backups; export includes them (Phase 1 / R2)', async () => {
  const storage = new MemStorage();
  (globalThis as unknown as { localStorage: MemStorage }).localStorage = storage;

  storage.setItem('sham_perfume_projects_v1', JSON.stringify([{ id: 'p1', title: 'My Lab Project' }]));
  storage.setItem('sham_perfume_active_project_v1', 'p1');
  storage.setItem('miyaar_perfume_saved_formulas', JSON.stringify([{ id: 'f1' }]));
  storage.setItem('miyaar_perfume_saved_formulas.backup-v1', JSON.stringify([{ id: 'old-f1' }]));
  storage.setItem('sham_perfume_current_user_session', JSON.stringify({ id: 'u1', name: 'Test' }));

  const { wipeAllUserData, buildLocalExportPayload } = await import('../src/utils/authStorage');

  // التصدير يشمل مشاريع المعمل والمكتبة القديمة ونسخها الاحتياطية
  const payload = buildLocalExportPayload({ id: 'u1', name: 'Test' } as never) as Record<string, unknown>;
  assert.deepEqual(payload.labProjects, [{ id: 'p1', title: 'My Lab Project' }]);
  assert.equal(payload.activeLabProjectId, 'p1');
  assert.deepEqual(payload.formulas, [{ id: 'f1' }]);
  const backups = payload.savedFormulaBackups as Record<string, unknown>;
  assert.deepEqual(backups['miyaar_perfume_saved_formulas.backup-v1'], [{ id: 'old-f1' }]);

  // المسح الشامل يمحو كل ما سبق فعلًا
  await wipeAllUserData();
  assert.equal(storage.getItem('sham_perfume_projects_v1'), null, 'مشاريع المعمل يجب أن تُمسح');
  assert.equal(storage.getItem('sham_perfume_active_project_v1'), null);
  assert.equal(storage.getItem('miyaar_perfume_saved_formulas'), null);
  assert.equal(storage.getItem('miyaar_perfume_saved_formulas.backup-v1'), null, 'نسخ المكتبة الاحتياطية يجب أن تُمسح');
  assert.equal(storage.getItem('sham_perfume_current_user_session'), null);
});
