import { expect, test } from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
});

test('small phone catalog and model controls remain usable', async ({browser}) => {
  test.setTimeout(70000);
  const page = await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.text().includes('Shader Error')) errors.push(msg.text())});
  await page.goto('/');
  await expect(page.getByText(/Beş okyanus kuşağına dalın/)).toBeInViewport();
  await expect(page.getByRole('button', { name: 'DALIŞA BAŞLA', exact: true })).toBeInViewport();
  await page.getByRole('button',{name:'CANLILAR',exact:true}).tap();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Katalog filtresi').selectOption('epipelagic');
  await dialog.getByRole('textbox').fill('kaplumba');
  await expect(dialog.locator('img').first()).toBeInViewport();
  await dialog.getByRole('button',{name:'İNCELE',exact:true}).tap();
  await expect(dialog.getByTitle(/Sketchfab 3B model/)).toHaveAttribute(
    'src', /sketchfab\.com\/models\/442800e6cfe0447ba51327f863c45d7e\/embed/
  );
  await expect(dialog.getByRole('link', {name: 'CC BY 4.0'})).toBeVisible();
  const photo=dialog.getByRole('button',{name:'BELGESEL FOTOĞRAFI'});
  const close=dialog.getByRole('button',{name:'Kapat'});
  const a=await photo.boundingBox(), b=await close.boundingBox();
  expect(a && b && (a.y >= b.y+b.height || a.x+a.width <= b.x)).toBeTruthy();
  await photo.tap();
  await expect(dialog.locator('img').first()).toBeVisible();
  await close.tap();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
  await page.close();
});

test('menu jumps do not discover the animal behind a button', async ({page}) => {
  test.setTimeout(70000);
  await page.goto('/');
  await page.getByRole('button',{name:'MENÜ',exact:true}).click();
  await page.getByRole('button',{name:/RMS TİTANİC BATIĞI/}).click();
  await expect(page.getByText('-3.800 m',{exact:true})).toBeVisible({timeout:18000});
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTitle('Dalış Keşif Raporunu Aç')).toContainText(/•\s*0/);
  const story = page.getByRole('heading',{name:'RMS TİTANİC BATIĞI'});
  await page.getByRole('button',{name:'Bilgi kartlarını gizle'}).click();
  await expect(story).toBeHidden();
  await page.getByRole('button',{name:'Bilgi kartlarını göster'}).click();
  await expect(story).toBeVisible();
  await page.getByRole('button',{name:'Okyanus Sesini Aç'}).click();
  await page.getByRole('button',{name:'Sesi Kapat'}).click();
  await page.getByRole('button',{name:'YÜZEY',exact:true}).click();
  await expect(page.getByText('YÜZEY (+40 m)',{exact:true})).toBeVisible({timeout:18000});
});
