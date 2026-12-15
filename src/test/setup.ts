import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

// Node's URL.createObjectURL can't read jsdom Blobs; give each blob a fake URL instead.
let blobN = 0;
URL.createObjectURL = () => `blob:test/${++blobN}`;
URL.revokeObjectURL = () => {};
