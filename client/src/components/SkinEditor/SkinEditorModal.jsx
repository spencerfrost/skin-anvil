import { X } from 'lucide-react';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MODELS } from '../../constants/skinFaces';
import { LAYERS } from '../../constants/skinLayers';
import {
  MAX_BRUSH_SIZE,
  TOOLS,
  useSkinEditor,
} from '../../hooks/useSkinEditor';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import EditorPanel from './EditorPanel';
import EditorToolbar from './EditorToolbar';
import PaintViewport3D from './PaintViewport3D';
import TextureCanvas2D from './TextureCanvas2D';

const DISCARD_MESSAGE = 'Discard your painted changes?';

const TOOL_KEYS = {
  b: TOOLS.PENCIL,
  e: TOOLS.ERASER,
  g: TOOLS.BUCKET,
  s: TOOLS.SHADE,
  t: TOOLS.STAMP,
  a: TOOLS.ADJUST,
  i: TOOLS.EYEDROPPER,
};

// Single-key shortcuts. Returns true if the key was handled.
const applyShortcut = (editor, key) => {
  const { tool, options, updateOptions } = editor;
  if (key === 's' && tool === TOOLS.SHADE) {
    updateOptions({
      shadeDirection:
        options.shadeDirection === 'darken' ? 'lighten' : 'darken',
    });
  } else if (TOOL_KEYS[key]) {
    editor.setTool(TOOL_KEYS[key]);
  } else if (key === 'm') {
    updateOptions({ mirror: !options.mirror });
  } else if (key === 'l') {
    editor.setActiveLayer(
      editor.activeLayer === LAYERS.INNER ? LAYERS.OUTER : LAYERS.INNER
    );
  } else if (key === '[') {
    updateOptions({ brushSize: Math.max(options.brushSize - 1, 1) });
  } else if (key === ']') {
    updateOptions({
      brushSize: Math.min(options.brushSize + 1, MAX_BRUSH_SIZE),
    });
  } else {
    return false;
  }
  return true;
};

// Near-fullscreen paint editor. Initializes its document canvas from
// `skinUrl`, lets the user paint in 3D and 2D, and returns the edited PNG
// data URL via onSave, along with the parts that differ from `originalUrl` (the
// skin without paint). Unsaved work is reported through onDraftChange (null
// when there is none) and can be handed back as `draftUrl`. `model` is the arm
// width of the skin.
const SkinEditorModal = ({
  skinUrl,
  originalUrl,
  draftUrl,
  model,
  onSave,
  onCancel,
  onDraftChange,
}) => {
  const editor = useSkinEditor();
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const containerRef = useRef(null);
  const previousFocusRef = useRef(null);
  const editorRef = useRef(editor);
  editorRef.current = editor;

  const {
    initFromUrl,
    isDirty,
    canUndo,
    revision,
    undo,
    redo,
    toDataURL,
    getChangedParts,
  } = editor;

  useEffect(() => {
    let cancelled = false;
    initFromUrl(skinUrl, { originalUrl, draftUrl, model })
      .then(() => !cancelled && setStatus('ready'))
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
    };
    // The editor snapshots its URLs on open; later merges don't re-init it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initFromUrl]);

  // Autosave after every stroke, undo, and redo
  useEffect(() => {
    if (status === 'ready') onDraftChange(canUndo ? toDataURL() : null);
  }, [status, revision, canUndo, toDataURL, onDraftChange]);

  const handleCancel = useCallback(() => {
    if (isDirty && !window.confirm(DISCARD_MESSAGE)) return;
    onCancel();
  }, [isDirty, onCancel]);

  const handleSave = useCallback(() => {
    onSave(toDataURL(), getChangedParts());
  }, [onSave, toDataURL, getChangedParts]);

  // Escape to cancel, Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y for history, plus the
  // single-key tool shortcuts.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key === 'Alt') {
        // Alt+click picks colors; stop the browser focusing its menu bar
        e.preventDefault();
      } else if (
        !(e.ctrlKey || e.metaKey || e.altKey || e.repeat) &&
        // Changing tools mid-stroke would mix two tools in one undo step
        !editorRef.current.isStrokeActive() &&
        applyShortcut(editorRef.current, e.key.toLowerCase())
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCancel, undo, redo]);

  // Minimal focus management: move focus into the dialog on open, restore on
  // close, and keep Tab cycling within it.
  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    containerRef.current?.focus();
    return () => previousFocusRef.current?.focus?.();
  }, []);

  const handleTabTrap = useCallback((e) => {
    if (e.key !== 'Tab') return;
    const focusable = containerRef.current?.querySelectorAll(
      'button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])'
    );
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }, []);

  // After a mouse click on a button or slider, hand focus back to the dialog
  // so Space orbits the model instead of pressing that control again. Keyboard
  // activation (detail 0) keeps its focus.
  const releaseFocus = useCallback((e) => {
    if (e.detail > 0 && e.target.closest('button, input[type="range"]')) {
      containerRef.current?.focus();
    }
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-6"
      data-testid="skin-editor-modal"
    >
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- focus management (tab trap, releasing mouse focus), a standard modal pattern */}
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Skin paint editor"
        tabIndex={-1}
        className="h-full w-full outline-none"
        onKeyDown={handleTabTrap}
        onClick={releaseFocus}
      >
        <Card className="h-full w-full">
          <div className="flex h-full flex-col">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2">
                Paint / Edit Skin
                <span
                  className="border border-yellow-700 bg-yellow-400 px-1.5 py-0.5 font-minecraft text-[10px] uppercase leading-none text-yellow-900"
                  title="The skin editor is a work in progress — expect rough edges"
                >
                  Beta
                </span>
              </CardTitle>
              <Button
                size="icon"
                title="Close editor"
                aria-label="Close editor"
                onClick={handleCancel}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>

            {status === 'ready' && (
              <EditorToolbar editor={editor} onSave={handleSave} />
            )}

            <CardContent className="min-h-0 flex-1 p-2">
              {status === 'loading' && (
                <p className="flex h-full items-center justify-center font-minecraft text-white/70">
                  Loading skin…
                </p>
              )}
              {status === 'error' && (
                <p className="flex h-full items-center justify-center font-minecraft text-red-400">
                  Failed to load the skin into the editor.
                </p>
              )}
              {status === 'ready' && (
                <div className="flex h-full min-h-0 flex-col gap-2 overflow-auto lg:grid lg:grid-cols-[224px_minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-visible">
                  <div className="max-h-[35vh] shrink-0 overflow-y-auto lg:max-h-none">
                    <EditorPanel editor={editor} />
                  </div>
                  <div className="h-[300px] shrink-0 lg:h-auto lg:min-h-0">
                    <PaintViewport3D editor={editor} />
                  </div>
                  <div className="flex shrink-0 items-center justify-center lg:min-h-0 lg:overflow-auto">
                    <TextureCanvas2D editor={editor} />
                  </div>
                </div>
              )}
            </CardContent>
          </div>
        </Card>
      </div>
    </div>
  );
};

SkinEditorModal.propTypes = {
  skinUrl: PropTypes.string.isRequired,
  originalUrl: PropTypes.string.isRequired,
  draftUrl: PropTypes.string,
  model: PropTypes.oneOf(Object.values(MODELS)),
  onSave: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  onDraftChange: PropTypes.func.isRequired,
};

export default SkinEditorModal;
