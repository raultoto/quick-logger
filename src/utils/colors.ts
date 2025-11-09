export type ColorTextFn = (text: string) => string;

const isColorAllowed = () => true;
const colorIfAllowed = (colorFn: ColorTextFn): ColorTextFn => 
  (text: string) => isColorAllowed() ? colorFn(text) : text;

export const colors = {
  bold: colorIfAllowed((text: string) => `\x1B[1m${text}\x1B[0m`),
  green: colorIfAllowed((text: string) => `\x1B[32m${text}\x1B[39m`),
  yellow: colorIfAllowed((text: string) => `\x1B[33m${text}\x1B[39m`),
  red: colorIfAllowed((text: string) => `\x1B[31m${text}\x1B[39m`),
  magenta: colorIfAllowed((text: string) => `\x1B[95m${text}\x1B[39m`),
  cyan: colorIfAllowed((text: string) => `\x1B[96m${text}\x1B[39m`)
};
