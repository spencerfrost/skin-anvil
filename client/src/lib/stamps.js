// Small pixel-art stamps. Digits are shades of the paint color from dark (0)
// to light (4), letters are fixed colors, and '.' leaves the skin alone.
import { getFaces } from '../constants/skinFaces';
import { buildShadeRamp } from './colorShades';

const FIXED_COLORS = {
  w: [255, 255, 255],
  k: [26, 26, 32],
  g: [242, 194, 48],
  d: [184, 128, 28],
};
const SHADE_SPREAD = 0.24;

// `band` stamps wrap around all four sides of a part, one shade per row, with
// `rows` centered on the front. Others are centered on the pointer.
export const STAMPS = [
  { id: 'eyes', label: 'Eyes', rows: ['w2..2w'] },
  { id: 'big-eyes', label: 'Big Eyes', rows: ['w2..2w', 'w1..1w'] },
  { id: 'eye', label: 'One Eye', rows: ['w2'] },
  { id: 'smile', label: 'Smile', rows: ['1..1', '.11.'] },
  {
    id: 'glasses',
    label: 'Glasses',
    rows: ['kkkkkkkk', 'k33kk33k', 'kkk..kkk'],
  },
  { id: 'buttons', label: 'Buttons', rows: ['3', '.', '3', '.', '3'] },
  { id: 'pocket', label: 'Pocket', rows: ['000', '121', '111'] },
  {
    id: 'heart',
    label: 'Heart',
    rows: ['.3.2.', '34222', '22221', '.221.', '..1..'],
  },
  {
    id: 'star',
    label: 'Star',
    rows: ['..4..', '43332', '.222.', '.2.1.'],
  },
  { id: 'belt', label: 'Belt', band: '21', rows: ['.gg.', '.dd.'] },
  { id: 'stripe', label: 'Stripe', band: '22', rows: [] },
];

const SIDES = ['right', 'front', 'left', 'back'];

export const getStamp = (id) => STAMPS.find((stamp) => stamp.id === id);

// '2' -> rgb for every symbol, in the given paint color
export const stampColors = (rgb) => ({
  ...FIXED_COLORS,
  ...buildShadeRamp(rgb, { steps: 5, spread: SHADE_SPREAD, hueShift: 0.3 }),
});

const placeRows = (rows, left, top, face, colors) =>
  rows.flatMap((row, dy) =>
    [...row].flatMap((symbol, dx) => {
      const x = left + dx;
      const y = top + dy;
      const isOnFace =
        x >= face.left &&
        x < face.left + face.width &&
        y >= face.top &&
        y < face.top + face.height;
      return symbol !== '.' && isOnFace
        ? [{ x, y, color: colors[symbol] }]
        : [];
    })
  );

// Colored texels of a stamp placed at (x, y) on `face`, clipped to it.
export const stampTexels = (stamp, x, y, face, { rgb, model }) => {
  const colors = stampColors(rgb);
  const { rows, band } = stamp;
  if (!band) {
    const width = rows[0].length;
    return placeRows(
      rows,
      x - Math.floor((width - 1) / 2),
      y - Math.floor((rows.length - 1) / 2),
      face,
      colors
    );
  }
  // Bands only make sense around the sides
  if (!SIDES.includes(face.side)) return [];
  return getFaces(model)
    .filter((side) => side.part === face.part && SIDES.includes(side.side))
    .flatMap((side) => {
      const strap = [...band].map((symbol) => symbol.repeat(side.width));
      const front =
        side.side === 'front' && rows.length > 0
          ? placeRows(
              rows,
              side.left + Math.floor((side.width - rows[0].length) / 2),
              y,
              side,
              colors
            )
          : [];
      return [...placeRows(strap, side.left, y, side, colors), ...front];
    });
};
