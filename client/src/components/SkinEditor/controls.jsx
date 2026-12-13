import PropTypes from 'prop-types';

export const SELECTED = 'ring-2 ring-yellow-300';

// `action` is an optional control shown at the right end of the header
export const Section = ({ title, action, children }) => (
  <section aria-label={title}>
    <div className="mb-1 flex items-center justify-between">
      <h4 className="text-sm text-shadow-minecraft">{title}</h4>
      {action}
    </div>
    {children}
  </section>
);

Section.propTypes = {
  title: PropTypes.string.isRequired,
  action: PropTypes.node,
  children: PropTypes.node.isRequired,
};

// The game's options slider: the label and value sit on the track itself
export const Slider = ({
  label,
  value,
  min = 0,
  max = 100,
  unit = '%',
  onChange,
}) => (
  <label className="relative block text-sm">
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      aria-label={label}
      aria-valuetext={`${value}${unit}`}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mc-slider"
    />
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center whitespace-nowrap text-shadow-minecraft">
      {label}: {value}
      {unit}
    </span>
  </label>
);

Slider.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.number.isRequired,
  min: PropTypes.number,
  max: PropTypes.number,
  unit: PropTypes.string,
  onChange: PropTypes.func.isRequired,
};
