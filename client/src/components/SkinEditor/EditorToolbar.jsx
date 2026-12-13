import { FlipHorizontal2, Redo2, RotateCcw, Undo2 } from 'lucide-react';
import PropTypes from 'prop-types';
import { LAYERS } from '../../constants/skinLayers';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Tooltip } from '../ui/tooltip';

const LAYER_BUTTONS = [
  { layer: LAYERS.INNER, label: 'Base Layer' },
  { layer: LAYERS.OUTER, label: 'Overlay Layer' },
];

// Document-level controls; tools and brush options live in EditorPanel.
const EditorToolbar = ({ editor, onSave }) => {
  const { activeLayer, options } = editor;
  return (
    <div
      className="flex flex-wrap items-center gap-2 py-1"
      data-testid="editor-toolbar"
    >
      <div
        className="flex items-center gap-1"
        role="group"
        aria-label="Layer target"
      >
        {LAYER_BUTTONS.map(({ layer, label }) => (
          <Button
            key={layer}
            size="sm"
            title={`${label} (L to switch)`}
            aria-pressed={activeLayer === layer}
            className={cn(
              'w-auto',
              activeLayer === layer && 'ring-2 ring-yellow-300'
            )}
            onClick={() => editor.setActiveLayer(layer)}
          >
            {label}
          </Button>
        ))}
      </div>

      <Tooltip label="Mirror" detail="Paints both sides at once" shortcut="M">
        <Button
          size="icon-lg"
          aria-label="Mirror"
          aria-pressed={options.mirror}
          className={cn(options.mirror && 'ring-2 ring-yellow-300')}
          onClick={() => editor.updateOptions({ mirror: !options.mirror })}
        >
          <FlipHorizontal2 className="h-4 w-4" />
        </Button>
      </Tooltip>

      <div
        className="flex items-center gap-1"
        role="group"
        aria-label="History"
      >
        <Tooltip label="Undo" shortcut="Ctrl+Z">
          <Button
            size="icon-lg"
            aria-label="Undo"
            disabled={!editor.canUndo}
            onClick={editor.undo}
          >
            <Undo2 className="h-4 w-4" />
          </Button>
        </Tooltip>
        <Tooltip label="Redo" shortcut="Ctrl+Shift+Z">
          <Button
            size="icon-lg"
            aria-label="Redo"
            disabled={!editor.canRedo}
            onClick={editor.redo}
          >
            <Redo2 className="h-4 w-4" />
          </Button>
        </Tooltip>
        <Tooltip label="Remove all paint" detail="Can be undone">
          <Button
            size="icon-lg"
            aria-label="Remove all paint"
            disabled={!editor.hasPaint}
            onClick={editor.resetPaint}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </Tooltip>
      </div>

      <Button variant="success" size="sm" className="w-auto" onClick={onSave}>
        Save Changes
      </Button>
    </div>
  );
};

EditorToolbar.propTypes = {
  editor: PropTypes.shape({
    activeLayer: PropTypes.oneOf(Object.values(LAYERS)).isRequired,
    setActiveLayer: PropTypes.func.isRequired,
    options: PropTypes.shape({ mirror: PropTypes.bool.isRequired }).isRequired,
    updateOptions: PropTypes.func.isRequired,
    canUndo: PropTypes.bool.isRequired,
    canRedo: PropTypes.bool.isRequired,
    undo: PropTypes.func.isRequired,
    redo: PropTypes.func.isRequired,
    hasPaint: PropTypes.bool.isRequired,
    resetPaint: PropTypes.func.isRequired,
  }).isRequired,
  onSave: PropTypes.func.isRequired,
};

export default EditorToolbar;
