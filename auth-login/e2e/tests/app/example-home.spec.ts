// Keyboard use of the example home and admin pages: delete this file together with them.
import { ADMINS, button, emailField, link, passwordField } from '../../support/app';
import { adminLink, expectAdminConfirmed, expectSignedInAs } from '../../support/home';
import { expect, test } from '../../support/fixtures';
import { paths, texts } from '../../support/texts';

const { first } = ADMINS;

test('the example home and admin pages work with the keyboard', async ({ page }) => {
  await page.goto(paths.login);
  await emailField(page).fill(first.email);
  await passwordField(page).fill(first.password);
  await page.keyboard.press('Enter');
  await expectSignedInAs(page, first.email);
  await page.keyboard.press('Tab');
  await expect(adminLink(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expectAdminConfirmed(page);
  await page.keyboard.press('Tab');
  await expect(link(page, texts.links.backHome)).toBeFocused();
  await page.keyboard.press('Enter');
  await expectSignedInAs(page, first.email);
  await adminLink(page).focus();
  await page.keyboard.press('Tab');
  await expect(link(page, texts.changeEmail.title)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, texts.session.logout)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page).toHaveURL((url) => url.pathname === paths.login);
});
