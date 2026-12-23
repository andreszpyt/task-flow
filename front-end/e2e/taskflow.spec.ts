import { expect, test } from '@playwright/test';

test('user can register, create board, drag a card, and persist after reload', async ({
                                                                                          page,
                                                                                      }) => {
    const uniqueId = Date.now();
    const email = `e2e-${uniqueId}@taskflow.dev`;
    const workspaceName = `E2E Board ${uniqueId}`;
    const cardTitle = 'Configurar pipeline de testes';

    await page.goto('/login');
    await page.getByRole('button', { name: 'Não tem conta? Criar agora' }).click();
    await page.getByLabel('Nome').fill('Teste E2E');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill('123456');
    await page.getByRole('button', { name: 'Criar conta' }).click();

    await expect(page).toHaveURL('/');
    await expect(
        page.getByRole('heading', { name: 'Seus Workspaces' }),
    ).toBeVisible();

    await page
        .getByPlaceholder('Nome do novo workspace (ex: Engenharia)')
        .fill(workspaceName);
    await page.getByRole('button', { name: 'Criar' }).click();
    await page.getByRole('link', { name: new RegExp(workspaceName) }).click();

    await expect(page).toHaveURL(/\/workspaces\/.+/);
    await expect(
        page.getByRole('heading', { name: workspaceName }),
    ).toBeVisible();

    const columnInput = page.getByPlaceholder('Nova coluna (ex: To Do)');
    const addColumnButton = page.getByRole('button', { name: '+ Coluna' });

    await columnInput.fill('To Do');
    await addColumnButton.click();
    const todoColumn = page.locator('section').filter({
        has: page.getByRole('heading', { name: 'To Do', exact: true }),
    });
    await expect(todoColumn).toBeVisible();

    await columnInput.fill('Done');
    await addColumnButton.click();
    const doneColumn = page.locator('section').filter({
        has: page.getByRole('heading', { name: 'Done', exact: true }),
    });
    await expect(doneColumn).toBeVisible();

    await todoColumn.getByPlaceholder('Novo card...').fill(cardTitle);
    await todoColumn.getByRole('button', { name: '+' }).click();

    const sourceCard = todoColumn.locator('article').filter({ hasText: cardTitle });
    await expect(sourceCard).toBeVisible();

    const dragHandle = sourceCard.getByRole('heading', { name: cardTitle });
    const sourceBox = await dragHandle.boundingBox();
    const targetBox = await doneColumn.boundingBox();

    if (!sourceBox || !targetBox) {
        throw new Error('Could not determine drag source or target bounds');
    }

    await page.mouse.move(
        sourceBox.x + sourceBox.width / 2,
        sourceBox.y + sourceBox.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
        targetBox.x + targetBox.width / 2,
        targetBox.y + targetBox.height / 2,
        { steps: 12 },
    );
    const moveSaved = page.waitForResponse(
        (response) =>
            response.request().method() === 'PATCH' &&
            response.url().endsWith('/move'),
    );
    await page.mouse.up();
    expect((await moveSaved).ok()).toBe(true);

    await expect(doneColumn.getByText(cardTitle)).toBeVisible();
    await expect(todoColumn.getByText(cardTitle)).toHaveCount(0);

    await page.reload();

    await expect(doneColumn.getByText(cardTitle)).toBeVisible();
    await expect(todoColumn.getByText(cardTitle)).toHaveCount(0);
});