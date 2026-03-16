// @ts-check
const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'todo-tasks';

/**
 * 各テスト前に localStorage をクリアして独立した状態で実行
 */
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate((key) => localStorage.removeItem(key), STORAGE_KEY);
  await page.reload();
});

test.describe('ToDo アプリ E2E', () => {
  test('タスク追加（追加ボタン）', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('牛乳を買う');
    await page.getByRole('button', { name: '追加' }).click();

    await expect(page.getByText('牛乳を買う')).toBeVisible();
    await expect(page.locator('.task-item')).toHaveCount(1);
    await expect(page.getByText('タスクを追加してください')).toBeHidden();
  });

  test('タスク追加（Enter キー）', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('メール返信');
    await page.getByPlaceholder('タスクを入力...').press('Enter');

    await expect(page.getByText('メール返信')).toBeVisible();
    await expect(page.locator('.task-item')).toHaveCount(1);
  });

  test('空入力は追加されない', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('');
    await page.getByRole('button', { name: '追加' }).click();

    await expect(page.locator('.task-item')).toHaveCount(0);
    await expect(page.getByText('タスクを追加してください')).toBeVisible();
  });

  test('完了トグル（チェックボックス）', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('完了テスト');
    await page.getByRole('button', { name: '追加' }).click();

    const taskItem = page.locator('.task-item').first();
    await expect(taskItem).not.toHaveClass(/done/);

    await taskItem.locator('.task-check').check();
    await expect(taskItem).toHaveClass(/done/);

    await taskItem.locator('.task-check').uncheck();
    await expect(taskItem).not.toHaveClass(/done/);
  });

  test('タスク削除', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('削除対象');
    await page.getByRole('button', { name: '追加' }).click();

    await expect(page.getByText('削除対象')).toBeVisible();
    await page.locator('.task-item').first().getByRole('button', { name: '削除' }).click();

    await expect(page.getByText('削除対象')).toBeHidden();
    await expect(page.locator('.task-item')).toHaveCount(0);
  });

  test('フィルタ（すべて/未完了/完了）', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('タスク1');
    await page.getByRole('button', { name: '追加' }).click();
    await page.getByPlaceholder('タスクを入力...').fill('タスク2');
    await page.getByRole('button', { name: '追加' }).click();

    const firstCheckbox = page.locator('.task-check').first();
    await firstCheckbox.check();

    await expect(page.getByText('タスク1')).toBeVisible();
    await expect(page.getByText('タスク2')).toBeVisible();

    await page.getByRole('button', { name: '未完了' }).click();
    await expect(page.getByText('タスク1')).toBeHidden();
    await expect(page.getByText('タスク2')).toBeVisible();

    await page.getByRole('button', { name: '完了' }).click();
    await expect(page.getByText('タスク1')).toBeVisible();
    await expect(page.getByText('タスク2')).toBeHidden();

    await page.getByRole('button', { name: 'すべて' }).click();
    await expect(page.getByText('タスク1')).toBeVisible();
    await expect(page.getByText('タスク2')).toBeVisible();
  });

  test('タスク編集（テキストクリック → Enter で保存）', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('編集前');
    await page.getByRole('button', { name: '追加' }).click();

    await page.getByText('編集前').click();
    const editInput = page.locator('.task-edit-input');
    await expect(editInput).toBeVisible();
    await editInput.fill('編集後');
    await editInput.press('Enter');

    await expect(page.getByText('編集後')).toBeVisible();
    await expect(page.getByText('編集前')).toBeHidden();
  });

  test('期限日・優先度の設定', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('期限付きタスク');
    await page.locator('#task-due').fill('2026-12-31');
    await page.locator('#task-priority').selectOption('high');
    await page.getByRole('button', { name: '追加' }).click();

    await expect(page.getByText('期限付きタスク')).toBeVisible();
    await expect(page.locator('.priority-badge.priority-high')).toHaveText('高');
    await expect(page.locator('.task-due')).toContainText('12/31');
  });

  test('リロード後もタスクが永続化される', async ({ page }) => {
    await page.getByPlaceholder('タスクを入力...').fill('永続化テスト');
    await page.getByRole('button', { name: '追加' }).click();

    await expect(page.getByText('永続化テスト')).toBeVisible();
    await page.reload();

    await expect(page.getByText('永続化テスト')).toBeVisible();
  });
});
