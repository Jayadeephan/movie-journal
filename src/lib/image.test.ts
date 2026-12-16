import { fitWithin } from './image';

test('fitWithin scales the longest edge down to max', () => {
  expect(fitWithin(4000, 3000, 1600)).toEqual({ w: 1600, h: 1200 });
  expect(fitWithin(3000, 4000, 1600)).toEqual({ w: 1200, h: 1600 });
});

test('fitWithin leaves small images alone', () => {
  expect(fitWithin(800, 600, 1600)).toEqual({ w: 800, h: 600 });
});

test('imageSize reads the width and height', async () => {
  const { imageSize } = await import('./image');
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 300, height: 450, close() {} })));
  try {
    expect(await imageSize(new Blob(['x'], { type: 'image/jpeg' }))).toEqual({ w: 300, h: 450 });
  } finally {
    vi.unstubAllGlobals();
  }
});
