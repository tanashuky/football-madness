// App Store Connect'ten son paketlerin (TestFlight) islenme durumunu okur.
// Yalniz surum, paket numarasi, durum ve yukleme zamani yazilir; kisi bilgisi istenmez ve yazilmaz.
// Kullanim: node ascbuilds.mjs <AuthKey.p8 yolu>   (ASC_KEY_ID ve ASC_ISSUER_ID ortam degiskenlerinden)
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
const b64 = (x) => Buffer.from(x).toString('base64url');
const key = readFileSync(process.argv[2], 'utf8');
const now = Math.floor(Date.now() / 1000);
const head = b64(JSON.stringify({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' }));
const body = b64(JSON.stringify({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' }));
const s = createSign('SHA256'); s.update(`${head}.${body}`);
const jwt = `${head}.${body}.${s.sign({ key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
const get = async (path) => {
  const r = await fetch('https://api.appstoreconnect.apple.com' + path, { headers: { Authorization: 'Bearer ' + jwt } });
  if (!r.ok) { console.error(`App Store Connect: HTTP ${r.status} (${path.split('?')[0]})`); process.exit(1); }
  return r.json();
};
const apps = (await get('/v1/apps?limit=200&fields[apps]=name,bundleId')).data;
const app = apps.find((a) => /football madness/i.test(a.attributes.name)) || apps[0];
if (!app) { console.error('App Store Connect: uygulama kaydi bulunamadi'); process.exit(1); }
const q = `/v1/builds?filter[app]=${app.id}&sort=-uploadedDate&limit=6`
  + '&fields[builds]=version,processingState,uploadedDate,expired,minOsVersion,preReleaseVersion,buildBetaDetail'
  + '&include=preReleaseVersion,buildBetaDetail&fields[preReleaseVersions]=version&fields[buildBetaDetails]=internalBuildState,externalBuildState';
const res = await get(q);
const inc = new Map((res.included || []).map((x) => [x.type + ':' + x.id, x.attributes]));
console.log('surum (paket) | islenme | ic test durumu | yukleme (UTC) | en dusuk iOS');
for (const b of res.data) {
  const a = b.attributes; const rel = b.relationships || {};
  const pre = rel.preReleaseVersion && rel.preReleaseVersion.data ? inc.get('preReleaseVersions:' + rel.preReleaseVersion.data.id) : null;
  const beta = rel.buildBetaDetail && rel.buildBetaDetail.data ? inc.get('buildBetaDetails:' + rel.buildBetaDetail.data.id) : null;
  console.log(`${pre ? pre.version : '?'} (${a.version}) | ${a.processingState} | ${beta ? beta.internalBuildState : '?'} | ${a.uploadedDate ? new Date(a.uploadedDate).toISOString().slice(0, 16) : '?'} | ${a.minOsVersion || '?'}${a.expired ? ' | suresi doldu' : ''}`);
}
