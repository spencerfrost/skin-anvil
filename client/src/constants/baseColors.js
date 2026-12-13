// Starting points for the paint color, each row 8 wide to match the swatch grid.

// Minecraft's 16 dyes
export const DYE_COLORS = [
  { hex: '#f9fffe', name: 'White' },
  { hex: '#9d9d97', name: 'Light gray' },
  { hex: '#474f52', name: 'Gray' },
  { hex: '#1d1d21', name: 'Black' },
  { hex: '#835432', name: 'Brown' },
  { hex: '#b02e26', name: 'Red' },
  { hex: '#f9801d', name: 'Orange' },
  { hex: '#fed83d', name: 'Yellow' },
  { hex: '#80c71f', name: 'Lime' },
  { hex: '#5e7c16', name: 'Green' },
  { hex: '#169c9c', name: 'Cyan' },
  { hex: '#3ab3da', name: 'Light blue' },
  { hex: '#3c44aa', name: 'Blue' },
  { hex: '#8932b8', name: 'Purple' },
  { hex: '#c74ebd', name: 'Magenta' },
  { hex: '#f38baa', name: 'Pink' },
];

export const SKIN_TONES = [
  '#ffdfc4',
  '#f0c8a0',
  '#e0ac7e',
  '#c68a5c',
  '#a86b42',
  '#85502f',
  '#613820',
  '#3f2416',
].map((hex, i) => ({ hex, name: `Skin tone ${i + 1}` }));
