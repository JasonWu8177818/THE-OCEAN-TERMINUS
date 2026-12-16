import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function buildSingleOfflineHTML() {
  const startTime = performance.now();
  console.log('[Build] Bundling Three.js + THE OCEAN TERMINUS modules...');

  const result = await esbuild.build({
    entryPoints: [path.join(__dirname, 'src', 'main.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2022'],
    write: false,
    legalComments: 'none',
  });

  const jsCode = result.outputFiles[0].text;
  // Prevent accidental closing </script> inside string literals from breaking HTML parser
  const safeJsCode = jsCode.replace(/<\/script/gi, '<\\/script');

  const cssCode = fs.readFileSync(path.join(__dirname, 'src', 'styles.css'), 'utf8');
  const htmlTemplate = fs.readFileSync(path.join(__dirname, 'src', 'index.html'), 'utf8');

  const encodeVrmGzipB64 = (relPath) => {
    const fullPath = path.join(__dirname, relPath);
    if (!fs.existsSync(fullPath)) return '';
    const raw = fs.readFileSync(fullPath);
    const gz = zlib.gzipSync(raw, { level: 9 });
    return gz.toString('base64');
  };

  const jasonB64 = encodeVrmGzipB64('3D_Models/JASON.vrm');
  const ritaB64 = encodeVrmGzipB64('3D_Models/rita.vrm');

  const finalHtml = htmlTemplate
    .replace('/* __INLINE_CSS__ */', () => cssCode)
    .replace('__VRM_JASON_GZ_B64__', () => jasonB64)
    .replace('__VRM_RITA_GZ_B64__', () => ritaB64)
    .replace('// __INLINE_JS__', () => safeJsCode);

  const outPath = path.join(__dirname, 'THE_OCEAN_TERMINUS.html');
  fs.writeFileSync(outPath, finalHtml, 'utf8');

  // Audit: verify zero external network dependencies (ignoring XML/SVG namespaces if any)
  const strippedForAudit = finalHtml
    .replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')
    .replace(/http:\/\/www\.w3\.org\/1999\/xlink/g, '')
    .replace(/http:\/\/www\.w3\.org\/1999\/xhtml/g, '');

  const externalMatches = strippedForAudit.match(/https?:\/\/[^\s"'`<>]+/gi) || [];
  const nonCommentMatches = externalMatches.filter(
    (url) => !url.includes('threejs.org') && !url.includes('opensource.org')
  );

  const sizeKB = (Buffer.byteLength(finalHtml, 'utf8') / 1024).toFixed(1);
  const elapsed = (performance.now() - startTime).toFixed(0);
  console.log(`[Build] Wrote ${outPath} (${sizeKB} KB) in ${elapsed} ms.`);

  if (nonCommentMatches.length > 0) {
    console.warn('[Audit] Found URL strings in bundle (inspecting):', nonCommentMatches);
  } else {
    console.log('[Audit] Zero external network URLs detected. 100% offline self-contained!');
  }
}

buildSingleOfflineHTML().catch((err) => {
  console.error('[Build Failed]', err);
  process.exit(1);
});
