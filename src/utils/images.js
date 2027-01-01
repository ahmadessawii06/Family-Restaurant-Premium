// Menu images are stored as /images/...; a site published under a sub-path needs that path in front.
export const withBase = (src) => (/^\/(?!\/)/.test(src) ? import.meta.env.BASE_URL + src.slice(1) : src);

export function imagePayload(url, uploaded) {
  if (!uploaded || uploaded.imageUrl !== url) return { image: url || '' };
  return { image: url, imageUrl: url, imagePublicId: uploaded.imagePublicId, imageVersion: uploaded.imageVersion, imageUploadToken: uploaded.imageUploadToken };
}
