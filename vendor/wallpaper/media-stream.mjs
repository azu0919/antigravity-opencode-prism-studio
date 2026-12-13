// Obsidian Prism — Channel 7 127.0.0.1 本地流媒体服务、单 fd 206 Range（最高 2 GiB）与 Blob 回退
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  ALLOWED_EXT_ORIGIN_RE,
  ALLOWED_ORIGIN_RE,
  CONTROL_CHAR_RE,
  MAX_BLOB_FALLBACK_BYTES,
  MAX_IMAGE_FILE_BYTES,
  MAX_VIDEO_FILE_BYTES,
  MAX_WEB_ASSET_BYTES,
  MAX_WEB_ENTRY_BYTES,
  RECENT_ID_RE,
  URL_SCHEME_RE,
  WORKSHOP_ID_RE,
  hasRedlineSegment,
  hasSymlinkInChain,
  hasWindowsShortNameSegment,
  isPlainObject,
  isSensitiveSystemOrCredentialPath,
  isStrictlyWithinDir,
  isSystemOrBlockedSubpath,
  isUncOrDevicePath,
  readSmallTextFileSingleFdSync,
  realpathNativeCleanSync,
  validateWallpaperMediaPath,
  validateWebWallpaperAssetPath,
  verifyMediaMagicBytes,
} from './media-security.mjs';
import { resolveAuthorizedSteamItem } from './steam-connector.mjs';
import { readBlobFileAsync } from './media-blob-reader.mjs';

export { readBlobFileAsync };

function resolveValidatedBakedCacheRootSync(renderedCacheDir, validateOpts = {}) {
  if (typeof renderedCacheDir !== 'string') {
    return { ok: false, code: 'invalid-cache-dir', error: 'Baked scene cache directory must be a non-empty string' };
  }
  const trimmed = renderedCacheDir.trim();
  if (!trimmed || trimmed.length > 4096 || CONTROL_CHAR_RE.test(trimmed) || URL_SCHEME_RE.test(trimmed)) {
    return { ok: false, code: 'invalid-cache-dir', error: 'Baked scene cache directory path is invalid' };
  }
  if (isUncOrDevicePath(trimmed)) {
    return { ok: false, code: 'blocked-unc-or-device', error: 'UNC and NT device paths are not allowed' };
  }
  const resolved = path.resolve(trimmed);
  if (isUncOrDevicePath(resolved) || hasWindowsShortNameSegment(resolved) || hasRedlineSegment(resolved) || isSystemOrBlockedSubpath(resolved, validateOpts)) {
    return { ok: false, code: 'blocked-sensitive-path', error: 'Baked scene cache directory is in a blocked location' };
  }
  let dirStat;
  try {
    dirStat = fs.lstatSync(resolved);
  } catch (err) {
    const code = err && err.code === 'ENOENT' ? 'dir-not-found' : 'dir-unreadable';
    return { ok: false, code, error: `Baked scene cache directory not accessible: ${code}` };
  }
  if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
    return { ok: false, code: dirStat.isSymbolicLink() ? 'symlink-not-allowed' : 'not-a-directory', error: 'Baked scene cache directory must be a non-symlink directory' };
  }
  let realCacheDir;
  try {
    realCacheDir = realpathNativeCleanSync(resolved);
  } catch {
    return { ok: false, code: 'dir-unreadable', error: 'Failed to resolve canonical baked scene cache directory' };
  }
  if (isUncOrDevicePath(realCacheDir) || hasWindowsShortNameSegment(realCacheDir) || hasRedlineSegment(realCacheDir) || isSystemOrBlockedSubpath(realCacheDir, validateOpts)) {
    return { ok: false, code: 'blocked-sensitive-path', error: 'Resolved baked scene cache directory is in a blocked location' };
  }
  return { ok: true, realCacheDir };
}

// 严格校验由 Scene DLC 烘焙缓存目录生成的 .mp4 视频，绝不放宽普通 local 路径对 .gemini/.antigravity 的隔离防线
export function validateBakedSceneVideoPath(filePath, renderedCacheDir, validateOpts = {}) {
  const rootCheck = resolveValidatedBakedCacheRootSync(renderedCacheDir, validateOpts);
  if (!rootCheck.ok) return rootCheck;
  const realCacheDir = rootCheck.realCacheDir;

  if (typeof filePath !== 'string') {
    return { ok: false, code: 'invalid-path', error: 'Baked scene video path must be a non-empty string' };
  }
  const trimmed = filePath.trim();
  if (!trimmed || trimmed.length > 4096 || CONTROL_CHAR_RE.test(trimmed)) {
    return { ok: false, code: 'invalid-path', error: 'Baked scene video path is empty or contains control characters' };
  }
  if (URL_SCHEME_RE.test(trimmed)) {
    return { ok: false, code: 'invalid-scheme', error: 'Only local file paths are allowed' };
  }
  if (isUncOrDevicePath(trimmed)) {
    return { ok: false, code: 'blocked-unc-or-device', error: 'UNC and NT device paths are not allowed' };
  }
  const rawExt = path.extname(trimmed).toLowerCase();
  if (rawExt !== '.mp4') {
    return { ok: false, code: 'unsupported-extension', error: 'Baked scene video must use .mp4 extension' };
  }

  const resolved = path.resolve(trimmed);
  if (isUncOrDevicePath(resolved)) {
    return { ok: false, code: 'blocked-unc-or-device', error: 'UNC and NT device paths are not allowed' };
  }
  if (hasWindowsShortNameSegment(resolved) || hasRedlineSegment(resolved) || isSystemOrBlockedSubpath(resolved, validateOpts)) {
    return { ok: false, code: 'blocked-sensitive-path', error: 'Baked scene video path is in a blocked location' };
  }
  if (!isStrictlyWithinDir(resolved, realCacheDir)) {
    return { ok: false, code: 'path-outside-root', error: 'Baked scene video must be strictly inside renderedCacheDir' };
  }
  if (hasSymlinkInChain(resolved, realCacheDir)) {
    return { ok: false, code: 'symlink-not-allowed', error: 'Symbolic links are not allowed for baked scene videos' };
  }

  let lst;
  let realPath;
  try {
    lst = fs.lstatSync(resolved);
    if (lst.isSymbolicLink()) return { ok: false, code: 'symlink-not-allowed', error: 'Symbolic link baked scene video is not allowed' };
    if (!lst.isFile()) return { ok: false, code: 'not-a-regular-file', error: 'Baked scene video must be a regular file' };
    realPath = realpathNativeCleanSync(resolved);
  } catch (err) {
    const code = err && err.code === 'ENOENT' ? 'file-not-found' : 'file-unreadable';
    return { ok: false, code, error: `Baked scene video not accessible: ${code}` };
  }

  if (
    isUncOrDevicePath(realPath) ||
    hasWindowsShortNameSegment(realPath) ||
    hasRedlineSegment(realPath) ||
    isSystemOrBlockedSubpath(realPath, validateOpts) ||
    !isStrictlyWithinDir(realPath, realCacheDir) ||
    hasSymlinkInChain(realPath, realCacheDir)
  ) {
    return { ok: false, code: 'path-outside-root', error: 'Canonical baked scene video escapes renderedCacheDir' };
  }
  if (path.extname(realPath).toLowerCase() !== '.mp4') {
    return { ok: false, code: 'unsupported-extension', error: 'Canonical baked scene video must be .mp4' };
  }

  const maxBytes =
    Number.isFinite(Number(validateOpts.maxVideoBytes)) && Number(validateOpts.maxVideoBytes) > 0
      ? Number(validateOpts.maxVideoBytes)
      : MAX_VIDEO_FILE_BYTES;
  let fd = null;
  try {
    fd = fs.openSync(realPath, 'r');
    const st = fs.fstatSync(fd);
    if (!st.isFile() || (lst.ino && st.ino && (lst.ino !== st.ino || lst.dev !== st.dev))) {
      return { ok: false, code: 'file-unreadable', error: 'Baked scene video changed during verification' };
    }
    if (st.size <= 0) return { ok: false, code: 'empty-file', error: 'Baked scene video is empty' };
    if (st.size > maxBytes) {
      return { ok: false, code: 'file-too-large', error: `Baked scene video exceeds max allowed size (${maxBytes} bytes)` };
    }
    const hdr = Buffer.alloc(64);
    const bytesRead = fs.readSync(fd, hdr, 0, hdr.length, 0);
    if (!verifyMediaMagicBytes('.mp4', hdr, bytesRead)) {
      return { ok: false, code: 'invalid-magic-bytes', error: 'Baked scene video signature does not match MP4 format' };
    }
    return {
      ok: true,
      realPath,
      ext: '.mp4',
      mediaType: 'video',
      mimeType: 'video/mp4',
      size: st.size,
      isBakedSceneVideo: true,
      renderedCacheDir: realCacheDir,
      expectedRootDir: realCacheDir,
    };
  } catch {
    return { ok: false, code: 'file-unreadable', error: 'Failed to read baked scene video' };
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

export function timingSafeStrEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function buildWebEntryShimHtml(rawHtml, defaultProperties) {
  const html = typeof rawHtml === 'string' ? rawHtml : '';
  const propsObj = isPlainObject(defaultProperties) ? defaultProperties : {};
  const safePropsJson = JSON.stringify(propsObj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const shimScript =
    '<script>(function(){' +
    'try{var NI=window.Image;if(typeof NI==="function"){var PI=function(w,h){var i=arguments.length>1?new NI(w,h):arguments.length===1?new NI(w):new NI();try{i.crossOrigin="anonymous";}catch(_c){}return i;};PI.prototype=NI.prototype;try{Object.setPrototypeOf(PI,NI);}catch(_p){}window.Image=PI;}}catch(_i){}' +
    'try{var oCE=Document.prototype.createElement;if(typeof oCE==="function"){Document.prototype.createElement=function(t){var el=oCE.apply(this,arguments);if(typeof t==="string"){var tl=t.toLowerCase();if(tl==="img"||tl==="video"){try{el.crossOrigin="anonymous";}catch(_c){}}}return el;};}}catch(_d){}' +
    'try{var iP=window.HTMLImageElement&&window.HTMLImageElement.prototype;var sD=iP&&Object.getOwnPropertyDescriptor(iP,"src");if(sD&&typeof sD.set==="function"){Object.defineProperty(iP,"src",{configurable:true,enumerable:sD.enumerable!==false,get:sD.get,set:function(v){try{if(this.crossOrigin==null&&typeof v==="string"){var tv=v.trim();if(tv&&!/^(data|blob):/i.test(tv)){this.crossOrigin="anonymous";}}}catch(_c){}return sD.set.call(this,v);}});}}catch(_s){}' +
    'try{var wpDpr=Math.min(2,Math.max(1,Number(window.devicePixelRatio)||1));if(wpDpr>1.05){var cP=window.HTMLCanvasElement&&window.HTMLCanvasElement.prototype;if(cP){[["width","clientWidth","__wpDprW","__wpLogW"],["height","clientHeight","__wpDprH","__wpLogH"]].forEach(function(it){var d=Object.getOwnPropertyDescriptor(cP,it[0]);if(d&&typeof d.set==="function"&&typeof d.get==="function"){Object.defineProperty(cP,it[0],{configurable:true,enumerable:d.enumerable!==false,get:function(){return(this[it[2]]>1&&this[it[3]]>0)?this[it[3]]:d.get.call(this);},set:function(v){var n=Math.round(Number(v)||0),cl=this[it[1]]||0;if(n>0&&cl>0&&Math.abs(n-cl)<=2){this[it[2]]=wpDpr;this[it[3]]=n;return d.set.call(this,Math.round(n*wpDpr));}this[it[2]]=1;this[it[3]]=0;return d.set.call(this,v);}});}});}var wCtors=[window.WebGLRenderingContext,window.WebGL2RenderingContext];wCtors.forEach(function(C){var p=C&&C.prototype;if(!p)return;["viewport","scissor"].forEach(function(fn){var orig=p[fn];if(typeof orig==="function"){p[fn]=function(x,y,w,h){var c=this&&this.canvas,dw=(c&&c.__wpDprW>1)?c.__wpDprW:1,dh=(c&&c.__wpDprH>1)?c.__wpDprH:1;if((dw>1||dh>1)&&w<=(c.__wpLogW||0)+2&&h<=(c.__wpLogH||0)+2){return orig.call(this,Math.round(x*dw),Math.round(y*dh),Math.round(w*dw),Math.round(h*dh));}return orig.apply(this,arguments);};}});});}}catch(_r){}' +
    'var mkStore=function(){var m=new Map();return{' +
    'getItem:function(k){k=String(k);return m.has(k)?m.get(k):null;},' +
    'setItem:function(k,v){m.set(String(k),String(v));},' +
    'removeItem:function(k){m.delete(String(k));},' +
    'clear:function(){m.clear();},' +
    'key:function(i){var a=Array.from(m.keys());return i>=0&&i<a.length?a[i]:null;},' +
    'get length(){return m.size;}' +
    '};};' +
    '["localStorage","sessionStorage"].forEach(function(n){try{var s=window[n];if(s){s.getItem("__wp_probe__");}}catch(_e){try{Object.defineProperty(window,n,{value:mkStore(),configurable:true});}catch(_e2){}}});' +
    'window.wallpaperRegisterAudioListener=window.wallpaperRegisterAudioListener||function(){};' +
    'var PROPS=' + safePropsJson + ';' +
    'var HAS_PROPS=Object.keys(PROPS).length>0;' +
    'var appliedGen=null,appliedUser=null;' +
    'var applyProps=function(){try{document.querySelectorAll("video,audio").forEach(function(m){try{m.muted=true;m.volume=0;}catch(_v){}});}catch(_m){}try{var l=window.wallpaperPropertyListener;if(!l||typeof l!=="object")return;' +
    'if(typeof l.applyGeneralProperties==="function"&&l.applyGeneralProperties!==appliedGen){appliedGen=l.applyGeneralProperties;try{appliedGen({fps:30});}catch(_g){}}' +
    'if(HAS_PROPS&&typeof l.applyUserProperties==="function"&&l.applyUserProperties!==appliedUser){appliedUser=l.applyUserProperties;try{appliedUser(PROPS);}catch(_u){}}' +
    '}catch(_e){}};' +
    'var origRaf=window.requestAnimationFrame&&window.requestAnimationFrame.bind(window);' +
    'var origCaf=window.cancelAnimationFrame&&window.cancelAnimationFrame.bind(window);' +
    'var wpPaused=false,rafSeq=0,heldRaf=new Map(),liveRaf=new Map();' +
    'if(origRaf){' +
    'window.requestAnimationFrame=function(cb){if(typeof cb!=="function")return 0;var id=++rafSeq;if(wpPaused){heldRaf.set(id,cb);return id;}var rid=origRaf(function(ts){liveRaf.delete(id);if(wpPaused){heldRaf.set(id,cb);return;}cb(ts);});liveRaf.set(id,{rid:rid,cb:cb});return id;};' +
    'window.cancelAnimationFrame=function(id){heldRaf.delete(id);var e=liveRaf.get(id);if(e){liveRaf.delete(id);if(origCaf)try{origCaf(e.rid);}catch(_c){}}};' +
    '}' +
    'var setVisPaused=function(p){p=Boolean(p);if(p===wpPaused)return;wpPaused=p;if(p){liveRaf.forEach(function(e,id){if(origCaf)try{origCaf(e.rid);}catch(_c){}heldRaf.set(id,e.cb);});liveRaf.clear();try{document.querySelectorAll("video,audio").forEach(function(m){try{m.pause();}catch(_v){}});}catch(_m){}try{var lp=window.wallpaperPropertyListener;if(lp&&typeof lp.setPaused==="function")lp.setPaused(true);}catch(_l){}}else{try{document.querySelectorAll("video").forEach(function(v){try{v.muted=true;v.volume=0;var pr=v.play();if(pr&&typeof pr.catch==="function")pr.catch(function(){});}catch(_v){}});}catch(_m){}try{var lr=window.wallpaperPropertyListener;if(lr&&typeof lr.setPaused==="function")lr.setPaused(false);}catch(_l){}if(origRaf&&heldRaf.size){var q=Array.from(heldRaf.entries());heldRaf.clear();q.forEach(function(pair){var id=pair[0],cb=pair[1];var rid=origRaf(function(ts){liveRaf.delete(id);if(wpPaused){heldRaf.set(id,cb);return;}cb(ts);});liveRaf.set(id,{rid:rid,cb:cb});});}}};' +
    'window.addEventListener("message",function(ev){var d=ev&&ev.data;if(d&&typeof d==="object"&&d.type==="ag-wp-vis"){setVisPaused(Boolean(d.paused));}});' +
    'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",function(){setTimeout(applyProps,60);},{once:true});}else{setTimeout(applyProps,60);}' +
    'window.addEventListener("load",function(){applyProps();},{once:true});' +
    '})();</script>';
  const headMatch = /<head\b[^>]*>/i.exec(html);
  if (headMatch) {
    const idx = headMatch.index + headMatch[0].length;
    return html.slice(0, idx) + shimScript + html.slice(idx);
  }
  return shimScript + html;
}

export function buildWebSandboxCsp(port) {
  return `default-src http://127.0.0.1:${port} data: blob:; script-src http://127.0.0.1:${port} 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; style-src http://127.0.0.1:${port} 'unsafe-inline' blob:; img-src http://127.0.0.1:${port} data: blob:; media-src http://127.0.0.1:${port} data: blob:; font-src http://127.0.0.1:${port} data: blob:; connect-src http://127.0.0.1:${port} data: blob:; worker-src http://127.0.0.1:${port} blob:; object-src 'none'; frame-src 'none'; base-uri http://127.0.0.1:${port}; form-action 'none'`;
}

export function parseSingleByteRange(rangeHeader, fileSize) {
  if (typeof rangeHeader !== 'string') return null;
  const trimmed = rangeHeader.trim();
  const m = /^bytes=(\d*)-(\d*)$/i.exec(trimmed);
  if (!m) return { invalid: true };
  const [, rawStart, rawEnd] = m;
  if (rawStart === '' && rawEnd === '') return { invalid: true };

  let start;
  let end;
  if (rawStart === '') {
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return { invalid: true };
    start = Math.max(0, fileSize - suffix);
    end = fileSize - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd === '' ? fileSize - 1 : Number(rawEnd);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return { invalid: true };
    if (start < 0 || start >= fileSize || end < start) return { invalid: true };
    if (end >= fileSize) end = fileSize - 1;
  }
  return { invalid: false, start, end };
}

export function createMediaStreamController(ctx) {
  let token = '';
  let rev = 0;
  let server = null;
  let serverPort = 0;
  let serverStartingPromise = null;
  let activeFile = null;
  const activeSockets = new Set();

  // 温和停用当前外置媒体：保留单实例监听端口与在途连接自然收尾，避免切内置壁纸时暴力 sock.destroy() 引发客户端误掉兜底
  function deactivateMedia() {
    activeFile = null;
  }

  function stopServerSync() {
    const srv = server;
    server = null;
    serverPort = 0;
    token = '';
    activeFile = null;
    serverStartingPromise = null;
    for (const sock of activeSockets) {
      try { sock.destroy(); } catch {}
    }
    activeSockets.clear();
    if (!srv) return Promise.resolve();
    return new Promise((resolve) => {
      try { srv.closeAllConnections?.(); } catch {}
      try { srv.close(() => resolve()); } catch { resolve(); }
    });
  }

  function streamVerifiedMedia(req, res, targetMeta, extraHeaders = {}) {
    const validateOpts = ctx.validateOpts || {};
    const method = String(req.method || 'GET').toUpperCase();
    const baseHeaders = {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Accept-Ranges': 'bytes',
      ...extraHeaders,
    };

    const sendPlain = (code, msg, extra = {}) => {
      res.writeHead(code, { ...baseHeaders, ...extra, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(msg);
    };

    if (method !== 'GET' && method !== 'HEAD') {
      return sendPlain(405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
    }
    if (!targetMeta || !targetMeta.realPath) {
      return sendPlain(404, 'Not Found');
    }

    const targetRealPath = targetMeta.realPath;
    const isBakedSceneVideo = Boolean(targetMeta.isBakedSceneVideo);
    const targetExt = (targetMeta.ext || path.extname(targetRealPath)).toLowerCase();
    const targetMime = isBakedSceneVideo ? 'video/mp4' : targetMeta.mimeType;
    const expectedRootDir = targetMeta.expectedRootDir || '';
    let bakedRealRoot = '';
    if (isBakedSceneVideo) {
      if (targetExt !== '.mp4' || path.extname(targetRealPath).toLowerCase() !== '.mp4') {
        return sendPlain(403, 'Invalid target');
      }
      const rootRes = resolveValidatedBakedCacheRootSync(targetMeta.renderedCacheDir || expectedRootDir, validateOpts);
      if (!rootRes.ok) return sendPlain(403, 'Invalid target');
      bakedRealRoot = rootRes.realCacheDir;
      if (hasSymlinkInChain(targetRealPath, bakedRealRoot)) return sendPlain(403, 'Invalid target');
    }
    const defaultMaxBytes = isBakedSceneVideo || targetMeta.mediaType === 'video'
      ? validateOpts.maxVideoBytes || MAX_VIDEO_FILE_BYTES
      : validateOpts.maxImageBytes || MAX_IMAGE_FILE_BYTES;
    const maxBytes =
      Number.isFinite(Number(targetMeta.maxBytes)) && Number(targetMeta.maxBytes) > 0
        ? Math.min(defaultMaxBytes, Number(targetMeta.maxBytes))
        : defaultMaxBytes;

    let fd = null;
    let streamOwnsFd = false;
    const closeFdQuietly = () => {
      if (fd !== null && !streamOwnsFd) {
        const toClose = fd;
        fd = null;
        try { fs.closeSync(toClose); } catch {}
      }
    };

    try {
      const lst = fs.lstatSync(targetRealPath);
      if (lst.isSymbolicLink() || !lst.isFile()) return sendPlain(403, 'Invalid target');

      const isPathSafe = (p) =>
        p === targetRealPath &&
        !isUncOrDevicePath(p) &&
        !hasWindowsShortNameSegment(p) &&
        !hasRedlineSegment(p) &&
        (isBakedSceneVideo
          ? !isSystemOrBlockedSubpath(p, validateOpts) &&
            path.extname(p).toLowerCase() === '.mp4' &&
            Boolean(bakedRealRoot && isStrictlyWithinDir(p, bakedRealRoot)) &&
            !hasSymlinkInChain(p, bakedRealRoot)
          : !isSensitiveSystemOrCredentialPath(p, validateOpts) && (!expectedRootDir || isStrictlyWithinDir(p, expectedRootDir)));

      if (!isPathSafe(realpathNativeCleanSync(targetRealPath))) return sendPlain(403, 'Invalid target');
      fd = fs.openSync(targetRealPath, 'r');
      if (!isPathSafe(realpathNativeCleanSync(targetRealPath))) return sendPlain(403, 'Invalid target');

      const stat = fs.fstatSync(fd);
      if (!stat.isFile()) return sendPlain(403, 'Invalid target');
      if (lst.ino && stat.ino && (lst.ino !== stat.ino || lst.dev !== stat.dev)) return sendPlain(403, 'Invalid target');

      const fileSize = stat.size;
      if (fileSize <= 0) return sendPlain(404, 'Empty file');
      if (fileSize > maxBytes) return sendPlain(413, 'Payload Too Large');

      const cacheableThumb = targetMeta.enableEtagCache === true;
      const etag = cacheableThumb ? `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"` : '';
      if (cacheableThumb) {
        baseHeaders['Cache-Control'] = 'private, max-age=300';
        baseHeaders.ETag = etag;
        if (req.headers?.['if-none-match'] === etag) {
          res.writeHead(304, baseHeaders);
          res.end();
          return;
        }
      }

      const hdr = Buffer.alloc(64);
      const bytesRead = fs.readSync(fd, hdr, 0, hdr.length, 0);
      if (!verifyMediaMagicBytes(targetExt, hdr, bytesRead)) return sendPlain(403, 'Invalid media signature');

      let start = 0;
      let end = fileSize - 1;
      const rangeHeader = req.headers?.range;
      if (typeof rangeHeader === 'string' && rangeHeader.trim()) {
        const parsed = parseSingleByteRange(rangeHeader, fileSize);
        if (!parsed || parsed.invalid) {
          return sendPlain(416, 'Range Not Satisfiable', { 'Content-Range': `bytes */${fileSize}` });
        }
        start = parsed.start;
        end = parsed.end;
        res.writeHead(206, {
          ...baseHeaders,
          'Content-Type': targetMime,
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Content-Length': String(end - start + 1),
        });
      } else {
        res.writeHead(200, {
          ...baseHeaders,
          'Content-Type': targetMime,
          'Content-Length': String(fileSize),
        });
      }

      if (method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream('', { fd, autoClose: true, start, end });
      streamOwnsFd = true;
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500, { ...baseHeaders, 'Content-Type': 'text/plain; charset=utf-8' });
        res.end();
      });
      res.on('close', () => {
        try { stream.destroy(); } catch {}
      });
      stream.pipe(res);
    } catch (err) {
      if (!res.headersSent) {
        const statusCode = err && err.code === 'ENOENT' ? 404 : 403;
        res.writeHead(statusCode, { ...baseHeaders, 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end(err && err.code === 'ENOENT' ? 'Not Found' : 'Invalid target');
    } finally {
      closeFdQuietly();
    }
  }

  function streamVerifiedWebAsset(req, res, checked, itemRealDir, extraHeaders = {}) {
    const validateOpts = ctx.validateOpts || {};
    const method = String(req.method || 'GET').toUpperCase();
    const assetHeaders = {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Accept-Ranges': 'bytes',
      ...extraHeaders,
    };
    const sendPlain = (code, msg, extra = {}) => {
      res.writeHead(code, { ...assetHeaders, ...extra, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(msg);
    };

    const targetRealPath = checked.realPath;
    const targetExt = checked.ext;
    const targetMime = checked.mimeType;
    const maxBytes =
      Number.isFinite(Number(validateOpts.maxAssetBytes)) && Number(validateOpts.maxAssetBytes) > 0
        ? Number(validateOpts.maxAssetBytes)
        : MAX_WEB_ASSET_BYTES;

    let fd = null;
    let streamOwnsFd = false;
    const closeFdQuietly = () => {
      if (fd !== null && !streamOwnsFd) {
        const toClose = fd;
        fd = null;
        try { fs.closeSync(toClose); } catch {}
      }
    };

    try {
      const lst = fs.lstatSync(targetRealPath);
      if (lst.isSymbolicLink() || !lst.isFile()) return sendPlain(403, 'Invalid target');

      const isPathSafe = (p) =>
        p === targetRealPath &&
        !isUncOrDevicePath(p) &&
        !hasWindowsShortNameSegment(p) &&
        !hasRedlineSegment(p) &&
        !isSensitiveSystemOrCredentialPath(p, validateOpts) &&
        isStrictlyWithinDir(p, itemRealDir) &&
        !hasSymlinkInChain(p, itemRealDir) &&
        path.extname(p).toLowerCase() === targetExt;

      if (!isPathSafe(realpathNativeCleanSync(targetRealPath))) return sendPlain(403, 'Invalid target');
      fd = fs.openSync(targetRealPath, 'r');
      if (!isPathSafe(realpathNativeCleanSync(targetRealPath))) return sendPlain(403, 'Invalid target');

      const stat = fs.fstatSync(fd);
      if (!stat.isFile()) return sendPlain(403, 'Invalid target');
      if (lst.ino && stat.ino && (lst.ino !== stat.ino || lst.dev !== stat.dev)) return sendPlain(403, 'Invalid target');

      const fileSize = stat.size;
      if (fileSize > maxBytes) return sendPlain(413, 'Payload Too Large');
      if (fileSize === 0) {
        const rangeHeader0 = req.headers?.range;
        if (typeof rangeHeader0 === 'string' && rangeHeader0.trim()) {
          return sendPlain(416, 'Range Not Satisfiable', { 'Content-Range': 'bytes */0' });
        }
        res.writeHead(200, {
          ...assetHeaders,
          'Content-Type': targetMime,
          'Content-Length': '0',
        });
        res.end();
        return;
      }

      let start = 0;
      let end = fileSize - 1;
      const rangeHeader = req.headers?.range;
      if (typeof rangeHeader === 'string' && rangeHeader.trim()) {
        const parsed = parseSingleByteRange(rangeHeader, fileSize);
        if (!parsed || parsed.invalid) {
          return sendPlain(416, 'Range Not Satisfiable', { 'Content-Range': `bytes */${fileSize}` });
        }
        start = parsed.start;
        end = parsed.end;
        res.writeHead(206, {
          ...assetHeaders,
          'Content-Type': targetMime,
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Content-Length': String(end - start + 1),
        });
      } else {
        res.writeHead(200, {
          ...assetHeaders,
          'Content-Type': targetMime,
          'Content-Length': String(fileSize),
        });
      }

      if (method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream('', { fd, autoClose: true, start, end });
      streamOwnsFd = true;
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500, { ...assetHeaders, 'Content-Type': 'text/plain; charset=utf-8' });
        res.end();
      });
      res.on('close', () => {
        try { stream.destroy(); } catch {}
      });
      stream.pipe(res);
    } catch (err) {
      if (!res.headersSent) {
        const statusCode = err && err.code === 'ENOENT' ? 404 : 403;
        res.writeHead(statusCode, { ...assetHeaders, 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end(err && err.code === 'ENOENT' ? 'Not Found' : 'Invalid target');
    } finally {
      closeFdQuietly();
    }
  }

  function handleHttpRequest(req, res) {
    const method = String(req.method || '').toUpperCase();
    const baseHeaders = {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Accept-Ranges': 'bytes',
    };
    const deny = (code, msg, extra) => {
      res.writeHead(code, { ...baseHeaders, ...(extra || {}), 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(msg);
    };

    const rawHost = typeof req.headers?.host === 'string' ? req.headers.host.trim().toLowerCase() : '';
    const expectedHost = serverPort > 0 ? `127.0.0.1:${serverPort}` : '';
    if (!rawHost || !expectedHost || rawHost !== expectedHost) return deny(403, 'Forbidden host');

    if (method !== 'GET' && method !== 'HEAD') return deny(405, 'Method Not Allowed', { Allow: 'GET, HEAD' });

    const rawUrl = String(req.url || '');
    if (rawUrl.includes('#') || rawUrl.includes('..') || rawUrl.includes('\\')) return deny(404, 'Not Found');

    const reqOrigin = typeof req.headers?.origin === 'string' ? req.headers.origin.trim() : '';
    const fetchSite = typeof req.headers?.['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'].trim().toLowerCase() : '';

    const webRouteMatch = /^\/wallpaper\/([a-f0-9]{1,128})\/(\d{1,12})\/web\/([^/?#]+)\/([^?#]*)(?:\?[^#]*)?$/.exec(rawUrl);
    if (webRouteMatch) {
      if (reqOrigin && reqOrigin !== 'null' && !ALLOWED_ORIGIN_RE.test(reqOrigin)) {
        return deny(403, 'Forbidden origin');
      }
      if (fetchSite && fetchSite !== 'none' && fetchSite !== 'same-origin' && fetchSite !== 'same-site' && fetchSite !== 'cross-site') {
        return deny(403, 'Forbidden fetch site');
      }

      const [, reqToken, reqRev, reqWorkshopId, rawRelTail] = webRouteMatch;
      if (!token || !timingSafeStrEqual(reqToken, token) || reqRev !== String(rev)) return deny(403, 'Forbidden');
      if (!WORKSHOP_ID_RE.test(reqWorkshopId)) return deny(403, 'Forbidden');

      const baseMeta = ctx.getActiveMedia();
      if (
        !ctx.isConfigEnabled() ||
        !activeFile ||
        !baseMeta ||
        baseMeta.mediaType !== 'web' ||
        String(baseMeta.workshopId || '') !== reqWorkshopId ||
        !baseMeta.itemRealDir
      ) {
        return deny(404, 'No active web wallpaper');
      }

      if (!rawRelTail) return deny(404, 'Not Found');
      const rawSegs = rawRelTail.split('/');
      const decodedSegs = [];
      for (const seg of rawSegs) {
        if (!seg) continue;
        let dec;
        try {
          dec = decodeURIComponent(seg);
        } catch {
          return deny(400, 'Malformed path encoding');
        }
        if (dec === '.') continue;
        if (!dec || dec === '..' || CONTROL_CHAR_RE.test(dec) || dec.includes('/') || dec.includes('\\')) {
          return deny(403, 'Invalid web asset path');
        }
        decodedSegs.push(dec);
      }
      if (decodedSegs.length === 0) return deny(403, 'Invalid web asset path');

      const decodedRelPath = decodedSegs.join('/');
      const checked = validateWebWallpaperAssetPath(baseMeta.itemRealDir, decodedRelPath, ctx.validateOpts);
      if (!checked.ok) {
        return deny(checked.code === 'file-not-found' ? 404 : 403, checked.error || 'Forbidden');
      }

      const webHeaders = {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      };

      const isEntryHtml =
        checked.relPath === baseMeta.relPath &&
        (checked.ext === '.html' || checked.ext === '.htm');

      if (isEntryHtml) {
        let verifiedEntryPath = '';
        try {
          verifiedEntryPath = realpathNativeCleanSync(checked.realPath);
        } catch {
          return deny(403, 'Invalid web entry target');
        }
        if (
          verifiedEntryPath !== checked.realPath ||
          !isStrictlyWithinDir(verifiedEntryPath, baseMeta.itemRealDir) ||
          hasSymlinkInChain(verifiedEntryPath, baseMeta.itemRealDir)
        ) {
          return deny(403, 'Invalid web entry target');
        }
        const rawHtml = readSmallTextFileSingleFdSync(checked.realPath, MAX_WEB_ENTRY_BYTES);
        if (rawHtml === null) return deny(403, 'Failed to read web entry HTML');
        const finalHtml = buildWebEntryShimHtml(rawHtml, baseMeta.defaultProperties);
        const bodyBuf = Buffer.from(finalHtml, 'utf8');
        res.writeHead(200, {
          ...webHeaders,
          'Content-Security-Policy': buildWebSandboxCsp(serverPort),
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': String(bodyBuf.length),
        });
        if (method === 'HEAD') {
          res.end();
          return;
        }
        res.end(bodyBuf);
        return;
      }

      streamVerifiedWebAsset(req, res, checked, baseMeta.itemRealDir, {
        ...webHeaders,
        'Content-Security-Policy':
          checked.ext === '.html' || checked.ext === '.htm'
            ? buildWebSandboxCsp(serverPort)
            : "default-src 'none'; sandbox",
        'Accept-Ranges': 'bytes',
      });
      return;
    }

    if (reqOrigin) {
      if (!ALLOWED_ORIGIN_RE.test(reqOrigin)) return deny(403, 'Forbidden origin');
      baseHeaders['Access-Control-Allow-Origin'] = reqOrigin;
      baseHeaders.Vary = 'Origin';
    }

    if (fetchSite) {
      const fetchDest = typeof req.headers?.['sec-fetch-dest'] === 'string' ? req.headers['sec-fetch-dest'].trim().toLowerCase() : '';
      const allowedSite =
        fetchSite === 'none' ||
        fetchSite === 'same-origin' ||
        fetchSite === 'same-site' ||
        (fetchSite === 'cross-site' &&
          (Boolean(reqOrigin && (ALLOWED_EXT_ORIGIN_RE.test(reqOrigin) || ALLOWED_ORIGIN_RE.test(reqOrigin))) ||
            fetchDest === 'video' ||
            fetchDest === 'image'));
      if (!allowedSite) return deny(403, 'Forbidden fetch site');
    }

    const webPreviewMatch = /^\/wallpaper\/([a-f0-9]{1,128})\/(\d{1,12})\/web-preview(?:\?slot=(dark|light))?$/.exec(rawUrl);
    if (webPreviewMatch) {
      const [, reqToken, reqRev, reqSlot] = webPreviewMatch;
      if (!token || !timingSafeStrEqual(reqToken, token) || reqRev !== String(rev)) return deny(403, 'Forbidden');
      const baseMeta = reqSlot ? ctx.getEffectiveSlotMedia(reqSlot) : ctx.getActiveMedia();
      if (!ctx.isConfigEnabled() || !activeFile || !baseMeta || baseMeta.mediaType !== 'web' || !baseMeta.preview?.realPath) {
        return deny(404, 'No web preview');
      }
      streamVerifiedMedia(req, res, { ...baseMeta.preview, expectedRootDir: baseMeta.itemRealDir }, baseHeaders);
      return;
    }

    const routeMatch = /^\/wallpaper\/([a-f0-9]{1,128})\/(\d{1,12})(?:\/(fg|depth))?(?:\?slot=(dark|light))?$/.exec(rawUrl);
    if (!routeMatch) return deny(404, 'Not Found');

    const [, reqToken, reqRev, reqCompanion, reqSlot] = routeMatch;
    if (!token || !timingSafeStrEqual(reqToken, token) || reqRev !== String(rev)) return deny(403, 'Forbidden');

    const baseMeta = reqSlot ? ctx.getEffectiveSlotMedia(reqSlot) : ctx.getActiveMedia();
    if (!ctx.isConfigEnabled() || !activeFile || !baseMeta || !baseMeta.realPath) return deny(404, 'No active wallpaper');

    let targetMeta = baseMeta;
    if (reqCompanion) {
      const compMeta = reqCompanion === 'fg' ? baseMeta.companionFg : baseMeta.companionDepth;
      if (!compMeta || !compMeta.realPath) return deny(404, 'No companion asset');
      targetMeta = compMeta;
    }

    streamVerifiedMedia(req, res, targetMeta, baseHeaders);
  }

  async function ensureMediaServer(rotateToken = false) {
    if (ctx.isDisposed() || !ctx.isConfigEnabled()) {
      await stopServerSync();
      return false;
    }
    if (!ctx.hasAnyExternalActiveMedia()) {
      deactivateMedia();
      return false;
    }
    const curMedia = ctx.getActiveMedia();
    activeFile = (curMedia && curMedia.realPath) || 'active';
    if (rotateToken || !token) {
      token = crypto.randomBytes(32).toString('hex');
      rev += 1;
    }
    if (server && serverPort > 0) return true;
    if (serverStartingPromise) return serverStartingPromise;

    serverStartingPromise = new Promise((resolve, reject) => {
      const srv = http.createServer(handleHttpRequest);
      srv.on('connection', (sock) => {
        activeSockets.add(sock);
        sock.on('close', () => activeSockets.delete(sock));
      });
      srv.once('error', (err) => {
        serverStartingPromise = null;
        try { srv.close(); } catch {}
        reject(err);
      });
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address();
        if (ctx.isDisposed() || !ctx.isConfigEnabled()) {
          serverStartingPromise = null;
          try { srv.close(); } catch {}
          resolve(false);
          return;
        }
        server = srv;
        serverPort = addr && typeof addr === 'object' ? addr.port : 0;
        srv.unref?.();
        serverStartingPromise = null;
        if (!ctx.hasAnyExternalActiveMedia()) {
          deactivateMedia();
          resolve(false);
          return;
        }
        const latest = ctx.getActiveMedia();
        activeFile = (latest && latest.realPath) || 'active';
        resolve(serverPort > 0);
      });
    });

    try {
      return await serverStartingPromise;
    } catch {
      ctx.setMediaError('server-start-failed');
      return false;
    }
  }

  function sendRouteError(res, status, msg, extraHeaders = {}) {
    res.writeHead(status, {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': 'text/plain; charset=utf-8',
      ...extraHeaders,
    });
    res.end(msg);
  }

  function serveSteamThumb(req, res, workshopId, extraHeaders = {}) {
    const resolved = resolveAuthorizedSteamItem(ctx.getSteamCache(), ctx.getSteamAuthorizedRoot(), workshopId, ctx.validateOpts);
    if (!resolved.ok) return sendRouteError(res, resolved.status || 404, resolved.error || 'Not Found', extraHeaders);
    const preview = resolved.internal.preview;
    if (!preview || !preview.realPath) return sendRouteError(res, 404, 'Preview not found', extraHeaders);
    streamVerifiedMedia(req, res, { ...preview, expectedRootDir: resolved.itemRealDir, enableEtagCache: true }, extraHeaders);
  }

  function serveSteamVideo(req, res, workshopId, extraHeaders = {}) {
    const resolved = resolveAuthorizedSteamItem(ctx.getSteamCache(), ctx.getSteamAuthorizedRoot(), workshopId, ctx.validateOpts);
    if (!resolved.ok) return sendRouteError(res, resolved.status || 404, resolved.error || 'Not Found', extraHeaders);
    const video = resolved.internal.video;
    if (resolved.internal.type !== 'video' || !video || !video.realPath) {
      return sendRouteError(res, 404, 'Video not found', extraHeaders);
    }
    streamVerifiedMedia(req, res, { ...video, expectedRootDir: resolved.itemRealDir }, extraHeaders);
  }

  function serveRecentMedia(req, res, assetId, extraHeaders = {}) {
    const idStr = String(assetId || '').trim();
    if (!RECENT_ID_RE.test(idStr)) return sendRouteError(res, 400, 'Invalid asset ID', extraHeaders);
    const item = (ctx.getRecentList() || []).find((r) => r.id === idStr);
    if (!item || !item.path) return sendRouteError(res, 404, 'Recent media not found', extraHeaders);
    const checked = validateWallpaperMediaPath(item.path, ctx.validateOpts);
    if (!checked.ok) {
      return sendRouteError(res, checked.code === 'file-not-found' ? 404 : 403, checked.error || 'Invalid media', extraHeaders);
    }
    streamVerifiedMedia(req, res, checked, extraHeaders);
  }

  function serveSlotPreview(req, res, slotName, extraHeaders = {}) {
    const raw = String(slotName || '').trim().toLowerCase();
    if (raw !== 'dark' && raw !== 'light') return sendRouteError(res, 400, 'Invalid slot name', extraHeaders);
    const src = typeof ctx.getSlotSource === 'function' ? ctx.getSlotSource(raw) : null;
    if (!src || typeof src !== 'object') return sendRouteError(res, 404, 'Slot preview not found', extraHeaders);
    if (src.kind === 'steam' && src.steamId) return serveSteamThumb(req, res, String(src.steamId), extraHeaders);
    if (src.kind === 'local' && src.path) {
      const checked = validateWallpaperMediaPath(src.path, ctx.validateOpts);
      if (!checked.ok) {
        return sendRouteError(res, checked.code === 'file-not-found' ? 404 : 403, checked.error || 'Invalid media', extraHeaders);
      }
      return streamVerifiedMedia(req, res, checked, extraHeaders);
    }
    return sendRouteError(res, 404, 'Slot preview not available', extraHeaders);
  }

  function buildWebEntryUrlForMedia(m) {
    if (!m || m.mediaType !== 'web' || !m.workshopId || !m.relPath) return '';
    const encodedRelPath = String(m.relPath)
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `http://127.0.0.1:${serverPort}/wallpaper/${token}/${rev}/web/${encodeURIComponent(String(m.workshopId))}/${encodedRelPath}`;
  }

  function buildMediaUrl() {
    const active = ctx.getActiveMedia();
    if (!ctx.isConfigEnabled() || !activeFile || !active || !server || !serverPort || !token || rev <= 0) return '';
    if (active.mediaType === 'web' && active.workshopId && active.relPath) {
      return buildWebEntryUrlForMedia(active);
    }
    return `http://127.0.0.1:${serverPort}/wallpaper/${token}/${rev}`;
  }

  function getSlotMediaUrl(slotName) {
    const norm = String(slotName || '').trim().toLowerCase() === 'light' ? 'light' : 'dark';
    const m = ctx.getEffectiveSlotMedia(norm);
    if (!ctx.isConfigEnabled() || !activeFile || !m || !server || !serverPort || !token || rev <= 0) return '';
    if (m.mediaType === 'web' && m.workshopId && m.relPath) {
      return buildWebEntryUrlForMedia(m);
    }
    return `http://127.0.0.1:${serverPort}/wallpaper/${token}/${rev}?slot=${norm}`;
  }

  function getSlotWebPreviewUrl(slotName) {
    const norm = String(slotName || '').trim().toLowerCase() === 'light' ? 'light' : 'dark';
    const m = ctx.getEffectiveSlotMedia(norm);
    if (!ctx.isConfigEnabled() || !activeFile || !m || !server || !serverPort || !token || rev <= 0) return '';
    if (m.mediaType === 'web' && m.preview?.realPath) {
      return `http://127.0.0.1:${serverPort}/wallpaper/${token}/${rev}/web-preview?slot=${norm}`;
    }
    return '';
  }

  function getCompanionUrlsForMedia(media, slotQuery = '') {
    if (!ctx.isConfigEnabled() || !activeFile || !media || !server || !serverPort || !token || rev <= 0) {
      return { companionFgUrl: null, companionDepthUrl: null };
    }
    const q = slotQuery ? `?slot=${slotQuery}` : '';
    return {
      companionFgUrl: media.companionFg?.realPath
        ? `http://127.0.0.1:${serverPort}/wallpaper/${token}/${rev}/fg${q}`
        : null,
      companionDepthUrl: media.companionDepth?.realPath
        ? `http://127.0.0.1:${serverPort}/wallpaper/${token}/${rev}/depth${q}`
        : null,
    };
  }

  function getActiveCompanionUrls() {
    return getCompanionUrlsForMedia(ctx.getActiveMedia(), '');
  }

  function getSlotCompanionUrls(slotName) {
    const norm = String(slotName || '').trim().toLowerCase() === 'light' ? 'light' : 'dark';
    return getCompanionUrlsForMedia(ctx.getEffectiveSlotMedia(norm), norm);
  }

  return {
    getPort: () => (server && serverPort > 0 ? serverPort : 0),
    isRunning: () => Boolean(server && serverPort > 0),
    hasActiveFile: () => Boolean(activeFile),
    getRev: () => rev,
    buildMediaUrl,
    getSlotMediaUrl,
    getSlotWebPreviewUrl,
    getActiveCompanionUrls,
    getSlotCompanionUrls,
    ensureMediaServer,
    deactivateMedia,
    stop: stopServerSync,
    stopServerSync,
    serveSteamThumb,
    serveSteamVideo,
    serveRecentMedia,
    serveSlotPreview,
  };
}
