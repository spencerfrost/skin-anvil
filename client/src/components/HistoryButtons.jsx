import { Redo2, Undo2 } from 'lucide-react';
import PropTypes from 'prop-types';
import { Button } from './ui/button';
import { Tooltip } from './ui/tooltip';

const HistoryButtons = ({ canUndo, canRedo, onUndo, onRedo }) => (
  <>
    <Tooltip label="Undo" shortcut="Ctrl+Z">
      <Button
        size="icon-lg"
        className="disabled:opacity-60"
        aria-label="Undo"
        disabled={!canUndo}
        onClick={onUndo}
      >
        <Undo2 className="h-4 w-4" />
      </Button>
    </Tooltip>
    <Tooltip label="Redo" shortcut="Ctrl+Shift+Z">
      <Button
        size="icon-lg"
        className="disabled:opacity-60"
        aria-label="Redo"
        disabled={!canRedo}
        onClick={onRedo}
      >
        <Redo2 className="h-4 w-4" />
      </Button>
    </Tooltip>
  </>
);

HistoryButtons.propTypes = {
  canUndo: PropTypes.bool.isRequired,
  canRedo: PropTypes.bool.isRequired,
  onUndo: PropTypes.func.isRequired,
  onRedo: PropTypes.func.isRequired,
};

export default HistoryButtons;
