// ==========================================
// README BADGE DRIFT DETECTOR
// ==========================================
// La tira de badges y la tabla de Installation son artefactos versionados. Nadie
// los regenera solo: en cada release el número de versión cambia en package.json y
// la tira se queda mostrando el anterior. Este script convierte esa promesa en un
// check ejecutable, igual que `prettier --check`: falla con el detalle exacto en vez
// de pedirle a alguien que se acuerde.
//
// Verifica TRES coherencias internas:
//   1. public/images/funky-theme-badges.svg == lo que genera build-badges.js ahora
//   2. la columna Downloads de la tabla en README.md == registries
//   3. SCOPES == tokenColors de cada variante compilada
//
// Lo que NO puede verificar: que 5,410 pasó a 6,100 en el registro. Eso es frescura
// externa y solo la resuelve un host que consulte las APIs (el portfolio).
//
// Uso: node scripts/check-badges.js   (o pnpm verify:badges)

const fs = require('fs');
const path = require('path');

const { buildSvg, registries, compact, SCOPES } = require('./build-badges.js');

const root = path.join(__dirname, '..');
const failures = [];

// ── 1. Drift del SVG ────────────────────────────────────────────────────────────
const svgPath = path.join(root, 'public', 'images', 'funky-theme-badges.svg');

if (!fs.existsSync(svgPath)) {
  failures.push('falta public/images/funky-theme-badges.svg — corré `pnpm badges`');
} else {
  const committed = fs.readFileSync(svgPath, 'utf8');
  if (committed !== buildSvg()) {
    failures.push(
      'public/images/funky-theme-badges.svg no coincide con lo que genera el script ' +
        '(¿bumpeaste la versión o cambiaste un número sin correr `pnpm badges`?)'
    );
  }
}

// ── 2. Tabla de Installation ────────────────────────────────────────────────────
// Cada fila relevante es `| [Nombre](url) ... | valor |`. El host de la url dice de
// qué registro habla la fila, así que no dependemos del texto visible.
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

const registryByHost = {
  'marketplace.visualstudio.com': { key: 'vscode', label: 'VS Code Marketplace' },
  'open-vsx.org': { key: 'openvsx', label: 'Open VSX' },
  'zed.dev': { key: 'zed', label: 'Zed Extensions' }
};

const seen = new Set();

readme.split('\n').forEach(line => {
  if (!line.startsWith('| [')) return;

  const host = Object.keys(registryByHost).find(h => line.includes(h));
  if (!host) return;

  const { key, label } = registryByHost[host];
  const cells = line.split('|').map(cell => cell.trim());
  const shown = cells[cells.length - 2] || '';
  const expected = compact(registries[key]);

  seen.add(key);
  if (shown !== expected) {
    failures.push(
      `tabla de Installation, fila ${label}: muestra "${shown}" y registries.${key} vale ${registries[key]} ("${expected}")`
    );
  }
});

Object.keys(registryByHost).forEach(host => {
  const { key, label } = registryByHost[host];
  if (!seen.has(key)) {
    failures.push(`tabla de Installation: no encontré la fila de ${label}`);
  }
});

// ── 3. Scopes ──────────────────────────────────────────────────────────────────
const themesDir = path.join(root, 'themes');
const themeFiles = fs.existsSync(themesDir)
  ? fs.readdirSync(themesDir).filter(file => file.endsWith('.json'))
  : [];

if (themeFiles.length === 0) {
  failures.push('no hay themes/*.json compilados — corré `pnpm build` antes de este check');
}

themeFiles.forEach(file => {
  const theme = JSON.parse(fs.readFileSync(path.join(themesDir, file), 'utf8'));
  const count = Array.isArray(theme.tokenColors) ? theme.tokenColors.length : 0;
  if (count !== SCOPES) {
    failures.push(`themes/${file} tiene ${count} tokenColors y la badge declara ${SCOPES}`);
  }
});

// ── Resultado ──────────────────────────────────────────────────────────────────
if (failures.length > 0) {
  console.error('check-badges: FAIL\n');
  failures.forEach(failure => console.error(`  - ${failure}`));
  console.error('\n  corré `pnpm badges` y actualizá la tabla, o ajustá el número si el dato cambió de verdad.');
  process.exit(1);
}

console.log('check-badges: PASS');
console.log(`  svg ${require('./build-badges.js').totalWidth}px · tabla 3 filas · ${SCOPES} scopes en ${themeFiles.length} variantes`);
