import { Eye } from 'lucide-react';
import PropTypes from 'prop-types';
import { cn } from '../../lib/utils';

// Ids are skinview3d's SkinObject property names. Laid out as seen from the
// front, so the character's right arm is on the left. Cells are 4px per texel.
const BODY_PARTS = [
  { id: 'head', label: 'head', className: 'left-4 top-0 h-8 w-8' },
  { id: 'rightArm', label: 'right arm', className: 'left-0 top-8 h-12 w-4' },
  { id: 'body', label: 'body', className: 'left-4 top-8 h-12 w-8' },
  { id: 'leftArm', label: 'left arm', className: 'left-12 top-8 h-12 w-4' },
  { id: 'rightLeg', label: 'right leg', className: 'left-4 top-20 h-12 w-4' },
  { id: 'leftLeg', label: 'left leg', className: 'left-8 top-20 h-12 w-4' },
];
export const BODY_PART_IDS = BODY_PARTS.map(({ id }) => id);

// Mannequin that shows or hides body parts in the 3D view, to reach surfaces
// such as inner arms and legs. Shift+click isolates a part.
const PartVisibility = ({ hiddenParts, onChange }) => {
  const handleClick = (id, isolate) => {
    if (isolate) onChange(BODY_PART_IDS.filter((other) => other !== id));
    else if (hiddenParts.includes(id))
      onChange(hiddenParts.filter((other) => other !== id));
    else onChange([...hiddenParts, id]);
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="relative h-32 w-16"
        role="group"
        aria-label="Visible body parts"
      >
        {BODY_PARTS.map(({ id, label, className }) => {
          const isVisible = !hiddenParts.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-label={`Show ${label}`}
              aria-pressed={isVisible}
              title={`${isVisible ? 'Hide' : 'Show'} ${label} (Shift+click to show only this)`}
              onClick={(e) => handleClick(id, e.shiftKey)}
              className={cn(
                'absolute border border-black hover:bg-yellow-200',
                isVisible ? 'bg-input-hover' : 'bg-white/10',
                className
              )}
            />
          );
        })}
      </div>
      {hiddenParts.length > 0 && (
        <button
          type="button"
          onClick={() => onChange([])}
          className="flex items-center gap-1 text-xs text-white hover:text-text-white-hover"
        >
          <Eye className="h-3 w-3" />
          Show all
        </button>
      )}
    </div>
  );
};

PartVisibility.propTypes = {
  hiddenParts: PropTypes.arrayOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired,
};

export default PartVisibility;
