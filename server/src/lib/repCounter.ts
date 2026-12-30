import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import express, { Router } from 'express';
import helmet from 'helmet';

// The camera screen of the app, which counts push-ups and pull-ups. It is a
// page, so it works in Expo Go and can be improved without a new app version.
const PAGE = path.join(__dirname, '../../public/rep-counter');

// The body tracking: Google's MediaPipe. The version is in the address, so
// phones can keep the files for good. Change it here and in page.mjs together
// with the version in package.json.
const TRACKING_VERSION = '1.5.0';
const LIBRARY = path.dirname(require.resolve('@mediapipe/tasks-vision'));
const TRACKING = new Map(Object.entries({
  'vision_bundle.mjs': {
    file: path.join(LIBRARY, 'vision_bundle.mjs'),
    type: 'text/javascript',
    packed: true,
  },
  'vision_wasm_internal.js': {
    file: path.join(LIBRARY, 'wasm/vision_wasm_internal.js'),
    type: 'text/javascript',
    packed: true,
  },
  'vision_wasm_internal.wasm': {
    file: path.join(LIBRARY, 'wasm/vision_wasm_internal.wasm'),
    type: 'application/wasm',
    packed: true,
  },
  // Hardly gets smaller.
  'pose_landmarker_lite.task': {
    file: path.join(PAGE, 'pose_landmarker_lite.task'),
    type: 'application/octet-stream',
    packed: false,
  },
}));

const packed = new Map<string, Promise<Buffer>>();

/** The file, compressed once and then kept: 14 MB become 4 MB. */
const pack = (file: string) => {
  let result = packed.get(file);

  if (!result) {
    result = readFile(file).then((content) => promisify(gzip)(content));
    result.catch(() => packed.delete(file));
    packed.set(file, result);
  }

  return result;
};

export const repCounter = Router();

repCounter.use(
  // The page may only talk to this server. Without this, MediaPipe reports how
  // it is used to Google. It also makes sure that no video can leave the phone.
  helmet.contentSecurityPolicy({
    useDefaults: false,
    directives: {
      'default-src': ["'none'"],
      'script-src': ["'self'", "'wasm-unsafe-eval'"],
      'style-src': ["'self'"],
      'connect-src': ["'self'"],
      'base-uri': ["'none'"],
      'form-action': ["'none'"],
      'frame-ancestors': ["'none'"],
    },
  }),
  (_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=()');
    next();
  }
);

repCounter.get(
  `/tracking/${TRACKING_VERSION}/:name`,
  async (req, res, next) => {
    const entry = TRACKING.get(req.params.name);

    if (!entry) return next();

    try {
      const content =
        entry.packed && req.acceptsEncodings('gzip')
          ? await pack(entry.file)
          : null;

      res.setHeader('Content-Type', entry.type);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.vary('Accept-Encoding');

      if (!content) {
        return res.sendFile(entry.file, { cacheControl: false }, (error) => {
          if (error) next(error);
        });
      }

      res.setHeader('Content-Encoding', 'gzip');
      res.end(content);
    } catch (error) {
      next(error);
    }
  }
);

repCounter.use(express.static(PAGE));
