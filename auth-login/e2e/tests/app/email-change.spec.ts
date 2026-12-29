import { button, createVerifiedUser, field, heading, link, login, newEmail, PASSWORD, submitLogin, toast } from '../../support/app';
import { expect, newPage, test } from '../../support/fixtures';
import { expectSignedInAs } from '../../support/home';
import { emailLink, expectEmail, subjects } from '../../support/mail';
import { paths, texts } from '../../support/texts';

const copy = texts.changeEmail;
const confirmation = texts.confirmEmailChange;

async function requestChange(page: Parameters<typeof login>[0], address: string, password: string) {
  await page.goto(paths.changeEmail);
  await field(page, copy.newEmail).fill(address);
  await field(page, texts.fields.password).fill(password);
  await button(page, copy.submit).click();
}

test('change the email with the password and a link sent to the new address', async ({ page, newContext }) => {
  // Two accounts, three requests and two extra browsers
  test.slow();
  const email = await createVerifiedUser(page, 'change');
  await login(page, email);
  const other = await newPage(newContext);
  await login(other, email);
  const taken = await createVerifiedUser(await newPage(newContext), 'taken');

  // Reached from home; validation puts the focus on the first problem
  await link(page, copy.title).click();
  await expect(heading(page, copy.title)).toBeFocused();
  await button(page, copy.submit).click();
  await expect(field(page, copy.newEmail)).toBeFocused();
  await expect(page.getByText(texts.validation.emailRequired)).toBeVisible();
  await expect(page.getByText(texts.validation.passwordRequired)).toBeVisible();

  // A wrong password sends nothing
  const next = newEmail('changed');
  await requestChange(page, next, 'wrong-password-000');
  await expect(toast(page)).toContainText(copy.wrongPassword);
  await expect(field(page, texts.fields.password)).toHaveAttribute('aria-invalid', 'true');

  // The answer is the same for a free address and for one that already has an account
  const sent = page.getByRole('status').filter({ hasText: copy.sent });
  await requestChange(page, next, PASSWORD);
  await expect(sent).toBeVisible();
  await requestChange(page, taken, PASSWORD);
  await expect(sent).toBeVisible();
  // ... and that second request replaced the first link, as any new request does
  await requestChange(page, next, PASSWORD);
  await expect(sent).toBeVisible();
  const url = await emailLink(next, subjects.emailChange, 2);

  // Nothing changed yet, and opening the link does nothing by itself
  await page.goto(paths.home);
  await expectSignedInAs(page, email);
  await page.goto(url);
  await expect(page).toHaveURL((current) => current.pathname === paths.confirmEmailChange && current.search === '');
  await expect(heading(page, confirmation.title)).toBeVisible();
  // A wrong password does not use the link
  await field(page, texts.fields.password).fill('wrong-password-000');
  await button(page, confirmation.submit).click();
  await expect(toast(page)).toContainText(texts.verification.wrongPassword);
  await expect(field(page, texts.fields.password)).toHaveAttribute('aria-invalid', 'true');
  await field(page, texts.fields.password).fill(PASSWORD);
  await button(page, confirmation.submit).click();
  await expect(page.getByRole('status')).toContainText(confirmation.success);
  await expect(page.getByRole('status')).toBeFocused();

  // The previous address is told, this session stays and the other one ends
  await expectEmail(email, subjects.emailChanged);
  await link(page, texts.links.goHome).click();
  await expectSignedInAs(page, next);
  await other.reload();
  await expect(other).toHaveURL((current) => current.pathname === paths.login);

  // The old address no longer signs in; the new one does
  await submitLogin(other, email, PASSWORD);
  await expect(toast(other)).toContainText(texts.errors.INVALID_CREDENTIALS);
  await login(other, next);
  await expectSignedInAs(other, next);

  // Single use
  await page.goto(url);
  await field(page, texts.fields.password).fill(PASSWORD);
  await button(page, confirmation.submit).click();
  await expect(page.getByRole('alert')).toContainText(confirmation.invalidLink);
});
