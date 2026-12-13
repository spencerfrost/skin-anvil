import { FlipHorizontal2, Redo2, RotateCcw, Undo2 } from 'lucide-react';
import PropTypes from 'prop-types';
import { LAYERS } from '../../constants/skinLayers';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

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

      <Button
        size="icon-lg"
        title="Mirror painting left to right (M)"
        aria-label="Mirror"
        aria-pressed={options.mirror}
        className={cn(options.mirror && 'ring-2 ring-yellow-300')}
        onClick={() => editor.updateOptions({ mirror: !options.mirror })}
      >
        <FlipHorizontal2 className="h-4 w-4" />
      </Button>

      <div
        className="flex items-center gap-1"
        role="group"
        aria-label="History"
      >
        <Button
          size="icon-lg"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          disabled={!editor.canUndo}
          onClick={editor.undo}
        >
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button
          size="icon-lg"
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          disabled={!editor.canRedo}
          onClick={editor.redo}
        >
          <Redo2 className="h-4 w-4" />
        </Button>
        <Button
          size="icon-lg"
          title="Remove all paint (can be undone)"
          aria-label="Remove all paint"
          disabled={!editor.hasPaint}
          onClick={editor.resetPaint}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>

      <Button size="sm" className="w-auto" onClick={onSave}>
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
