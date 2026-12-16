import { expect, test } from '@playwright/test';

async function mockAccount(page, initial = {}) {
  const viewer = { library: [], positions: {}, activity: [], preferences: {}, ...initial };
  await page.route('**/api/account', route => route.fulfill({ json: { account: { id: 'test-account', name: 'Alex' } } }));
  await page.route('**/api/viewer', route => route.fulfill({ json: viewer }));
  await page.route('**/api/viewer/*', route => route.fulfill({ status: 204 }));
  await page.route('**/api/viewer/library', route => {
    const { id, saved } = route.request().postDataJSON();
    viewer.library = saved ? [...new Set([...viewer.library, id])] : viewer.library.filter(title => title !== id);
    return route.fulfill({ status: 204 });
  });
  await page.route('**/api/viewer/recommendations', route => route.fulfill({ json: [] }));
}

test('saving a movie does not require a collection', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('library-initialized')) {
      localStorage.setItem('saved-library', '[]');
      sessionStorage.setItem('library-initialized', '1');
    }
  });
  const collection = { id: 'favorites', name: 'Favorites', description: '', items: [], isMine: true, ownerKnown: true };
  await page.route('**/api/collections', route => route.fulfill({ json: [collection] }));
  await page.route('**/api/collections/favorites/items/*', route => {
    const titleId = new URL(route.request().url()).pathname.split('/').at(-1);
    collection.items = route.request().method() === 'PUT' ? [titleId] : [];
    return route.fulfill({ json: collection });
  });
  await mockAccount(page);

  await page.goto('/');
  await page.getByRole('button', { name: 'More info' }).click();
  await page.getByRole('button', { name: 'Save to library' }).click();
  const popup = page.getByRole('dialog', { name: 'Add to collection' });
  await expect(popup).toContainText('Your movie is saved. Do you want to add it to a collection?');
  await expect(popup).toHaveCSS('backdrop-filter', 'none');
  await expect(popup).toHaveCSS('background-image', /radial-gradient/);
  await expect(page.getByRole('button', { name: 'Saved to library' })).toBeVisible();
  await expect(popup.getByText('1 title')).toHaveCount(0);
  const createCard = popup.getByRole('button', { name: 'Create new collection' });
  await expect(createCard).toHaveCSS('border-top-style', 'dashed');
  await expect(createCard).toContainText('+');
  const plus = createCard.getByText('+', { exact: true });
  const [cardBox, plusBox] = await Promise.all([createCard.boundingBox(), plus.boundingBox()]);
  expect(Math.abs((plusBox.y + plusBox.height / 2) - (cardBox.y + cardBox.height / 2))).toBeLessThan(2);
  const row = popup.getByRole('button', { name: 'Include in Favorites' });
  await expect(row).toHaveCSS('border-top-left-radius', '12px');
  await expect(row).toHaveAttribute('aria-pressed', 'false');
  const rowPlus = row.getByText('+', { exact: true });
  const [rowPlusBox, createPlusBox] = await Promise.all([rowPlus.boundingBox(), plus.boundingBox()]);
  expect(Math.abs((rowPlusBox.x + rowPlusBox.width / 2) - (createPlusBox.x + createPlusBox.width / 2))).toBeLessThan(2);
  await row.click();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await expect(row.locator('svg').last()).toHaveAttribute('stroke-width', '1.6');
  await expect(row).not.toContainText('Added');
  await expect(row).not.toContainText('1 title');
  await expect(row).toHaveCSS('border-top-width', '1px');
  await expect(row).toHaveCSS('border-top-color', 'rgb(205, 241, 0)');

  const close = popup.getByRole('button', { name: 'Close', exact: true });
  await expect(close).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(close).toHaveCSS('border-top-width', '0px');
  await close.click();
  await expect(popup).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Saved to library' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'More info' }).click();
  await expect(page.getByRole('button', { name: 'Saved to library' })).toBeVisible();
  await page.getByRole('button', { name: 'Saved to library' }).click();
  await expect(page.getByRole('button', { name: 'Save to library' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Add to collection' })).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('saved-library') || '[]'))).not.toContain('vid-01');
});

test('collection picker searches title names and filters its sources', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('saved-library', JSON.stringify(['vid-01']));
    localStorage.setItem('viewing-activity', JSON.stringify([{ id: 'vid-02', title: 'Sintel', category: 'Film', genre: 'Fantasy', episode: null, playedAt: new Date().toISOString() }]));
  });
  await page.route('**/api/collections', route => route.fulfill({ json: [{ id: 'one', name: 'Favorites', description: '', items: [], isMine: true, ownerKnown: true }] }));
  await mockAccount(page, {
    library: ['vid-01'],
    activity: [{ id: 'vid-02', title: 'Sintel', category: 'Film', genre: 'Fantasy', episode: null, playedAt: new Date().toISOString() }],
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'My Library', exact: true }).click();
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();
  const emptyCollection = page.getByRole('button', { name: 'Add titles' }).locator('..');
  await expect(emptyCollection.getByRole('button', { name: 'Add titles' })).toContainText('+');
  await page.getByRole('button', { name: 'Add titles' }).click();
  const search = page.getByRole('searchbox', { name: 'Find a title for this collection' });
  await search.fill('Fantasy');
  await expect(page.getByRole('button', { name: 'Add Sintel to collection' })).toHaveCount(0);
  await search.fill('Sintel');
  await expect(page.getByRole('button', { name: 'Add Sintel to collection' })).toContainText('+');
  await expect(page.getByRole('button', { name: 'Add Sintel to collection' })).toHaveCSS('border-top-width', '0px');
  await page.getByRole('button', { name: 'From library' }).click();
  await expect(page.getByRole('button', { name: 'Add Sintel to collection' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Recently watched' }).click();
  await expect(page.getByRole('button', { name: 'Add Sintel to collection' })).toContainText('+');
  await expect(page.getByRole('button', { name: 'Done adding' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(search).toHaveCount(0);
});

test('library collection cards show names and a dashed create card', async ({ page }) => {
  await page.route('**/api/collections', route => route.fulfill({ json: [{ id: 'one', name: 'Favorites', description: 'Private favorites description', items: [], isMine: true, ownerKnown: true }] }));
  await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'My Library', exact: true }).click();
  const discovery = page.getByRole('button', { name: /Find your next watch/ });
  await expect(discovery).toHaveCSS('background-image', /radial-gradient/);
  await expect(discovery).toContainText('Discover');
  const card = page.getByRole('button', { name: 'Favorites', exact: true });
  await expect(card).toBeVisible();
  await expect(page.getByText('Private favorites description')).toHaveCount(0);
  const create = page.getByRole('button', { name: 'Create collection' });
  await expect(create).toHaveCSS('border-top-style', 'dashed');
  await expect(create).toContainText('+');
  await create.click();
  await expect(page.getByRole('textbox', { name: 'Collection name' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Description' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Create', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('textbox', { name: 'Collection name' })).toHaveCount(0);
});

test('removing a collection title requires confirmation', async ({ page }) => {
  const collection = { id: 'one', name: 'Favorites', description: '', items: ['vid-02'], isMine: true, ownerKnown: true };
  await page.route('**/api/collections', route => route.fulfill({ json: [collection] }));
  await page.route('**/api/collections/one/items/vid-02', route => { collection.items = []; return route.fulfill({ json: collection }); });
  await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'My Library', exact: true }).click();
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();
  const title = page.getByRole('button', { name: 'View Sintel' });
  await expect(title).toBeVisible();
  const addCard = page.getByRole('button', { name: 'Add titles' });
  const poster = title.locator('..').locator('..').locator('.poster-slot');
  const [addBox, posterBox] = await Promise.all([addCard.boundingBox(), poster.boundingBox()]);
  expect(Math.abs(addBox.width - posterBox.width)).toBeLessThan(2);
  expect(Math.abs(addBox.height - posterBox.height)).toBeLessThan(2);
  expect(Math.abs(addBox.y - posterBox.y)).toBeLessThan(2);
  await page.getByRole('button', { name: 'Remove Sintel from collection' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Remove from collection' });
  await expect(confirmation).toContainText('Do you want to remove this movie from the collection?');
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(title).toBeVisible();
  await page.getByRole('button', { name: 'Remove Sintel from collection' }).click();
  await confirmation.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(title).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add titles' })).toBeVisible();
});

test('series removal prompt names the title type', async ({ page }) => {
  await page.route('**/api/collections', route => route.fulfill({ json: [{ id: 'one', name: 'Series picks', description: '', items: ['vid-03'], isMine: true, ownerKnown: true }] }));
  await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'My Library', exact: true }).click();
  await page.getByRole('button', { name: 'Series picks', exact: true }).click();
  await page.getByRole('button', { name: 'Remove Caminandes from collection' }).click();
  await expect(page.getByRole('dialog', { name: 'Remove from collection' })).toContainText('Do you want to remove this series from the collection?');
});

test('a collection card menu can remove the collection', async ({ page }) => {
  const collections = [{ id: 'one', name: 'Favorites', description: '', items: [], isMine: true, ownerKnown: true }];
  await page.route('**/api/collections', route => route.fulfill({ json: collections }));
  await page.route('**/api/collections/one', route => { collections.length = 0; return route.fulfill({ json: {} }); });
  await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'My Library', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Options for Favorites' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();
  const options = page.getByRole('button', { name: 'Options for Favorites' });
  await options.click();
  await options.locator('..').getByRole('button', { name: 'Delete collection' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Remove collection' });
  await confirmation.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Favorites', exact: true })).toHaveCount(0);
});

test('saving into a collection also saves the title to My Library', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('saved-library', '[]'));
  const collection = { id: 'favorites', name: 'Favorites', description: '', items: [], isMine: true, ownerKnown: true };
  await page.route('**/api/collections', route => route.fulfill({ json: [collection] }));
  await page.route('**/api/collections/favorites/items/*', route => { collection.items = ['vid-01']; return route.fulfill({ json: collection }); });
  await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'More info' }).click();
  await page.getByRole('button', { name: 'Save to library' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add to collection' });
  await dialog.getByRole('button', { name: 'Include in Favorites' }).click();
  await expect(dialog.getByRole('button', { name: 'Include in Favorites' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Saved to library' })).toBeVisible();
});

test('collection page menu can edit and copy its link', async ({ page }) => {
  const collection = { id: 'one', name: 'Christmas movies', description: '', items: [], isMine: true, ownerKnown: true };
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copiedCollectionUrl = value; } } }); });
  await page.route('**/api/collections', route => route.fulfill({ json: [collection] }));
  await page.route('**/api/collections/one', route => { collection.name = 'Winter movies'; return route.fulfill({ json: collection }); });
  await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'My Library', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Options for Christmas movies' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Christmas movies', exact: true }).click();
  const heading = page.getByRole('heading', { name: 'Christmas movies' });
  const options = page.getByRole('button', { name: 'Options for Christmas movies' });
  const [headingBox, optionsBox] = await Promise.all([heading.boundingBox(), options.boundingBox()]);
  expect(optionsBox.x).toBeGreaterThan(headingBox.x + headingBox.width);
  await options.click();
  const menu = options.locator('..').locator('.collection-actions-menu');
  await expect(menu).toHaveCSS('backdrop-filter', 'none');
  await expect(menu).toHaveCSS('background-image', /radial-gradient/);
  await menu.getByRole('button', { name: 'Edit collection' }).click();
  await page.getByRole('textbox', { name: 'Collection name' }).fill('Winter movies');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Winter movies' })).toBeVisible();
  const updatedOptions = page.getByRole('button', { name: 'Options for Winter movies' });
  await updatedOptions.click();
  await updatedOptions.locator('..').getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('status')).toContainText('Link copied.');
  expect(await page.evaluate(() => new URL(window.copiedCollectionUrl).searchParams.get('collection'))).toBe('one');
});

test('series save dialog uses series copy', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('saved-library', '[]'));
  await page.route('**/api/collections', route => route.fulfill({ json: [] }));
  await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'View Caminandes' }).first().click();
  await page.getByRole('button', { name: 'Save to library' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add to collection' });
  await expect(dialog).toContainText('Your series is saved. Do you want to add it to a collection?');
  await expect(dialog.getByRole('button', { name: 'Create new collection' })).toContainText('+');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Saved to library' })).toBeVisible();
});
