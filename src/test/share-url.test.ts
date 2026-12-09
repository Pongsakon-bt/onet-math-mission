import { describe, expect, it } from 'vitest';
import { publicShareUrl } from '@/lib/share-url';

describe('public drill share links', () => {
  it('always points to the public app instead of the restricted project preview', () => {
    expect(publicShareUrl('/shared-drill/example-token')).toBe('https://cool-quiz-o-net.lovable.app/shared-drill/example-token');
  });
  it('does not accept another host or an unrelated route', () => {
    expect(() => publicShareUrl('//example.com/shared-drill/test')).toThrow();
    expect(() => publicShareUrl('/admin')).toThrow();
  });
});