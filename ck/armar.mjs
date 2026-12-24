// Índice de links de Card Kingdom: dirección de la carta → id de Scryfall, nombre, expansión, foil y precio.
// Uso: node ck/armar.mjs <carpeta de salida> [pricelist.json]. Lo corre la tarea "Links de Card Kingdom" y lo
// publica en la rama datos-ck (una sola versión, sin historia). Lo lee el Worker: mercado-mtg-cf/src/ordenes/ck.js.
import fs from 'node:fs';
const PARTES = 512;
// misma cuenta que parteDeLink en ck.js: la versión normal y la foil caen en la misma parte
const parte = r => { let h = 0; const s = r.replace(/(-foil)+$/, ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h % PARTES; };
const [, , salida, archivo] = process.argv;
if (!salida) throw new Error('Falta la carpeta de salida');
let j;
if (archivo) j = JSON.parse(fs.readFileSync(archivo, 'utf8'));
else {
  const r = await fetch('https://api.cardkingdom.com/api/pricelist', { headers: { 'User-Agent': 'MercadoMTG/1.0', Accept: 'application/json' } });
  if (!r.ok) throw new Error('Card Kingdom respondió ' + r.status);
  j = await r.json();
}
if (!j.data || j.data.length < 10000) throw new Error('La lista de Card Kingdom cambió de formato');
const p = Array.from({ length: PARTES }, () => ({}));
// precios por id de Scryfall, en 16 archivos por la primera letra del id: { id: [normal, foil] } en centavos de dólar.
// Los lee la app al subir una colección completa.
const ids = Array.from({ length: 16 }, () => ({}));
let n = 0;
for (const x of j.data) {
  if (!x.url || !x.scryfall_id) continue;
  x.scryfall_id = x.scryfall_id.toLowerCase().replace(/[^0-9a-f-]/g, ''); // algunas filas traen comillas
  if (x.scryfall_id.length !== 36) continue;
  const ruta = x.url.replace(/^\/?mtg\//, '').toLowerCase();
  p[parte(ruta)][ruta] = [x.scryfall_id, x.name, x.variation || '', x.edition, x.is_foil === 'true' ? 1 : 0, Math.round(parseFloat(x.price_retail) * 100) || 0];
  const o = ids[parseInt(x.scryfall_id[0], 16)], c = Math.round(parseFloat(x.price_retail) * 100), k = x.is_foil === 'true' ? 1 : 0;
  if (c > 0) { const v = o[x.scryfall_id] || (o[x.scryfall_id] = [0, 0]); v[k] = v[k] ? Math.min(v[k], c) : c; }
  n++;
}
fs.mkdirSync(salida, { recursive: true });
p.forEach((o, i) => fs.writeFileSync(salida + '/' + i + '.json', JSON.stringify(o)));
ids.forEach((o, i) => fs.writeFileSync(salida + '/id-' + i.toString(16) + '.json', JSON.stringify(o)));
fs.writeFileSync(salida + '/info.json', JSON.stringify({ fecha: j.meta && j.meta.created_at, cartas: n }));
console.log('links', n, 'partes', PARTES, 'mayor KB', Math.round(Math.max(...p.map(o => JSON.stringify(o).length)) / 1024));
