import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { Vault } from '../server/community/crypto';
import { SCHEMA_VERSION, connectPglite, migrate, type Sql } from '../server/community/db';
import * as svc from '../server/community/service';
import * as social from '../server/community/social';

const KEY = 'test-data-key-0123456789-abcdefghijklmnop';
let sql: Sql;
let ctx: svc.Ctx;
let seq = 0;

before(async () => {
  sql = await connectPglite();
  await migrate(sql);
  ctx = { sql, vault: new Vault(KEY), env: {} };
});
after(async () => { await sql?.close(); });

const member = async (name: string) => (await svc.register(ctx, {
  name,
  email: `${name.toLowerCase()}.${++seq}@example.com`,
  password: 'Sham2026pass',
})).me;

const formulaData = {
  formulation: { concentrationPercent: 22, bottleVolumeMl: 50, concentrationType: 'edp' },
  pyramidNotes: [{ nameAr: 'ورد', nameEn: 'Rose', category: 'heart', percentageOfOil: 60 }],
};

test('a post keeps the formula it was published with when its library card changes or is deleted', async () => {
  const author = await member('SnapshotAuthor');
  const visitor = await member('SnapshotVisitor');
  const recipe = await svc.saveRecipe(ctx, author.id, { title: 'Rose at publish time', data: formulaData, visibility: 'public' });
  const created = await social.createPost(ctx, author.id, { body: 'A formula from my lab', recipeId: recipe.id });

  assert.deepEqual(created.formula, { title: 'Rose at publish time', data: formulaData });
  assert.equal(created.recipe?.id, recipe.id, 'the library reference remains available separately from the post snapshot');

  const changedData = { formulation: { concentrationPercent: 5 }, ingredients: [{ name: 'Changed', percent: 100 }] };
  await svc.saveRecipe(ctx, author.id, { id: recipe.id, title: 'Edited library card', data: changedData, visibility: 'public' });
  const changed = await social.getPost(ctx, author.id, created.id);
  assert.equal(changed.recipe?.title, 'Edited library card', 'the display card continues to follow the recipe library');
  assert.deepEqual(changed.formula, { title: 'Rose at publish time', data: formulaData }, 'the post formula stays an immutable snapshot');
  assert.deepEqual((await social.getPost(ctx, visitor.id, created.id)).formula, changed.formula, 'the feed returns the post-owned formula to its permitted audience');

  await svc.deleteRecipe(ctx, author.id, recipe.id);
  const afterDelete = await social.getPost(ctx, author.id, created.id);
  assert.equal(afterDelete.recipe, null, 'deleting the library entry removes only the visual-card link');
  assert.deepEqual(afterDelete.formula, { title: 'Rose at publish time', data: formulaData }, 'the post can still load its own formula');
  assert.deepEqual((await social.getPost(ctx, visitor.id, created.id)).formula, afterDelete.formula);
});

test('a private recipe snapshot never leaks through a public post, including after its card is deleted', async () => {
  const author = await member('PrivateSnapshotAuthor');
  const visitor = await member('PrivateSnapshotVisitor');
  const recipe = await svc.saveRecipe(ctx, author.id, { title: 'Private accord', data: formulaData, visibility: 'private' });
  const post = await social.createPost(ctx, author.id, { body: 'A public note with a private card', recipeId: recipe.id });

  assert.deepEqual((await social.getPost(ctx, author.id, post.id)).formula, { title: 'Private accord', data: formulaData });
  const publicView = await social.getPost(ctx, visitor.id, post.id);
  assert.equal(publicView.recipe, null);
  assert.equal(publicView.formula, null, 'a public post does not make a private library formula public');

  await svc.saveRecipe(ctx, author.id, { id: recipe.id, title: recipe.title, data: recipe.data, visibility: 'public' });
  assert.deepEqual((await social.getPost(ctx, visitor.id, post.id)).formula, { title: 'Private accord', data: formulaData }, 'making the linked recipe public also updates the snapshot access rule');
  await svc.saveRecipe(ctx, author.id, { id: recipe.id, title: recipe.title, data: recipe.data, visibility: 'private' });
  assert.equal((await social.getPost(ctx, visitor.id, post.id)).formula, null, 'making it private hides the snapshot immediately');

  await svc.deleteRecipe(ctx, author.id, recipe.id);
  assert.deepEqual((await social.getPost(ctx, author.id, post.id)).formula, { title: 'Private accord', data: formulaData });
  assert.equal((await social.getPost(ctx, visitor.id, post.id)).formula, null, 'the captured visibility continues to protect the snapshot');
});

test('posts created before formula snapshots keep loading from their legacy recipe attachment', async () => {
  const author = await member('LegacySnapshotAuthor');
  const recipe = await svc.saveRecipe(ctx, author.id, { title: 'Legacy formula', data: formulaData, visibility: 'public' });
  const post = await social.createPost(ctx, author.id, { body: 'An older post', recipeId: recipe.id });
  await sql.query(`UPDATE posts SET formula_snapshot = NULL WHERE id = $1`, [post.id]);

  const legacy = await social.getPost(ctx, author.id, post.id);
  assert.deepEqual(legacy.formula, { title: recipe.title, data: formulaData }, 'the API supplies a compatible formula value for old rows');
});

test('the Use this recipe button reads the post formula, not the visual recipe card', () => {
  const source = readFileSync(new URL('../src/community/SocialPortal.tsx', import.meta.url), 'utf8');
  const start = source.indexOf('/* Both the card and calculator use the formula snapshot owned by this post');
  assert.notEqual(start, -1, 'the post formula block is present');
  const block = source.slice(start, source.indexOf('{/* Attached Image */}', start));
  assert.match(block, /RecipeCard lang=\{lang\} title=\{post\.formula\.title\} data=\{post\.formula\.data\}/);
  assert.match(block, /openFormulaInLab\(post\.formula!\.title, post\.formula!\.data\)/);
  assert.doesNotMatch(block, /openFormulaInLab\(post\.recipe/);
});

test('schema v17 upgrades a v16 community database with the additive formula snapshot column', async () => {
  const legacy = await connectPglite();
  try {
    await migrate(legacy);
    await legacy.query(`ALTER TABLE posts DROP COLUMN formula_snapshot`);
    await legacy.query(`UPDATE community_meta SET value = '16' WHERE key = 'schema'`);
    await migrate(legacy);
    const [column] = await legacy.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'posts' AND column_name = 'formula_snapshot'`);
    const [version] = await legacy.query(`SELECT value FROM community_meta WHERE key = 'schema'`);
    assert.ok(column, 'legacy posts gain the nullable snapshot column');
    assert.equal(Number(version.value), SCHEMA_VERSION);
  } finally { await legacy.close(); }
});
