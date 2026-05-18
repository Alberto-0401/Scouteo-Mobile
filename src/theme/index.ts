
export const dark = {
  bg:         '#0D1B2A',
  card:       '#1A2D42',
  sidebar:    '#0A1628',
  text:       '#FFFFFF',
  text2:      '#8899AA',
  border:     '#243550',
  chip:       '#1A2D42',
  inputBg:    '#1A2D42',
  metaChip:   '#243550',
  gold:       '#C9A84C',
  green:      '#2ECC71',
  red:        '#E74C3C',
  orange:     '#F39C12',
  blue:       '#3498DB',
  purple:     '#9B59B6',
};

export const light = {
  bg:         '#F0F4F8',
  card:       '#FFFFFF',
  sidebar:    '#E2E8F0',
  text:       '#0D1B2A',
  text2:      '#64748B',
  border:     '#CBD5E1',
  chip:       '#FFFFFF',
  inputBg:    '#F8FAFC',
  metaChip:   '#E2E8F0',
  gold:       '#B8922A',
  green:      '#16A34A',
  red:        '#DC2626',
  orange:     '#D97706',
  blue:       '#2563EB',
  purple:     '#7C3AED',
};

export type Theme = typeof dark;

export function useTheme(): Theme {
  return dark;
}
