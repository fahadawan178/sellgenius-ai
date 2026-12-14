// Generates demo SVG assets in public/demo/ + public/favicon.svg
// Attractive gradients + simple product-ish shapes. Run: node scripts/generate-demo.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const demoDir = join(root, 'public', 'demo');
mkdirSync(demoDir, { recursive: true });

const esc = (s) => s.replace(/&/g, '&amp;');

function productSvg({ label, sub, c1, c2, accent, shape }) {
  const shapes = {
    shirt: `<path d="M300 150 L210 200 L250 280 L285 260 L285 470 L515 470 L515 260 L550 280 L590 200 L500 150 C470 195 330 195 300 150Z" fill="${accent}" opacity="0.92"/><path d="M300 150 C330 195 470 195 500 150 C470 215 330 215 300 150Z" fill="#ffffff" opacity="0.35"/>`,
    dress: `<path d="M350 140 L450 140 L430 260 L520 480 L280 480 L370 260Z" fill="${accent}" opacity="0.92"/><rect x="345" y="250" width="110" height="16" rx="8" fill="#ffffff" opacity="0.5"/>`,
    shoe: `<path d="M150 420 C240 420 300 380 360 320 L430 250 C470 300 560 330 640 350 L650 420Z" fill="${accent}" opacity="0.92"/><rect x="140" y="420" width="520" height="34" rx="16" fill="#ffffff" opacity="0.85"/><path d="M380 310 L430 350 M420 280 L470 320" stroke="#ffffff" stroke-width="12" stroke-linecap="round" opacity="0.7"/>`,
    bag: `<rect x="250" y="230" width="300" height="250" rx="28" fill="${accent}" opacity="0.92"/><path d="M330 230 C330 140 470 140 470 230" fill="none" stroke="${accent}" stroke-width="26"/><circle cx="400" cy="350" r="34" fill="#ffffff" opacity="0.85"/>`,
    watch: `<rect x="365" y="90" width="70" height="420" rx="30" fill="${accent}" opacity="0.55"/><circle cx="400" cy="300" r="120" fill="#111827"/><circle cx="400" cy="300" r="98" fill="#ffffff"/><path d="M400 300 L400 235 M400 300 L455 330" stroke="${accent}" stroke-width="12" stroke-linecap="round"/><circle cx="400" cy="300" r="12" fill="${accent}"/>`,
    glasses: `<circle cx="300" cy="300" r="85" fill="none" stroke="${accent}" stroke-width="20"/><circle cx="500" cy="300" r="85" fill="none" stroke="${accent}" stroke-width="20"/><path d="M385 285 C400 265 400 265 415 285 M215 280 L140 240 M585 280 L660 240" stroke="${accent}" stroke-width="18" fill="none" stroke-linecap="round"/><circle cx="300" cy="300" r="70" fill="#ffffff" opacity="0.25"/><circle cx="500" cy="300" r="70" fill="#ffffff" opacity="0.25"/>`,
    headphones: `<path d="M230 420 L230 330 C230 190 570 190 570 330 L570 420" fill="none" stroke="${accent}" stroke-width="34" stroke-linecap="round"/><rect x="185" y="380" width="95" height="150" rx="42" fill="${accent}"/><rect x="520" y="380" width="95" height="150" rx="42" fill="${accent}"/><rect x="210" y="415" width="45" height="80" rx="22" fill="#ffffff" opacity="0.45"/><rect x="545" y="415" width="45" height="80" rx="22" fill="#ffffff" opacity="0.45"/>`,
    phone: `<rect x="310" y="90" width="180" height="400" rx="34" fill="#111827"/><rect x="328" y="122" width="144" height="320" rx="18" fill="${accent}"/><circle cx="400" cy="462" r="11" fill="#ffffff" opacity="0.8"/><circle cx="400" cy="200" r="34" fill="#ffffff" opacity="0.35"/><rect x="352" y="270" width="96" height="14" rx="7" fill="#ffffff" opacity="0.7"/><rect x="368" y="300" width="64" height="14" rx="7" fill="#ffffff" opacity="0.5"/>`,
    laptop: `<rect x="210" y="160" width="380" height="250" rx="18" fill="#111827"/><rect x="230" y="180" width="340" height="210" rx="10" fill="${accent}"/><path d="M170 440 L630 440 L600 480 L200 480Z" fill="#374151"/><circle cx="400" cy="265" r="42" fill="#ffffff" opacity="0.35"/><rect x="320" y="330" width="160" height="14" rx="7" fill="#ffffff" opacity="0.7"/>`,
    speaker: `<rect x="300" y="130" width="200" height="360" rx="90" fill="${accent}"/><circle cx="400" cy="380" r="58" fill="#111827" opacity="0.75"/><circle cx="400" cy="380" r="30" fill="#ffffff" opacity="0.5"/><circle cx="400" cy="230" r="34" fill="#111827" opacity="0.6"/><circle cx="400" cy="230" r="16" fill="#ffffff" opacity="0.5"/>`,
    keyboard: `<rect x="150" y="220" width="500" height="180" rx="24" fill="#111827"/>${[0,1,2].map(r=>[0,1,2,3,4,5,6,7].map(c=>`<rect x="${180+c*56}" y="${248+r*48}" width="44" height="34" rx="8" fill="${(r+c)%3===0?accent:'#ffffff'}" opacity="${(r+c)%3===0?1:0.75}"/>`).join('')).join('')}`,
    mouse: `<rect x="320" y="140" width="160" height="320" rx="80" fill="${accent}"/><path d="M400 140 L400 280" stroke="#ffffff" stroke-width="8" opacity="0.6"/><rect x="388" y="185" width="24" height="52" rx="12" fill="#111827" opacity="0.7"/>`,
    camera: `<rect x="190" y="210" width="420" height="250" rx="30" fill="#111827"/><rect x="330" y="165" width="140" height="55" rx="16" fill="#111827"/><circle cx="400" cy="335" r="88" fill="${accent}"/><circle cx="400" cy="335" r="56" fill="#111827"/><circle cx="378" cy="312" r="18" fill="#ffffff" opacity="0.7"/><circle cx="545" cy="255" r="13" fill="#fbbf24"/>`,
    drone: `<circle cx="210" cy="200" r="70" fill="none" stroke="${accent}" stroke-width="14"/><circle cx="590" cy="200" r="70" fill="none" stroke="${accent}" stroke-width="14"/><circle cx="210" cy="420" r="70" fill="none" stroke="${accent}" stroke-width="14"/><circle cx="590" cy="420" r="70" fill="none" stroke="${accent}" stroke-width="14"/><path d="M250 240 L340 290 M550 240 L460 290 M250 380 L340 340 M550 380 L460 340" stroke="#374151" stroke-width="20" stroke-linecap="round"/><rect x="320" y="265" width="160" height="95" rx="42" fill="${accent}"/><circle cx="400" cy="312" r="26" fill="#111827"/><circle cx="400" cy="312" r="11" fill="#ffffff" opacity="0.8"/>`,
    bottle: `<path d="M365 120 L435 120 L435 190 C480 230 490 270 490 330 L490 460 C490 490 310 490 310 460 L310 330 C310 270 320 230 365 190Z" fill="${accent}" opacity="0.92"/><rect x="355" y="88" width="90" height="40" rx="12" fill="#111827"/><rect x="345" y="300" width="110" height="80" rx="14" fill="#ffffff" opacity="0.85"/>`,
    cap: `<path d="M220 360 C220 230 580 230 580 360Z" fill="${accent}"/><path d="M180 360 L680 360 C700 360 700 405 660 410 L200 410 C160 405 150 360 180 360Z" fill="#111827" opacity="0.85"/><circle cx="400" cy="248" r="18" fill="#ffffff" opacity="0.8"/>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#g)"/>
<circle cx="680" cy="80" r="170" fill="#ffffff" opacity="0.14"/><circle cx="90" cy="530" r="140" fill="#ffffff" opacity="0.12"/>
<circle cx="400" cy="305" r="215" fill="#ffffff" opacity="0.16"/>
${shapes[shape] || shapes.shirt}
<text x="400" y="548" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="700" fill="#ffffff">${esc(label)}</text>
<text x="400" y="578" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="17" fill="#ffffff" opacity="0.85">${esc(sub)}</text>
</svg>`;
}

const fashion = [
  ['Classic Cotton Tee', 'UrbanKart Fashion', '#7c3aed', '#db2777', '#ffffff', 'shirt'],
  ['Summer Floral Dress', 'UrbanKart Fashion', '#f59e0b', '#ef4444', '#ffffff', 'dress'],
  ['Street Runner Shoes', 'UrbanKart Fashion', '#0ea5e9', '#2563eb', '#f97316', 'shoe'],
  ['Leather Tote Bag', 'UrbanKart Fashion', '#92400e', '#b45309', '#fde68a', 'bag'],
  ['Minimalist Watch', 'UrbanKart Fashion', '#111827', '#4b5563', '#f59e0b', 'watch'],
  ['Aviator Sunglasses', 'UrbanKart Fashion', '#06b6d4', '#0891b2', '#111827', 'glasses'],
  ['Denim Jacket', 'UrbanKart Fashion', '#1d4ed8', '#3730a3', '#93c5fd', 'shirt'],
  ['Urban Snapback Cap', 'UrbanKart Fashion', '#059669', '#0d9488', '#ffffff', 'cap'],
];
const tech = [
  ['Wireless Headphones', 'TechNova Gadgets', '#7c3aed', '#4f46e5', '#c4b5fd', 'headphones'],
  ['Smartphone Pro', 'TechNova Gadgets', '#0f172a', '#334155', '#38bdf8', 'phone'],
  ['UltraBook Laptop', 'TechNova Gadgets', '#2563eb', '#7c3aed', '#a5b4fc', 'laptop'],
  ['Bluetooth Speaker', 'TechNova Gadgets', '#db2777', '#9333ea', '#f9a8d4', 'speaker'],
  ['Mechanical Keyboard', 'TechNova Gadgets', '#111827', '#1f2937', '#8b5cf6', 'keyboard'],
  ['Ergonomic Mouse', 'TechNova Gadgets', '#0891b2', '#155e75', '#67e8f9', 'mouse'],
  ['Mirrorless Camera', 'TechNova Gadgets', '#374151', '#111827', '#f59e0b', 'camera'],
  ['4K Camera Drone', 'TechNova Gadgets', '#0284c7', '#0369a1', '#e0f2fe', 'drone'],
];
fashion.forEach((a, i) => writeFileSync(join(demoDir, `fashion-${i + 1}.svg`), productSvg({ label: a[0], sub: a[1], c1: a[2], c2: a[3], accent: a[4], shape: a[5] })));
tech.forEach((a, i) => writeFileSync(join(demoDir, `tech-${i + 1}.svg`), productSvg({ label: a[0], sub: a[1], c1: a[2], c2: a[3], accent: a[4], shape: a[5] })));

function hero(title, sub, c1, c2, accent, shape) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="700" viewBox="0 0 1600 700">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect width="1600" height="700" fill="url(#g)"/>
<circle cx="1380" cy="90" r="300" fill="#ffffff" opacity="0.12"/><circle cx="120" cy="640" r="240" fill="#ffffff" opacity="0.1"/>
<circle cx="1180" cy="350" r="250" fill="#ffffff" opacity="0.16"/>
<g transform="translate(780,-10) scale(1.05)">${productSvg({ label: '', sub: '', c1: '#0000', c2: '#0000', accent, shape }).split('\n').slice(4, -3).join('\n')}</g>
<text x="110" y="300" font-family="Inter, Arial, sans-serif" font-size="84" font-weight="800" fill="#ffffff">${esc(title)}</text>
<text x="114" y="365" font-family="Inter, Arial, sans-serif" font-size="34" fill="#ffffff" opacity="0.9">${esc(sub)}</text>
<rect x="114" y="410" width="230" height="62" rx="31" fill="#ffffff"/>
<text x="229" y="450" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="700" fill="${c1}">Shop Now</text>
</svg>`;
}
writeFileSync(join(demoDir, 'hero-fashion.svg'), hero('New Season Styles', 'Fresh fashion, delivered to your door', '#7c3aed', '#db2777', '#ffffff', 'dress'));
writeFileSync(join(demoDir, 'hero-tech.svg'), hero('Next-Gen Gadgets', 'Smart tech for work, play and everything between', '#1e1b4b', '#4f46e5', '#a5b4fc', 'headphones'));

function logo(initials, name, c1, c2) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="140" viewBox="0 0 480 140">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect x="8" y="18" width="104" height="104" rx="28" fill="url(#g)"/>
<text x="60" y="90" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="46" font-weight="800" fill="#ffffff">${initials}</text>
<text x="132" y="88" font-family="Inter, Arial, sans-serif" font-size="44" font-weight="800" fill="#111827">${esc(name)}</text>
</svg>`;
}
writeFileSync(join(demoDir, 'logo-urbankart.svg'), logo('UK', 'UrbanKart', '#7c3aed', '#db2777'));
writeFileSync(join(demoDir, 'logo-technova.svg'), logo('TN', 'TechNova', '#2563eb', '#06b6d4'));

writeFileSync(join(root, 'public', 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs>
<rect width="64" height="64" rx="16" fill="url(#g)"/>
<path d="M18 22h4l3.4 17.2a4 4 0 0 0 3.9 3.2h13.9a4 4 0 0 0 3.9-3L50 28H25" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="30" cy="51" r="3.4" fill="#fff"/><circle cx="45" cy="51" r="3.4" fill="#fff"/>
<path d="M47 8l1.6 4.4L53 14l-4.4 1.6L47 20l-1.6-4.4L41 14l4.4-1.6z" fill="#fbbf24"/>
</svg>`);
console.log('Demo SVGs generated in public/demo/');
