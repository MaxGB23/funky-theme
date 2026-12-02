// ==========================================
// README BADGE GENERATOR
// ==========================================
// Genera la tira de badges que abre el README (public/images/funky-theme-badges.svg).
// Es UN solo SVG compuesto, no una fila de shields: así se ve igual en GitHub, en el
// VS Code Marketplace y en Open VSX, y el layout no depende de qué servicio externo
// siga vivo (shields.io retiró el badge de VS Marketplace).
//
// Estructura: pares label (fondo oscuro) / valor (fondo de paleta), como una tira de
// estado de editor. Los colores salen de la paleta del tema, no de literales: si un
// token cambia, la tira sigue al tema.
//
// Uso: node scripts/build-badges.js
//
// ANTES DE CADA RELEASE: refrescar `registries` abajo.
//   VS Code  -> POST https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery?api-version=7.2-preview.1
//               (statistics: downloadCount)
//   Open VSX -> GET  https://open-vsx.org/api/MaxGB23/funky-theme-vscode  (downloadCount)
//   Zed      -> no expone API pública; se copia del badge del portfolio
// La tira es un artefacto: si no se regenera, queda mostrando números viejos.
// Los MISMOS números viven a mano en la tabla de Installation del README (columna
// Downloads). El script imprime los tres valores de esa columna para copiarlos tal cual:
// si cambia uno y no el otro, la tira y la tabla se contradicen.

const fs = require('fs');
const path = require('path');

const { palette } = require('../src/theme-config.js');
const { version } = require('../package.json');

// Descargas por canal, tal como las reporta cada registro.
const registries = {
  vscode: 327,
  openvsx: 5396,
  zed: 4500
};

// Número de variantes publicadas (una por perfil en scripts/build.js).
const VARIANTS = 5;

// Scopes de sintaxis estilizados (tokenColors de la variante Dark). No se deriva del
// theme compilado a propósito: igual que las descargas, es un valor de entrada y
// scripts/check-badges.js verifica que siga coincidiendo con themes/maxiano-dark.json.
const SCOPES = 98;

// Métricas de la fuente monoespaciada del SVG: el ancho de cada celda es calculable
// sin medir texto, así el resultado es idéntico en cualquier máquina.
const CHAR_WIDTH = 6.6;
const HEIGHT = 28;
const BASELINE = 18;
const PAD_X = 12;

const totalDownloads = registries.vscode + registries.openvsx + registries.zed;

function compact(n) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
}

// label -> fondo oscuro del tema · value -> color de paleta
const badges = [
  // purpleBright, no purpleDim: el dim (#c792ea) da 6.8:1 contra el texto oscuro y
  // el bright (#eaa9fc) 9.0:1, que cae en la misma banda que los otros tres badges.
  { label: 'RELEASE', value: `v${version}`, color: palette.purpleBright },
  // pinkAccent, no pinkLight: con RELEASE en purpleBright (#eaa9fc) las dos celdas
  // claras quedaban una al lado de la otra y se leían como el mismo rosa.
  { label: 'DOWNLOADS', value: compact(totalDownloads), color: palette.pinkAccent },
  { label: 'VARIANTS', value: String(VARIANTS), color: palette.cyanAccent },
  { label: 'SCOPES', value: String(SCOPES), color: palette.yellowLight },
  { label: 'LICENSE', value: 'MIT', color: palette.greenAccent }
];

function cellWidth(text, letterSpacing) {
  return Math.round(PAD_X * 2 + text.length * (CHAR_WIDTH + letterSpacing));
}

// Cada badge produce dos celdas: label oscuro y valor coloreado.
const cells = [];
badges.forEach(badge => {
  cells.push({
    text: badge.label,
    background: palette.bgElevated,
    color: palette.fgBase,
    letterSpacing: 0.9,
    width: cellWidth(badge.label, 0.9)
  });
  cells.push({
    text: badge.value,
    background: badge.color,
    color: palette.bgDeep,
    letterSpacing: 0.4,
    width: cellWidth(badge.value, 0.4)
  });
});

const totalWidth = cells.reduce((sum, cell) => sum + cell.width, 0);

const aria = `Funky Theme: version ${version}, ${compact(totalDownloads)} downloads, ${VARIANTS} variants, ${SCOPES} syntax scopes, MIT license`;

function buildSvg() {
  let cursor = 0;
  const rendered = cells
    .map(cell => {
      const x = cursor;
      cursor += cell.width;
      return [
        `<rect x="${x}" y="0" width="${cell.width}" height="${HEIGHT}" fill="${cell.background}"/>`,
        `<text x="${x + cell.width / 2}" y="${BASELINE}" fill="${cell.color}" text-anchor="middle" letter-spacing="${cell.letterSpacing}">${cell.text}</text>`
      ].join('\n    ');
    })
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${HEIGHT}" role="img" aria-label="${aria}">
  <title>${aria}</title>
  <defs>
    <clipPath id="rounded"><rect width="${totalWidth}" height="${HEIGHT}" rx="4"/></clipPath>
  </defs>
  <g clip-path="url(#rounded)" font-family="Consolas, Menlo, 'DejaVu Sans Mono', monospace" font-weight="700" font-size="11">
    ${rendered}
  </g>
</svg>
`;
}

function main() {
  const outDir = path.join(__dirname, '..', 'public', 'images');
  const outFile = path.join(outDir, 'funky-theme-badges.svg');

  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  fs.writeFileSync(outFile, buildSvg());

  console.log(`badges -> public/images/funky-theme-badges.svg (${totalWidth}x${HEIGHT})`);
  console.log(`  release v${version} · downloads ${compact(totalDownloads)} (${totalDownloads}) · variants ${VARIANTS} · scopes ${SCOPES}`);
  console.log(`  installation table: VS Code ${registries.vscode} · Open VSX ${compact(registries.openvsx)} · Zed ${compact(registries.zed)}`);
}

if (require.main === module) {
  main();
}

module.exports = { buildSvg, registries, compact, SCOPES, VARIANTS, totalWidth };

