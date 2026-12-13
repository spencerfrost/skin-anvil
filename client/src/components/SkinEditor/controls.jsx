import PropTypes from 'prop-types';

export const SELECTED = 'ring-2 ring-yellow-300';

export const Section = ({ title, children }) => (
  <section aria-label={title}>
    <h4 className="mb-1 text-sm text-shadow-minecraft">{title}</h4>
    {children}
  </section>
);

Section.propTypes = {
  title: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

export const Slider = ({
  label,
  value,
  min = 0,
  max = 100,
  unit = '%',
  onChange,
}) => (
  <label className="block text-sm text-shadow-minecraft">
    <span className="flex justify-between">
      <span>{label}</span>
      <span>
        {value}
        {unit}
      </span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      aria-label={label}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full cursor-pointer accent-yellow-300"
    />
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
