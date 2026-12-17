// Hosted only behind the owner-only Sites access policy. Every asset and API
// request goes through that policy, including authenticated service reads.
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const fail = status => new Response(null, { status, headers });

async function listClips(bucket) {
  const clips = [];
  let cursor;
  do {
    const page = await bucket.list({prefix: "clips/", include: ["customMetadata"], cursor});
    for (const item of page.objects) {
      const metadata = item.customMetadata;
      clips.push({
        id: item.key.slice(6), created: item.uploaded.toISOString(),
        note: decodeURIComponent(metadata.note), duration: Number(metadata.duration),
        sampleRate: Number(metadata.sampleRate)
      });
    }
    cursor = page.truncated ? page.cursor : null;
  } while (cursor);
  clips.sort((a, b) => b.created.localeCompare(a.created));
  return Response.json(clips, {headers});
}

async function saveClip(request, bucket, id) {
  if (Number(request.headers.get("content-length")) > 12500000) return fail(413);
  const form = await request.formData().catch(() => null);
  // Multipart form submissions can turn textarea line breaks into CRLF.
  const rawNote = form?.get("note");
  const note = typeof rawNote === "string" ? rawNote.replace(/\r\n?/g, "\n") : "";
  const file = form?.get("audio");
  if (!note.trim() || note.length > 180 ||
      !(file instanceof Blob) || file.size < 68 || file.size > 12000000) return fail(400);
  const data = await file.arrayBuffer();
  const wav = new DataView(data);
  const tag = (index, length) => new TextDecoder().decode(new Uint8Array(data, index, length));
  const uint = pos => wav.getUint32(pos, true);
  const rate = uint(24);
  const start = 52 + uint(40);
  if (tag(0, 4) !== "RIFF" || tag(8, 8) !== "WAVEfmt " || uint(4) !== file.size - 8 ||
      wav.getUint16(20, true) !== 1 || wav.getUint16(22, true) !== 1 ||
      wav.getUint16(34, true) !== 16 || rate < 8000 || rate > 192000 ||
      tag(36, 4) !== "LIST" || tag(44, 8) !== "INFOICMT" || start > file.size || start < 66 ||
      uint(52) < 2 || 56 + uint(52) > start - 8 || tag(56, uint(52) - 1) !== note ||
      tag(start - 8, 4) !== "data" || uint(start - 4) !== file.size - start) return fail(400);
  const duration = (file.size - start) / (2 * rate);
  if (duration < .25 || duration > 30) return fail(400);
  // The client keeps this UUID across retries. One atomic object holds both note and audio.
  await bucket.put("clips/" + id, data, {
    customMetadata: {note: encodeURIComponent(note), duration: String(duration), sampleRate: String(rate)},
    httpMetadata: {contentType: "audio/wav"}
  });
  return Response.json({ id }, {headers});
}

async function readClip(request, bucket, key) {
  const object = await bucket.get(key, {range: request.headers});
  if (!object) return fail(404);
  const meta = {...headers, "Content-Type": "audio/wav", "Accept-Ranges": "bytes"};
  const range = object.range;
  if (request.headers.has("Range") && range && Number.isFinite(range.offset) && Number.isFinite(range.length)) {
    meta["Content-Range"] = "bytes " + range.offset + "-" + (range.offset + range.length - 1) + "/" + object.size;
    meta["Content-Length"] = String(range.length);
    return new Response(object.body, {status: 206, headers: meta});
  }
  meta["Content-Length"] = String(object.size);
  return new Response(object.body, {headers: meta});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (Object.hasOwn(files, path)) {
      const type = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "text/javascript" : "text/css";
      return new Response(files[path], {headers: {...headers, "Content-Type": type + "; charset=utf-8"}});
    }
    if (path === "/api/clips" && request.method === "GET") return listClips(env.BUCKET);
    const match = path.match(/^\/api\/clips\/([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/);
    if (!match) return fail(404);
    const key = "clips/" + match[1];
    if (request.method === "GET") return readClip(request, env.BUCKET, key);
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return fail(403);
    if (request.method === "PUT") return saveClip(request, env.BUCKET, match[1]);
    if (request.method === "DELETE" && request.headers.get("X-Phase-Lab") === "delete") {
      await env.BUCKET.delete(key);
      return fail(204);
    }
    return fail(405);
  }
};
