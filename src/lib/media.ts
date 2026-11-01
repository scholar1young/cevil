import "server-only";

export function mediaUrl(mediaId: number) {
  return `/api/media/${mediaId}`;
}