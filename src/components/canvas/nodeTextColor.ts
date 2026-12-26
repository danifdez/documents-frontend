// Opaque fills travel with a canvas between themes. Transparent nodes use the theme.
export function nodeTextColor(fill?: string): string | undefined {
  if (!fill || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(fill)) return undefined;
  const hex = fill.length === 4 ? fill.slice(1).replace(/./g, '$&$&') : fill.slice(1);
  const [red, green, blue] = [0, 2, 4].map(offset => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  if (luminance >= 0.25) return '#152035';
  return luminance > 0.179 ? '#000000' : '#ffffff';
}
