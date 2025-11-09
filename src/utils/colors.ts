/**
 * High-performance color utilities with caching
 * ANSI escape codes for terminal colors
 */

export type ColorTextFn = (text: string) => string;

// Color cache for frequently used colored strings
// Using Object.create(null) for faster lookup (no prototype chain)
const colorCache = Object.create(null) as Record<string, string>;

const isColorAllowed = () => true;

/**
 * Apply color with caching for repeated strings
 * Cache hit avoids ANSI code concatenation
 */
function cachedColor(code: string, resetCode: string): ColorTextFn {
  return (text: string) => {
    if (!isColorAllowed()) return text;
    
    // OPTIMIZATION: Cache lookup for common strings
    const cacheKey = code + text;
    if (colorCache[cacheKey]) {
      return colorCache[cacheKey];
    }
    
    const colored = `\x1B[${code}m${text}\x1B[${resetCode}m`;
    
    // Cache only if string is short (avoid memory bloat)
    if (text.length < 50) {
      colorCache[cacheKey] = colored;
    }
    
    return colored;
  };
}

export const colors = {
  bold: cachedColor('1', '0'),
  green: cachedColor('32', '39'),
  yellow: cachedColor('33', '39'),
  red: cachedColor('31', '39'),
  magenta: cachedColor('95', '39'),
  cyan: cachedColor('96', '39'),
  white: cachedColor('37', '39'),
  gray: cachedColor('90', '39')
};
