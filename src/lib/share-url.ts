/** Shared links must target the public deployment, never an editor/preview origin. */
export const PUBLIC_APP_ORIGIN = 'https://cool-quiz-o-net.lovable.app';

export function publicShareUrl(path: string) {
  if (!path.startsWith('/shared-drill/') || path.startsWith('//')) {
    throw new Error('ไม่พบเส้นทางแบบฝึกที่แชร์');
  }
  return new URL(path, PUBLIC_APP_ORIGIN).href;
}