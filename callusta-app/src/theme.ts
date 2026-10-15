// Shared design tokens — kept in sync with the wireframe canvas
// (wireframes/*.dc.html) so the running app matches the pitch deck.
export const colors = {
  ink: '#201d18',
  paper: '#faf8f3',
  line: '#c9c2b3',
  muted: '#7a7468',
  accent: '#d6531c',
  accentDark: '#a83f15',
  accentInk: '#ffffff',
  panel: '#f1ede2',
  panelLine: '#ddd6c6',
  canvas: '#e9e4d8',
};

export const radii = { sm: 10, md: 14, lg: 18, xl: 28, pill: 999 };

export const spacing = (n: number) => n * 4;

export const shadow = {
  hard: {
    shadowColor: colors.ink,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
};
