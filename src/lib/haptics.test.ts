import { buzz } from './haptics';

test('buzz vibrates where the phone can, and is silent where it cannot', () => {
  const vibrate = vi.fn(() => true);
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  buzz(12);
  expect(vibrate).toHaveBeenCalledWith(12);
  Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true });
  expect(() => buzz()).not.toThrow();
});
