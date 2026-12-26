import { describe, expect, it } from 'vitest';
import { nodeTextColor } from '../../../src/components/canvas/nodeTextColor';

describe('canvas text contrast', () => {
  it('keeps the active theme on unfilled notes', () => {
    expect(nodeTextColor()).toBeUndefined();
    expect(nodeTextColor('transparent')).toBeUndefined();
  });

  it('chooses a legible foreground independently of the app theme', () => {
    expect(nodeTextColor('#ffeba0')).toBe('#152035');
    expect(nodeTextColor('#B7D8FF')).toBe('#152035');
    expect(nodeTextColor('#777')).toBe('#000000');
    expect(nodeTextColor('#123')).toBe('#ffffff');
  });
});
