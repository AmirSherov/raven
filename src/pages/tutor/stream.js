import { request, ApiError } from '../../api';

// POSTs to an SSE endpoint and calls onEvent for every `data:` JSON event. Resolves when the stream ends.
export async function streamPost(path, body, onEvent, signal) {
  let res;
  try { res = await request('POST', path, { body, raw: true, signal }); }
  catch (e) { if (signal?.aborted) return; throw e; }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const d = data?.detail;
    throw new ApiError(res.status, typeof d === 'string' ? d : `Request failed (${res.status})`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        for (const line of block.split('\n')) {
          if (line.startsWith('data:')) { try { onEvent(JSON.parse(line.slice(5))); } catch { /* ignore bad chunk */ } }
        }
      }
    }
  } catch (e) {
    if (!signal?.aborted) throw new ApiError(0, 'Connection lost while the answer was streaming.');
  }
}

// Downscale images in the browser so uploads stay small and fast.
export function compressImage(file, maxSide = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
    img.src = url;
  });
}
