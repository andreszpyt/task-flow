// Grava a demo do README: duas sessões lado a lado, somente contra o ambiente local.
//
//   node e2e/record-demo.mjs        fluxo sem IA
//   node e2e/record-demo.mjs --ai   inclui "Analisar com IA" (faz 1 chamada paga à OpenAI)
//
// O nome não termina em .spec/.test, então `npx playwright test` ignora este arquivo.
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const WEB_URL = process.env.DEMO_WEB_URL ?? 'http://localhost:3000';
const API_URL = process.env.DEMO_API_URL ?? 'http://localhost:3333';
const WITH_AI = process.argv.includes('--ai');
const VIEWPORT = { width: 660, height: 620 };
const PASSWORD = 'demo-local-123';

for (const url of [WEB_URL, API_URL]) {
    if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
        throw new Error(`A gravação cria dados de teste e só roda em localhost: ${url}`);
    }
}

const frontEndDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(frontEndDir, 'test-results', 'demo');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function api(route, body, token) {
    const response = await fetch(`${API_URL}${route}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        throw new Error(`POST ${route} -> ${response.status}: ${await response.text()}`);
    }
    return response.json();
}

// O vídeo do Playwright não mostra o cursor; este ponto acompanha o mouse.
function showCursor() {
    window.addEventListener(
        'mousemove',
        (event) => {
            let dot = document.getElementById('demo-cursor');
            if (!dot) {
                dot = document.createElement('div');
                dot.id = 'demo-cursor';
                dot.style.cssText =
                    'position:fixed;z-index:99999;width:18px;height:18px;margin:-9px 0 0 -9px;' +
                    'border-radius:50%;background:rgba(250,204,21,.75);pointer-events:none';
                document.documentElement.append(dot);
                const style = document.createElement('style');
                style.textContent = 'nextjs-portal{display:none}';
                document.documentElement.append(style);
            }
            dot.style.left = `${event.clientX}px`;
            dot.style.top = `${event.clientY}px`;
        },
        true,
    );
}

async function openSession(browser, name) {
    const context = await browser.newContext({
        baseURL: WEB_URL,
        viewport: VIEWPORT,
        recordVideo: { dir: path.join(outputDir, name), size: VIEWPORT },
    });
    await context.addInitScript(showCursor);
    const page = await context.newPage();
    return { context, page, startedAt: Date.now() };
}

async function login(page, email) {
    await page.goto('/login');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.getByRole('heading', { name: 'Seus Workspaces' }).waitFor();
}

const column = (page, name) =>
    page.locator('section').filter({
        has: page.getByRole('heading', { name, exact: true }),
    });
const card = (page, columnName, title) =>
    column(page, columnName).locator('article').filter({ hasText: title });

async function drag(page, title, from, to) {
    const source = await card(page, from, title).getByRole('heading').boundingBox();
    const target = await column(page, to).boundingBox();
    if (!source || !target) throw new Error('Card ou coluna fora da tela');

    await page.mouse.move(source.x + 40, source.y + source.height / 2, { steps: 10 });
    await pause(250);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + 80, { steps: 30 });
    await pause(250);
    await page.mouse.up();
}

const id = Date.now();
const workspaceName = 'Produto — Sprint 12';
const adminEmail = `demo-admin-${id}@example.com`;
const memberEmail = `demo-member-${id}@example.com`;
const mainCard = 'Implementar login com Google';

const admin = await api('/auth/register', { name: 'Ana', email: adminEmail, password: PASSWORD });
await api('/auth/register', { name: 'Bruno', email: memberEmail, password: PASSWORD });
const { workspace } = await api('/workspaces', { name: workspaceName }, admin.token);
await api(`/workspaces/${workspace.id}/members`, { email: memberEmail, role: 'MEMBER' }, admin.token);
const todo = await api(`/workspaces/${workspace.id}/columns`, { name: 'To Do' }, admin.token);
await api(`/workspaces/${workspace.id}/columns`, { name: 'Done' }, admin.token);
await api(`/columns/${todo.column.id}/cards`, { title: 'Revisar contrato da API' }, admin.token);

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch();
try {
    const [left, right] = await Promise.all([
        openSession(browser, 'left'),
        openSession(browser, 'right'),
    ]);

    await Promise.all([login(left.page, adminEmail), login(right.page, memberEmail)]);
    const sceneStart = Date.now();
    await pause(800);
    await Promise.all(
        [left.page, right.page].map(async (page) => {
            await page.getByRole('link', { name: new RegExp(workspaceName) }).click();
            await page.getByText('● Ao vivo').waitFor();
            await card(page, 'To Do', 'Revisar contrato da API').waitFor();
        }),
    );
    await pause(800);

    // 1. Card criado à esquerda aparece à direita pelo WebSocket
    await column(left.page, 'To Do').getByPlaceholder('Novo card...').pressSequentially(mainCard, { delay: 35 });
    await column(left.page, 'To Do').getByRole('button', { name: '+', exact: true }).click();
    await card(right.page, 'To Do', mainCard).waitFor();
    await pause(1200);

    // 2. Drag-and-drop com Optimistic Update, refletido na outra sessão
    await drag(left.page, mainCard, 'To Do', 'Done');
    await card(right.page, 'Done', mainCard).waitFor();
    await pause(1500);

    // 3. Falha de rede simulada: o card muda de coluna e o rollback o devolve
    await right.page.route('**/cards/*/move', async (route) => {
        await pause(1200);
        await route.abort('failed');
    });
    await drag(right.page, 'Revisar contrato da API', 'To Do', 'Done');
    await card(right.page, 'Done', 'Revisar contrato da API').waitFor();
    await right.page.getByText('Erro ao salvar alteração').waitFor();
    await card(right.page, 'To Do', 'Revisar contrato da API').waitFor();
    await right.page.unroute('**/cards/*/move');
    await pause(2000);

    // 4. Análise por IA (opcional), refletida na outra sessão
    if (WITH_AI) {
        const analyzed = left.page.waitForResponse((response) => response.url().endsWith('/analyze'));
        await card(left.page, 'Done', mainCard).getByRole('button', { name: /Analisar com IA/ }).click();
        const response = await analyzed;
        if (!response.ok()) {
            throw new Error(`Análise por IA falhou (${response.status()}): ${await response.text()}`);
        }
        await card(right.page, 'Done', mainCard).locator('li').first().waitFor();
        await pause(3000);
    }

    const videos = [];
    for (const { context, page, startedAt } of [left, right]) {
        await context.close();
        videos.push({
            file: path.relative(frontEndDir, await page.video().path()),
            offset: ((sceneStart - startedAt) / 1000).toFixed(2),
        });
    }

    const filter =
        '[0:v]pad=iw+4:ih:0:0:color=0x52525b[l];[l][1:v]hstack=inputs=2:shortest=1,' +
        'fps=8,scale=1000:-1:flags=lanczos,split[a][b];' +
        '[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';
    const inputs = videos.map(({ file, offset }) => `-ss ${offset} -i ${file}`).join(' ');

    console.log('Vídeos gravados. Para gerar o GIF, rode dentro de front-end/:\n');
    console.log(`ffmpeg -y ${inputs} -filter_complex "${filter}" -loop 0 ../docs/demo.gif`);
} finally {
    await browser.close();
}
