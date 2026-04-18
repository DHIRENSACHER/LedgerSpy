import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock Web Worker for test environment
class MockWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;

  postMessage(_data: unknown): void {
    // no-op in tests
  }

  terminate(): void {
    // no-op in tests
  }
}

vi.stubGlobal('Worker', MockWorker);

// Mock crypto.subtle for test environment (jsdom doesn't implement it)
vi.stubGlobal('crypto', {
  subtle: {
    digest: async (_algorithm: string, _data: ArrayBuffer): Promise<ArrayBuffer> => {
      // Simple mock — returns a 32-byte buffer
      return new ArrayBuffer(32);
    },
  },
  getRandomValues: (arr: Uint8Array): Uint8Array => {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    return arr;
  },
});

// Mock ResizeObserver
vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

// Mock performance.memory
Object.defineProperty(performance, 'memory', {
  value: { usedJSHeapSize: 50 * 1024 * 1024, totalJSHeapSize: 128 * 1024 * 1024 },
  writable: true,
});
