import PropTypes from 'prop-types';
import {
  INNER_LAYER_PARTS,
  LAYERS,
  OUTER_LAYER_PARTS,
} from '../../constants/skinLayers';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Section, SELECTED, Slider } from './controls';

const COLOR_SLIDERS = [
  { name: 'hue', label: 'Hue', min: -180, max: 180, unit: '°' },
  { name: 'saturation', label: 'Saturation', min: -100 },
  { name: 'brightness', label: 'Brightness', min: -100 },
  { name: 'contrast', label: 'Contrast', min: -100 },
];

const SHADING_SLIDERS = [
  { name: 'light', label: 'Light from above' },
  { name: 'edges', label: 'Darker edges' },
];

// Options of the Adjust tool: color changes and shading for whole parts.
const AdjustPanel = ({ editor }) => {
  const { activeLayer, adjustPart, setAdjustPart, adjustments, adjust } =
    editor;
  const parts =
    activeLayer === LAYERS.INNER ? INNER_LAYER_PARTS : OUTER_LAYER_PARTS;

  const renderSliders = (sliders) => (
    <div className="flex flex-col gap-1">
      {sliders.map(({ name, ...slider }) => (
        <Slider
          key={name}
          {...slider}
          value={adjustments[name]}
          onChange={(value) => adjust({ [name]: value })}
        />
      ))}
    </div>
  );

  return (
    <>
      <Section title="Part">
        <div className="grid grid-cols-2 gap-1">
          {[null, ...parts].map((part) => (
            <Button
              key={part ?? 'all'}
              title={part ? 'Or click it on the skin' : 'The whole layer'}
              aria-pressed={adjustPart === part}
              className={cn(
                'h-7 w-auto px-1 text-sm',
                adjustPart === part && SELECTED
              )}
              onClick={() => adjustPart !== part && setAdjustPart(part)}
            >
              {part ?? 'All'}
            </Button>
          ))}
        </div>
      </Section>

      <Section title="Match Colors To">
        <select
          aria-label="Match colors to"
          value={adjustments.matchPart ?? ''}
          onChange={(e) => adjust({ matchPart: e.target.value || null })}
          className="h-8 w-full cursor-pointer border-2 border-black bg-neutral-700 px-1 text-sm text-white"
        >
          <option value="">Nothing</option>
          {[...INNER_LAYER_PARTS, ...OUTER_LAYER_PARTS]
            .filter((part) => part !== adjustPart)
            .map((part) => (
              <option key={part} value={part}>
                {part}
              </option>
            ))}
        </select>
        {adjustments.matchPart && (
          <div className="mt-2">
            <p className="mb-1 text-xs text-shadow-minecraft">
              Similar colors move together, like two skin tones. Unrelated
              colors stay as they are.
            </p>
            <Slider
              label="Strength"
              value={adjustments.matchStrength}
              onChange={(matchStrength) => adjust({ matchStrength })}
            />
          </div>
        )}
      </Section>

      <Section title="Color">{renderSliders(COLOR_SLIDERS)}</Section>
      <Section title="Shading">{renderSliders(SHADING_SLIDERS)}</Section>
    </>
  );
};

AdjustPanel.propTypes = {
  editor: PropTypes.shape({
    activeLayer: PropTypes.oneOf(Object.values(LAYERS)).isRequired,
    adjustPart: PropTypes.string,
    setAdjustPart: PropTypes.func.isRequired,
    adjustments: PropTypes.shape({
      matchPart: PropTypes.string,
      matchStrength: PropTypes.number.isRequired,
    }).isRequired,
    adjust: PropTypes.func.isRequired,
  }).isRequired,
};

export default AdjustPanel;
