const fs = require('fs');
const path = require('path');

// 1. Cargamos el Source of Truth
const baseTheme = require('../src/theme-config.js');
// palette queda fuera del clon: es la paleta de tokens de build, no parte del theme JSON.
const { palette, ...themeConfig } = baseTheme;

const THEMES_DIR = path.join(__dirname, '..', 'themes');

// Asegurarse de que exista la carpeta
if (!fs.existsSync(THEMES_DIR)){
    fs.mkdirSync(THEMES_DIR);
}

const variants = [
  { file: 'maxiano-dark.json', name: 'Maxiano Dark', profile: 'flat' },
  { file: 'maxiano-dark-italic.json', name: 'Maxiano Dark Italic', profile: 'expressive' },
  { file: 'maxiano-dark-mix.json', name: 'Maxiano Dark Mix', profile: 'mix' },
  { file: 'maxiano-darker.json', name: 'Maxiano Darker', profile: 'ultra-nocturno' },
  { file: 'maxiano-high-contrast.json', name: 'Maxiano High Contrast', profile: 'high-contrast' }
];

// Mapa de oscurecimiento de la variante Darker. Detecta el prefijo del color y
// conserva el sufijo alpha (#24212ed3 -> #181520d3). Al estar keyed por token de
// paleta, el transform sigue a los fondos aunque cambien su valor: con el hex
// hardcodeado, un cambio de bgBase/bgDeep/bgElevated rompía el oscurecimiento
// en silencio (el startsWith ya no matcheaba y el JSON darker salía sin oscurecer).
const darkerBackgrounds = {
  [palette.bgBase]: '#181520',     // fondo base -> ultra-nocturno
  [palette.bgDeep]: '#121018',     // fondo profundo -> ultra-nocturno
  [palette.bgElevated]: '#201d2a', // superficie elevada -> ultra-nocturno
  // statusBarItem.compactHoverBackground — un solo uso, no es token de paleta
  '#363143': '#26222f',
  // Guías de indentación del editor: no son tokens del mapa previo (uno es literal, el otro token nuevo)
  '#464254': '#3a374a',      // editorIndentGuide.background1 -> ultra-nocturno
  '#444156': '#3f3c4f',      // menu.separatorBackground -> ultra-nocturno
  [palette.guideMid]: '#544f64' // guías del árbol y bordes de tabla; la guía activa fija su alpha después
};

// Mapa de atenuación de colores en Darker: los colores luminosos (amarillos y
// naranjas claros) cansan más sobre el fondo ultra-nocturno, así que se sustituyen
// por versiones ligeramente más apagadas SOLO en esta variante.
//
// Se aplica a los DOS bloques (el `colors` de UI y los `tokenColors` de sintaxis),
// porque el amarillo aparece en ambos: sin recorrer `colors`, el warning del editor
// y el terminal se quedaban en el valor intenso mientras la sintaxis ya bajaba, y esa
// asimetría es justo lo que este mapa existe para evitar.
//
// Keyed por token de paleta (igual que darkerBackgrounds) para seguir a la paleta
// si el token cambia de valor. Seguro por construcción: cada rol con una intensidad
// distinta tiene su propio token (el cursor usa yellowVibrant, no yellowBase), así que
// el match por valor nunca alcanza un color que deba permanecer brillante.
const darkerColorAdjustments = {
  [palette.yellowBase]: '#e8f09a',   // amarillo base -> versión apagada (Markdown links/listas y warnings)
  [palette.yellowLight]: '#fff9ba',  // amarillo luminoso -> amarillo atenuado
  [palette.orangeAccent]: '#ffd18e'  // naranja claro -> naranja atenuado
};

variants.forEach(variant => {
  // Clonamos el objeto base para no mutar la referencia original
  const theme = JSON.parse(JSON.stringify(themeConfig));
  
  theme.name = variant.name;
  theme.type = "dark";
  
  // Perfil: Darker (Oscurecer fondos drásticamente)
  if (variant.profile === 'ultra-nocturno') {
    Object.keys(theme.colors || {}).forEach(k => {
      const color = theme.colors[k].toLowerCase();
      for (const [base, darker] of Object.entries(darkerBackgrounds)) {
        if (color.startsWith(base)) {
          theme.colors[k] = darker + color.slice(base.length);
          break;
        }
      }
    });
    
    // Bajar opacidad de diffs aún más porque el fondo es más oscuro
    theme.colors['diffEditor.insertedLineBackground'] = '#8c8eff18';
    theme.colors['diffEditor.removedLineBackground'] = '#ff000018';
    theme.colors['diffEditor.insertedTextBackground'] = '#8c8eff28';
    theme.colors['diffEditor.removedTextBackground'] = '#ff000028';
    // Guías de indentación: sobre el fondo ultra-nocturno el alpha base se pierde,
    // así que Darker sube la opacidad de las dos keys. El transform de prefijo solo
    // oscurece el hex y conserva el alpha (#46425470 -> #3a374a70), de modo que estos
    // valores no se pueden derivar de darkerBackgrounds.
    theme.colors['editorIndentGuide.background1'] = '#3a374a80';
    theme.colors['editorIndentGuide.activeBackground1'] = '#544f64d1';
    theme.colors['editor.findMatchHighlightBackground'] = '#c792ea20';
    theme.colors['editor.findMatchHighlightBorder'] = '#c792ea20';
    // QuickInput (Command Palette / Quick Open) Darker
    theme.colors['quickInput.foreground'] = palette.fgWhite;
    theme.colors['quickInputTitle.background'] = darkerBackgrounds[palette.bgDeep];

    // Atenuar colores luminosos sobre el fondo ultra-nocturno, en UI y en sintaxis
    const applyDarkerAdjustment = (color) => {
      const c = color.toLowerCase();
      for (const [base, adjusted] of Object.entries(darkerColorAdjustments)) {
        if (c.startsWith(base.toLowerCase())) return adjusted + color.slice(base.length);
      }
      return color;
    };

    Object.keys(theme.colors).forEach(k => {
      theme.colors[k] = applyDarkerAdjustment(theme.colors[k]);
    });

    theme.tokenColors.forEach(token => {
      if (token.settings && token.settings.foreground) {
        token.settings.foreground = applyDarkerAdjustment(token.settings.foreground);
      }
    });
  }
  
  // Perfil: Dark & Italic (QuickInput con fondo profundo y texto blanco)
  if (variant.profile === 'flat' || variant.profile === 'expressive' || variant.profile === 'mix') {
    theme.colors['quickInput.foreground'] = palette.fgWhite;
    theme.colors['quickInputTitle.background'] = palette.bgDeep;
  }
  
  // Perfil: High Contrast (Accesibilidad visual)
  if (variant.profile === 'high-contrast') {
    theme.colors['contrastBorder'] = palette.uiAccentStrong;
    theme.colors['activityBar.border'] = palette.uiAccentStrong;
    theme.colors['sideBar.border'] = palette.uiAccentStrong;
    theme.colors['sideBarSectionHeader.border'] = palette.uiAccentStrong;
    theme.colors['editorGroup.border'] = palette.uiAccentStrong;
    theme.colors['titleBar.border'] = palette.uiAccentStrong;
    theme.colors['statusBar.border'] = palette.uiAccentStrong;
    theme.colors['statusBar.focusBorder'] = palette.uiAccentStrong;
    theme.colors['focusBorder'] = palette.uiAccent;
    
    theme.colors['editor.selectionBackground'] = palette.uiAccentStrong;
    theme.colors['editor.selectionForeground'] = palette.fgWhite;
    // Highlights HC: bordes con el accent completo y backgrounds más visibles que en las variantes oscuras
    theme.colors['editor.selectionHighlightBackground'] = '#8c8eff73';
    theme.colors['editor.selectionHighlightBorder'] = palette.uiAccentStrong;
    theme.colors['editor.wordHighlightBorder'] = palette.uiAccentStrong;
    theme.colors['editor.wordHighlightStrongBorder'] = palette.uiAccentStrong;
    theme.colors['editorLineNumber.foreground'] = palette.fgWhite;
    theme.colors['editorLineNumber.activeForeground'] = '#eaa9fc';
    // Bordes de la línea actual: todos los bordes del editor visibles en HC
    theme.colors['editor.lineHighlightBackground'] = '#24212ed3';
    theme.colors['editor.lineHighlightBorder'] = palette.uiAccentStrong;
    // Find Match: resaltado fuerte y distinguible en HC
    theme.colors['editor.findMatchBackground'] = '#a599efff';
    theme.colors['editor.findMatchBorder'] = '#a599efff';
    theme.colors['editor.findMatchForeground'] = palette.fgWhite;
    theme.colors['editor.findMatchHighlightBackground'] = '#c792ea40';
    theme.colors['editor.findMatchHighlightBorder'] = '#8c8effd2';
    theme.colors['editor.findMatchHighlightForeground'] = palette.fgWhite;
    // Minimap / Overview Ruler HC: resaltados con el accent completo
    theme.colors['minimap.findMatchHighlight'] = palette.uiAccentStrong;
    theme.colors['editorOverviewRuler.findMatchForeground'] = palette.uiAccentStrong;
    theme.colors['editorOverviewRuler.rangeHighlightForeground'] = palette.highlightBorder;
    theme.colors['minimap.selectionHighlight'] = palette.uiAccentStrong;
    // Range highlights HC
    theme.colors['editor.rangeHighlightBackground'] = palette.hoverSurface;
    theme.colors['editor.rangeHighlightBorder'] = palette.uiAccentStrong;
    // Diffs HC: bordes de línea/texto insertado con el accent morado (coherencia con los diff backgrounds #8c8eff25/40; el rosa #e881ff rompía la familia)
    theme.colors['diffEditor.insertedTextBorder'] = palette.uiAccent;
    theme.colors['diffEditor.insertedLineBorder'] = palette.uiAccent;
    // Suggest widget HC: borde, fondo e item seleccionado (icono hereda el compartido #ffa8e6)
    theme.colors['editorSuggestWidget.border'] = palette.uiAccentStrong;
    theme.colors['editorSuggestWidget.selectedBackground'] = '#8c8eff33';
    theme.colors['editorSuggestWidget.selectedForeground'] = palette.fgWhite;
    // Widgets / Notifications HC: bordes con el accent completo (base: bgElevated / bgBase)
    theme.colors['widget.border'] = palette.uiAccentStrong;
    theme.colors['notifications.border'] = palette.uiAccentStrong;
    // Controles HC: bordes de input/checkbox/dropdown con el accent completo (base: #8c8eff33 compartido)
    theme.colors['input.border'] = palette.uiAccentStrong;
    theme.colors['checkbox.border'] = palette.uiAccentStrong;
    theme.colors['dropdown.border'] = palette.uiAccentStrong;
    // Separador de menús HC: se conserva el accent (el cambio base a #444156 no aplica a HC)
    theme.colors['menu.separatorBackground'] = palette.uiAccentStrong;
    // Scrollbar slider HC: thumb con el accent visible sobre el track transparente (otras variantes: base #4e4b59 literal)
    theme.colors['scrollbarSlider.background'] = '#8c8effb6';
    theme.colors['scrollbarSlider.hoverBackground'] = palette.uiAccent;
    theme.colors['scrollbarSlider.activeBackground'] = palette.uiAccent;
    // Hover widget HC: borde con el accent del tema
    theme.colors['editorHoverWidget.border'] = palette.uiAccentStrong;
    // Sticky Scroll HC: bordes y resaltado de hover
    theme.colors['editorStickyScroll.border'] = palette.uiAccentStrong;
    theme.colors['terminalStickyScroll.background'] = palette.bgDeep;
    theme.colors['terminalStickyScrollHover.background'] = palette.bgElevated;
    theme.colors['terminalStickyScroll.border'] = palette.uiAccentStrong;
    // Guías de indentación de árbol en el blanco del cuerpo en HC: con el accent
    // se confundían con los bordes intensos del sidebar
    theme.colors['tree.indentGuidesStroke'] = palette.fgBase;
    // Paneles y tabs inactivos: HC excluido de los nuevos valores compartidos (mantiene defaults de VS Code)
    delete theme.colors['panel.background'];
    delete theme.colors['panel.border'];
    delete theme.colors['panelTitle.activeForeground'];
    delete theme.colors['panelTitle.inactiveForeground'];
    theme.colors['tab.inactiveForeground'] = '#b0b0b0';
    // Editor hints: HC usa el auto-estilo nativo de VS Code; fijar editorHint.foreground pintaba doble
    delete theme.colors['editorHint.foreground'];

    theme.colors['welcomePage.tileBackground'] = palette.bgElevated;
    theme.colors['welcomePage.tileHoverBackground'] = '#383347';
    theme.colors['welcomePage.tileBorder'] = '#ffffff15';
    theme.colors['welcomePage.progress.background'] = palette.uiAccentStrong;

    theme.colors['textPreformat.background'] = palette.uiAccentStrong;
    theme.colors['textPreformat.foreground'] = palette.fgWhite;

    // QuickInput (Command Palette / Quick Open) HC — fondo profundo, texto blanco
    theme.colors['quickInput.foreground'] = palette.fgWhite;
    theme.colors['quickInputTitle.background'] = palette.bgDeep;
    // Picker Group: separadores y bordes HC
    theme.colors['pickerGroup.border'] = palette.uiAccentStrong;
    // inputOption.activeBorder no aplica en HC
    delete theme.colors['inputOption.activeBorder'];
    // Secondary buttons: HC hereda los valores base (#313244 / fgWhite / #3f3c4f) — coinciden con la propuesta probada
    // Indent guides HC: base en guideMid translúcido y activa en un gris lila más
    // suave que el blanco, que sobre el código resultaba intenso; el árbol mantiene
    // fgBase para leerse sobre el sidebar, y el accent queda solo en los bordes
    theme.colors['editorIndentGuide.background1'] = '#625e749d';
    theme.colors['editorIndentGuide.activeBackground1'] = '#8b86a7';
    theme.colors['tree.tableColumnsBorder'] = palette.uiAccentStrong;
    theme.colors['peekView.border'] = palette.uiAccentStrong;
    theme.colors['list.activeSelectionBackground'] = '#8c8eff33';
    // Gutter HC: scopes ignorado/untracked suben a uiInactive (#8b8f9e) para distinguirse del fondo
    theme.tokenColors.forEach(token => {
      const scope = Array.isArray(token.scope) ? token.scope : (token.scope || '');
      if (scope === 'markup.ignored.git_gutter' || scope === 'markup.untracked.git_gutter') {
        token.settings.foreground = palette.uiInactive;
      }
    });
  }

  // Perfiles Tipográficos (FontStyles)
  if (theme.tokenColors) {
    theme.tokenColors.forEach(token => {
      if (!token.settings) return;
      delete token.settings.fontStyle; 
      
      const scope = Array.isArray(token.scope) ? token.scope.join(',') : (token.scope || '');
      let styles = [];
      
      // Reglas Globales
      // Comments: sin italic (fontStyle: "" explícito en theme-config)
      if (scope.match(/entity\.other\.attribute-name\.(jsx|tsx)/i)) styles.push('italic');
      if (scope.match(/variable\.language\.(this|self|super)/i)) styles.push('italic');
      // Markdown: Headings siempre en bold (solo scopes dedicados, no los combinados de strings)
      const isOnlyHeadingScope = scope.match(/^markup\.heading/) || scope.match(/^markdown\.heading/) || scope.match(/^entity\.name\.section\.markdown/) || scope.match(/markup\.heading\.markdown[, $]/);
      if (isOnlyHeadingScope) {
        if (!styles.includes('bold')) styles.push('bold');
      }
      if (scope.match(/^punctuation\.definition\.heading\.markdown/)) {
        if (!styles.includes('bold')) styles.push('bold');
      }
      // Markdown: Bold y su puntuación
      if (scope.match(/markup\.bold\.markdown/i) || scope.match(/^markup\.bold[, $]/i) || scope.match(/punctuation\.definition\.bold\.markdown/i)) {
        if (!styles.includes('bold')) styles.push('bold');
      }
      // Markdown: Italic y su puntuación
      if (scope.match(/markup\.italic\.markdown/i) || scope.match(/^markup\.italic[, $]/i) || scope.match(/punctuation\.definition\.italic\.markdown/i)) {
        if (!styles.includes('italic')) styles.push('italic');
      }
      // Markdown: Inline code e items con fontStyle italic
      if (scope.match(/markup\.inline\.raw\.string\.markdown/i)) styles.push('italic');
      if (scope.match(/markup\.underline\.link/i)) styles.push('italic');
      // JS: variable alias — el italic se aplica SOLO en la variante Italic (abajo), normal en el resto

      // Reglas Expresivas (Solamente en la variante Italic)
      // La Italic es dark regular adaptada a italic: NI un solo bold (release.md bloque 4).
      // Su capa de italic es un SUPERSET de la de Dark Mix: comparte la capa de metadata/comments
      // y añade keyword.control + storage.type en italic. Dark Mix comparte esa metadata pero omite
      // keywords (aisladas en la Italic) y añade bold en definiciones.
      if (variant.profile === 'expressive') {
        // italic — documentación y metadata
        if (scope.match(/^(comment|.*\.comment)[,\s$]/i) || scope === 'comment, punctuation.definition.comment') styles.push('italic');
        if (scope.match(/variable\.parameter/i)) styles.push('italic');
        if (scope.match(/entity\.other\.attribute-name/i)) styles.push('italic');
        if (scope.match(/variable\.language/i)) styles.push('italic');
        if (scope.match(/variable\.other\.readwrite\.alias\.js/i)) styles.push('italic');
        // italic — modificadores de comportamiento (sin bold: prohibido en esta variante)
        if (scope.match(/storage\.modifier/i)) styles.push('italic');
        // C2 — señal fuerte tipo Operator Mono: control flow (if/else/return...) y storage types (function/class/const/let/var/interface/type)
        // Decisión de portfolio: esta es la variante cursiva completa; números y keywords genéricas quedan normales
        if (scope.match(/keyword\.control/i)) styles.push('italic');
        if (scope.match(/storage\.type/i)) styles.push('italic');
      }

      // Reglas de Dark Mix: bold/italic dirigidos por escopo (anti-fatiga visual)
      if (variant.profile === 'mix') {
        // italic — documentación y metadata
        if (scope.match(/^(comment|.*\.comment)[,\s$]/i) || scope === 'comment, punctuation.definition.comment') styles.push('italic');
        if (scope.match(/variable\.parameter/i)) styles.push('italic');
        if (scope.match(/entity\.other\.attribute-name/i)) styles.push('italic');
        if (scope.match(/variable\.language/i)) styles.push('italic');
        if (scope.match(/variable\.other\.readwrite\.alias\.js/i)) styles.push('italic');
        // bold — anclas de definición (no keywords): marcar DÓNDE se define algo.
        // La definición y la llamada comparten cyanAccent; el bold distingue ambas sin cambiar la paleta.
        if (scope === 'meta.function entity.name.function') styles.push('bold');
        if (scope === 'entity.name.type') styles.push('bold');
        if (scope === 'entity.name.class') styles.push('bold');
        // italic — modificadores de comportamiento (sin bold: misma capa italic que la Italic)
        if (scope.match(/storage\.modifier/i)) styles.push('italic');
      }

      if (styles.length > 0) {
        token.settings.fontStyle = styles.join(' ');
      }
    });
  }

  // Guardar en la carpeta /themes
  fs.writeFileSync(path.join(THEMES_DIR, variant.file), JSON.stringify(theme, null, 2));
  console.log(`✅ ${variant.name} construido en /themes/${variant.file}`);
});
