import { test, expect, login, screenshot, localFirestore } from './helpers';

test('administrator signs in and core modules render real local data', async ({ page, context }) => {
  await login(page);
  await screenshot(page, 'home-desktop');
  const routes: Array<[string, string]> = [
    ['/boards', 'All Boards'],
    ['/boards/demo-workspace', 'Read the system-design guide'],
    ['/Teams', 'Sandbox team'],
    ['/forumshift1/sandbox/general', 'Welcome to your local Nexus'],
    ['/Evals', 'Evaluation Analytics Overview'],
    ['/Users', 'member@example.test'],
    ['/Attendance', 'Attendance is not implemented yet'],
  ];
  for (const [route, text] of routes) {
    await test.step(route, async () => {
      await page.goto(route);
      await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
      if (route === '/boards/demo-workspace') await screenshot(page, 'board-desktop');
      if (route === '/forumshift1/sandbox/general') await screenshot(page, 'forum-desktop');
    });
  }
  const diagnostics = await context.request.get('/debug-session');
  expect(diagnostics.status()).toBe(404);
  expect(await diagnostics.text()).not.toContain('Session Debug Information');
});

test('task create, comment, edit, reload, and delete persist through real Firebase', async ({ page }) => {
  const title = `Browser fixture ${Date.now()}`;
  const comment = `Comment for ${title}`;
  const backend = await localFirestore();
  const ownedTaskIds = new Set<string>();
  try {
    await login(page);
    await page.goto('/boards?boardId=demo-workspace');
    await page.getByRole('button', { name: 'Add Task Card', exact: true }).first().click();
    await page.getByPlaceholder('Enter task title...').fill(title);
    await page.getByPlaceholder('Add a more detailed description...').fill('Created through the real browser form.');
    await page.getByRole('button', { name: 'Create Task', exact: true }).click();
    const card = page.locator('[data-task-card]').filter({ hasText: title }).first();
    await expect(card).toBeVisible();
    ownedTaskIds.add((await card.getAttribute('data-task-id'))!);
    await card.click();
    const dialog = page.getByRole('dialog', { name: 'Task details' });
    await expect(dialog).toBeVisible();
    await dialog.locator('[contenteditable="true"]').first().fill(comment);
    await dialog.getByRole('button', { name: 'Send comment', exact: true }).click();
    await expect(dialog.getByText(comment, { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Edit task' }).click();
    await dialog.getByPlaceholder('Task title...').fill(`${title} updated`);
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog.getByRole('heading', { name: `${title} updated`, exact: true })).toBeVisible();
    await page.reload();
    await expect(dialog.getByRole('heading', { name: `${title} updated`, exact: true })).toBeVisible();
    await expect(page.getByText(comment, { exact: true })).toBeVisible();
    const documents = await backend.db.collection('boards/demo-workspace/tasks').where('title', '==', `${title} updated`).get();
    expect(documents.size).toBe(1);
    expect(documents.docs[0].data().createdBy).toBe('demo-admin');
    expect((await documents.docs[0].ref.collection('comments').get()).size).toBe(1);
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Delete task' }).click();
    await expect(page.getByRole('dialog', { name: 'Task details' })).toHaveCount(0);
    await expect(page.locator('[data-task-card]').filter({ hasText: title })).toHaveCount(0);
    expect((await documents.docs[0].ref.get()).exists).toBe(false);
  } finally {
    // Only this test's uniquely named records, never user-created data.
    const remaining = await backend.db.collection('boards/demo-workspace/tasks').where('title', 'in', [title, `${title} updated`]).get();
    for (const document of remaining.docs) ownedTaskIds.add(document.id);
    for (const id of ownedTaskIds) await backend.db.recursiveDelete(backend.db.doc(`boards/demo-workspace/tasks/${id}`));
    await backend.close();
  }
});

test('stored board-comment HTML is sanitized before rendering', async ({ page }) => {
  const backend = await localFirestore();
  const id = `browser-sanitizer-${Date.now()}`;
  const reference = backend.db.doc(`boards/demo-workspace/tasks/read-guide/comments/${id}`);
  try {
    await reference.set({
      boardId: 'demo-workspace', taskId: 'read-guide', authorId: 'demo-admin', authorName: 'Alex Morgan', authorType: 'ADMIN',
      content: `<p>Safe fixture ${id}</p><svg onload="window.__nexusXss=1"></svg><a href="javascript:window.__nexusXss=1">Unsafe link</a><script>window.__nexusXss=1</script>`,
      createdAt: backend.Timestamp.now(), updatedAt: backend.Timestamp.now(), isEdited: false, mentions: [], attachments: [],
    });
    await login(page);
    await page.goto('/boards?boardId=demo-workspace&taskId=read-guide');
    await expect(page.getByText(`Safe fixture ${id}`, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => (window as any).__nexusXss)).toBeUndefined();
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
    await expect(page.locator('[onload], [onerror]')).toHaveCount(0);
  } finally { await reference.delete(); await backend.close(); }
});

test('member session survives reload and cannot enter administration', async ({ page, context }) => {
  await login(page, 'member');
  await page.reload();
  await expect(page.getByRole('heading', { name: /Sam Rivera/ })).toBeVisible();
  const session = await context.request.get('/api/session');
  expect((await session.json()).user.userType).toBe('In-House Team');
  await page.goto('/boards/demo-workspace');
  await expect(page.locator('[data-task-card][data-task-id="read-guide"]').first()).toBeVisible();
  await page.goto('/Users');
  await expect(page.getByRole('heading', { name: 'Access Denied' })).toBeVisible();
  const origin = new URL(page.url()).origin;
  const rejected = await context.request.post('/api/sendEmail', { headers: { Origin: origin }, data: { email: 'nobody@example.test', access: 'Forum' } });
  expect(rejected.status()).toBe(403);
});
