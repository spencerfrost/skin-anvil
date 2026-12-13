import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SkinEditorModal from '../components/SkinEditor/SkinEditorModal';
import { useSkinEditor } from '../hooks/useSkinEditor';

// The 3D viewport pulls in skinview3d/three (WebGL) and the 2D canvas needs
// real canvas contexts — both are exercised by their own tests.
vi.mock('../components/SkinEditor/PaintViewport3D', () => ({
  default: () => <div data-testid="paint-viewport-3d" />,
}));
vi.mock('../components/SkinEditor/TextureCanvas2D', () => ({
  default: () => <div data-testid="texture-canvas-2d" />,
}));

const mockEditor = {
  getDocumentCanvas: vi.fn(),
  version: 0,
  tool: 'pencil',
  setTool: vi.fn(),
  colorHex: '#3b82f6',
  setColorHex: vi.fn(),
  activeLayer: 'inner',
  setActiveLayer: vi.fn(),
  options: {
    brushSize: 1,
    mirror: false,
    texture: 'flat',
    textureSeed: 1,
    contrast: 40,
    hueShift: 50,
    shadeDirection: 'darken',
    shadeStrength: 8,
    fillTolerance: 10,
    fillMode: 'area',
    keepShading: false,
    stamp: 'eyes',
    hiddenParts: [],
  },
  updateOptions: vi.fn(),
  isEraserBlocked: false,
  recentColors: [],
  skinColors: [],
  isStrokeActive: vi.fn(() => false),
  paintLine: vi.fn(),
  fillAt: vi.fn(),
  pickColorAt: vi.fn(),
  beginStroke: vi.fn(),
  commitStroke: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
  canUndo: false,
  canRedo: false,
  hasPaint: false,
  resetPaint: vi.fn(),
};

vi.mock('../hooks/useSkinEditor', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    useSkinEditor: vi.fn(() => mockEditor),
  };
});

const renderModal = () => {
  const skin = { pixels: new Uint8ClampedArray(64 * 64 * 4), model: 'slim' };
  const props = {
    skin,
    original: skin,
    onCommit: vi.fn(),
    canUndo: false,
    canRedo: false,
    onUndo: vi.fn(),
    onRedo: vi.fn(),
  };
  const onClose = vi.fn();
  render(<SkinEditorModal {...props} onClose={onClose} />);
  return { props, onClose };
};

describe('SkinEditorModal', () => {
  beforeEach(() => {
    useSkinEditor.mockImplementation(() => mockEditor);
    mockEditor.isStrokeActive.mockReturnValue(false);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('hands the project to the editor and renders both views', () => {
    const { props } = renderModal();
    expect(useSkinEditor).toHaveBeenCalledWith(props);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('paint-viewport-3d')).toBeInTheDocument();
    expect(screen.getByTestId('texture-canvas-2d')).toBeInTheDocument();
  });

  it.each([
    ['Done', () => fireEvent.click(screen.getByText('Done'))],
    ['the X', () => fireEvent.click(screen.getByLabelText('Close editor'))],
    ['Escape', () => fireEvent.keyDown(window, { key: 'Escape' })],
  ])('closes with %s, finishing any stroke first', (_, close) => {
    const { onClose } = renderModal();
    close();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockEditor.commitStroke).toHaveBeenCalledBefore(onClose);
  });

  it('routes Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y to undo/redo', () => {
    renderModal();
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(mockEditor.undo).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(mockEditor.redo).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(mockEditor.redo).toHaveBeenCalledTimes(2);
  });

  it('routes single-key shortcuts, except during a stroke', () => {
    renderModal();
    fireEvent.keyDown(window, { key: 'g' });
    expect(mockEditor.setTool).toHaveBeenLastCalledWith('bucket');
    fireEvent.keyDown(window, { key: 'm' });
    expect(mockEditor.updateOptions).toHaveBeenLastCalledWith({ mirror: true });
    fireEvent.keyDown(window, { key: ']' });
    expect(mockEditor.updateOptions).toHaveBeenLastCalledWith({ brushSize: 2 });
    fireEvent.keyDown(window, { key: 'l' });
    expect(mockEditor.setActiveLayer).toHaveBeenLastCalledWith('outer');

    mockEditor.isStrokeActive.mockReturnValueOnce(true);
    fireEvent.keyDown(window, { key: 'b' });
    expect(mockEditor.setTool).toHaveBeenCalledTimes(1);
  });

  it('returns focus to the dialog after a mouse click on a tool', () => {
    renderModal();
    const button = screen.getByLabelText('Shade');
    button.focus();
    fireEvent.click(button, { detail: 0 }); // keyboard activation
    expect(button).toHaveFocus();
    fireEvent.click(button, { detail: 1 });
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('offers named base colors', () => {
    renderModal();
    fireEvent.click(screen.getByLabelText('Use color Red'));
    expect(mockEditor.setColorHex).toHaveBeenLastCalledWith('#b02e26');
  });
});
