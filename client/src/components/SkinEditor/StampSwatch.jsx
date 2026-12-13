import PropTypes from 'prop-types';
import { hexToRgba } from '../../lib/paintTools';
import { stampColors } from '../../lib/stamps';

const SWATCH_SIZE = 10;

// Preview of a stamp in the current color, centered on a square of skin.
const StampSwatch = ({ stamp: { rows, band }, colorHex }) => {
  const colors = stampColors(hexToRgba(colorHex));
  const height = band?.length ?? rows.length;
  const top = Math.floor((SWATCH_SIZE - height) / 2);
  const left = Math.floor((SWATCH_SIZE - (rows[0]?.length ?? 0)) / 2);
  return (
    <svg
      viewBox={`0 0 ${SWATCH_SIZE} ${SWATCH_SIZE}`}
      shapeRendering="crispEdges"
      className="block w-full bg-[#8b8b8b]"
      aria-hidden="true"
    >
      {[...(band ?? '')].map((symbol, y) => (
        <rect
          key={y}
          y={top + y}
          width={SWATCH_SIZE}
          height={1}
          fill={`rgb(${colors[symbol]})`}
        />
      ))}
      {rows.flatMap((row, y) =>
        [...row].map(
          (symbol, x) =>
            symbol !== '.' && (
              <rect
                key={`${x},${y}`}
                x={left + x}
                y={top + y}
                width={1}
                height={1}
                fill={`rgb(${colors[symbol]})`}
              />
            )
        )
      )}
    </svg>
  );
};

StampSwatch.propTypes = {
  stamp: PropTypes.shape({
    rows: PropTypes.arrayOf(PropTypes.string).isRequired,
    band: PropTypes.string,
  }).isRequired,
  colorHex: PropTypes.string.isRequired,
};

export default StampSwatch;
