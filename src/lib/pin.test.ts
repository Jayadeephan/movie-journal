import { clearPin, hasPin, setPin, verifyPin } from './pin';

beforeEach(() => localStorage.clear());

test('PIN must be 4–6 digits', async () => {
  await expect(setPin('12')).rejects.toThrow();
  await expect(setPin('1234567')).rejects.toThrow();
  await expect(setPin('12a4')).rejects.toThrow();
  expect(hasPin()).toBe(false);
});

test('verifyPin is true only for the right PIN, and the PIN is not stored in plain text', async () => {
  await setPin('2580');
  expect(hasPin()).toBe(true);
  expect(localStorage.getItem('mj-pin')).not.toContain('2580');
  expect(await verifyPin('2580')).toBe(true);
  expect(await verifyPin('0000')).toBe(false);
  clearPin();
  expect(hasPin()).toBe(false);
});
