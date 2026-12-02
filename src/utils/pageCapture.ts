import html2canvas from 'html2canvas';

let cachedCtx: CanvasRenderingContext2D | null = null;
const colorCache = new Map<string, string>();

function resolveCssColorToRgba(colorExpr: string, fallback = 'rgba(148, 163, 184, 0.35)'): string {
  const key = colorExpr.trim();
  const cached = colorCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return fallback;
  if (!cachedCtx) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    cachedCtx = canvas.getContext('2d', { willReadFrequently: true });
  }
  const ctx = cachedCtx;
  if (!ctx) return fallback;

  try {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(1, 2, 3, 0)';
    ctx.fillStyle = key;
    if (ctx.fillStyle === 'rgba(1, 2, 3, 0)') {
      return fallback;
    }
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const result = `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
    colorCache.set(key, result);
    return result;
  } catch {
    return fallback;
  }
}

function buildRootVarMap(): Map<string, string> {
  const vars = new Map<string, string>();
  if (typeof document === 'undefined') return vars;
  const computed = getComputedStyle(document.documentElement);
  for (let i = 0; i < computed.length; i++) {
    const prop = computed[i];
    if (prop.startsWith('--')) {
      const val = computed.getPropertyValue(prop).trim();
      if (val) vars.set(prop, val);
    }
  }
  return vars;
}

function resolveVarsInExpr(expr: string, rootVars: Map<string, string>): string {
  let out = expr;
  for (let pass = 0; pass < 3; pass++) {
    const next = out.replace(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^()]+))?\)/g, (_m, name, fb) => {
      return rootVars.get(name) ?? (fb ? fb.trim() : 'transparent');
    });
    if (next === out) break;
    out = next;
  }
  return out;
}

/**
 * Finds balanced function calls like `color-mix(...)` or `oklch(...)` and resolves them via 2D Canvas.
 */
function replaceColorFunction(
  css: string,
  fnRegex: RegExp,
  rootVars: Map<string, string>,
  fallback: string
): string {
  let out = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  fnRegex.lastIndex = 0;

  while ((match = fnRegex.exec(css)) !== null) {
    const start = match.index;
    const openParenIdx = start + match[0].length - 1;
    let depth = 1;
    let i = openParenIdx + 1;
    while (i < css.length && depth > 0) {
      if (css[i] === '(') depth++;
      else if (css[i] === ')') depth--;
      i++;
    }
    if (depth === 0) {
      out += css.slice(lastIndex, start);
      const rawExpr = css.slice(start, i);
      const withVars = resolveVarsInExpr(rawExpr, rootVars);
      out += resolveCssColorToRgba(withVars, fallback);
      lastIndex = i;
      fnRegex.lastIndex = i;
    }
  }
  out += css.slice(lastIndex);
  return out;
}

function sanitizeCssText(css: string, rootVars: Map<string, string>): string {
  // Resolve color-mix(...) first (with nested var() and oklch() inside)
  let out = replaceColorFunction(
    css,
    /color-mix\(/gi,
    rootVars,
    'rgba(148, 163, 184, 0.2)'
  );
  // Resolve remaining oklch(), oklab(), lab(), lch(), color()
  out = replaceColorFunction(
    out,
    /(?:oklch|oklab|lab|lch|color)\(/gi,
    rootVars,
    'rgba(148, 163, 184, 0.5)'
  );
  return out;
}

function collectFlattenedCssRules(
  ruleList: CSSRuleList,
  outRules: string[]
): void {
  for (const rule of Array.from(ruleList)) {
    const cssText = rule.cssText || '';
    const trimmed = cssText.trimStart();

    // Skip @property and bare @layer ordering declarations
    if (trimmed.startsWith('@property')) {
      continue;
    }
    if (trimmed.startsWith('@layer') && !('cssRules' in rule)) {
      continue;
    }

    // Unwrap @layer block rules so html2canvas 1.4.1 parses all Tailwind v4 utility/base rules
    if (trimmed.startsWith('@layer') && 'cssRules' in rule) {
      const container = rule as CSSGroupingRule;
      collectFlattenedCssRules(container.cssRules, outRules);
      continue;
    }

    // Evaluate @media rules against current viewport and unwrap matching rules
    if (rule.type === CSSRule.MEDIA_RULE) {
      const mediaRule = rule as CSSMediaRule;
      const cond = mediaRule.conditionText || mediaRule.media.mediaText;
      if (!cond || window.matchMedia(cond).matches) {
        collectFlattenedCssRules(mediaRule.cssRules, outRules);
      }
      continue;
    }

    // Evaluate @supports rules and unwrap supported ones
    if (rule.type === CSSRule.SUPPORTS_RULE) {
      const supportsRule = rule as CSSSupportsRule;
      if (!supportsRule.conditionText || CSS.supports(supportsRule.conditionText)) {
        collectFlattenedCssRules(supportsRule.cssRules, outRules);
      }
      continue;
    }

    // Drop @keyframes / animation rules during static snapshot
    if (trimmed.startsWith('@keyframes') || trimmed.startsWith('@-webkit-keyframes')) {
      continue;
    }

    outRules.push(cssText);
  }
}

export async function captureElementToPng(element: HTMLElement): Promise<string> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const rootVars = buildRootVarMap();
  const collectedRules: string[] = [];

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      collectFlattenedCssRules(sheet.cssRules, collectedRules);
    } catch {
      // Cross-origin stylesheet (e.g. Google Fonts) - safe to leave as-is
    }
  }

  const combinedSafeCss = sanitizeCssText(collectedRules.join('\n'), rootVars);

  const canvas = await html2canvas(element, {
    scale: 1,
    backgroundColor: '#0B0F17',
    useCORS: true,
    logging: false,
    width: element.clientWidth || window.innerWidth,
    height: element.clientHeight || window.innerHeight,
    windowWidth: window.innerWidth,
    windowHeight: window.innerHeight,
    scrollX: 0,
    scrollY: 0,
    ignoreElements: (el) =>
      el.getAttribute('data-offscreen-capture') === 'true' ||
      el.getAttribute('data-critique-modal') === 'true',
    onclone: (clonedDoc) => {
      clonedDoc.querySelectorAll('style').forEach((s) => s.remove());
      clonedDoc.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
        const href = l.getAttribute('href') || '';
        if (!href.startsWith('http') || href.includes(window.location.host)) {
          l.remove();
        }
      });

      const safeStyle = clonedDoc.createElement('style');
      safeStyle.textContent = combinedSafeCss;
      clonedDoc.head.appendChild(safeStyle);

      clonedDoc.querySelectorAll<HTMLElement>('[style]').forEach((el) => {
        const attr = el.getAttribute('style');
        if (attr && /oklch|oklab|lab\(|lch\(|color-mix/i.test(attr)) {
          el.setAttribute('style', sanitizeCssText(attr, rootVars));
        }
      });
    },
  });

  return canvas.toDataURL('image/png');
}
