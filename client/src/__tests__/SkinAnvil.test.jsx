// SkinAnvil.test.jsx
import { act, fireEvent, render, screen } from '@testing-library/react';
import { exampleSkins } from '../constants/exampleSkins';
import { skinParts } from '../constants/skinParts';
import SkinAnvil from '../pages/SkinAnvil';
import { mergeProject } from '../lib/mergeProject';

// Mock child components
vi.mock('../components/SkinUploader', () => ({
  default: ({ index, onUpload, onDelete }) => (
    <div data-testid={`skin-uploader-${index}`}>
      {index === 0 && <input aria-label="Search" />}
      <button onClick={() => onDelete(index)}>Delete Skin {index}</button>
      <button onClick={() => onUpload(index, `data:mock-skin-${index}`)}>
        Upload Skin
      </button>
    </div>
  ),
}));

vi.mock('../components/MergedSkinViewer', () => ({
  default: ({ skinUrl }) => (
    <div data-testid="merged-skin-viewer">{skinUrl}</div>
  ),
}));

// Mock the 3D viewer (jsdom has no ResizeObserver/WebGL); expose the URL as an
// attribute so getByText(mockUrl) still matches only the merged-skin-viewer mock
vi.mock('../components/SkinViewer3D', () => ({
  default: ({ skinUrl, onEdit }) => (
    <div data-testid="skin-viewer-3d" data-skinurl={skinUrl}>
      {onEdit && (
        <button data-testid="edit-skin-button" onClick={onEdit}>
          Paint / Edit
        </button>
      )}
    </div>
  ),
}));

// Mock the editor modal (pulls in skinview3d/three)
vi.mock('../components/SkinEditor/SkinEditorModal', () => ({
  default: ({ skin, onCommit, canUndo, onUndo, onClose }) => (
    <div data-testid="skin-editor-modal" data-skinurl={skin.url}>
      <button
        onClick={() =>
          onCommit({
            url: 'data:image/png;base64,edited-skin',
            pixels: [],
            parts: ['Head'],
            changedParts: ['Head'],
          })
        }
      >
        Stroke
      </button>
      <button disabled={!canUndo} onClick={onUndo}>
        Undo Stroke
      </button>
      <button onClick={onClose}>Done</button>
    </div>
  ),
}));

// Mock the merge so we can control its output, and image decoding (jsdom
// loads no images)
vi.mock('../lib/mergeProject', () => ({ mergeProject: vi.fn() }));
vi.mock('../lib/loadImage', () => ({ loadImage: async () => ({}) }));
vi.mock('../lib/skinPixels', () => ({ readSkinPixels: () => [] }));

// Clicks, then waits for any image decoding it started
const click = (element) =>
  act(async () => {
    fireEvent.click(element);
  });
const renderPage = async () => {
  let result;
  await act(async () => {
    result = render(<SkinAnvil />);
  });
  return result;
};

describe('SkinAnvil', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mergeProject.mockReturnValue({ url: null });
  });

  test('renders the component with initial state', async () => {
    await renderPage();

    expect(screen.getByTestId('skin-anvil')).toBeInTheDocument();
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.getByAltText('Skin Anvil')).toBeInTheDocument();

    expect(
      screen.getByText(
        'Add up to 4 skins, choose which body parts to use, and forge them into a new skin.'
      )
    ).toBeInTheDocument();
  });

  test('renders skin uploaders', async () => {
    await renderPage();

    const skinUploaders = screen.getAllByTestId(/skin-uploader-/);
    expect(skinUploaders).toHaveLength(4);
  });

  test('does not render the merged skin viewer without a merged texture', async () => {
    await renderPage();

    expect(screen.queryByTestId('merged-skin-viewer')).not.toBeInTheDocument();
  });

  test('shows the preview placeholder instead of the 3D viewer without a merged texture', async () => {
    await renderPage();

    expect(screen.getByTestId('skin-preview-placeholder')).toBeInTheDocument();
    expect(
      screen.getByText('Add a skin to get started, or see how it works first')
    ).toBeInTheDocument();
    expect(screen.queryByTestId('skin-viewer-3d')).not.toBeInTheDocument();
  });

  test('loads the example mix', async () => {
    await renderPage();
    await click(screen.getByText('Try an Example'));

    const [{ skins, selectedParts }] = mergeProject.mock.lastCall;
    expect(skins).toEqual(exampleSkins);
    expect(skins.every((s) => s.startsWith('data:image/png'))).toBe(true);
    expect(Object.keys(selectedParts).sort()).toEqual([...skinParts].sort());
  });

  test('offers the example only while no skins are loaded', async () => {
    await renderPage();
    await click(screen.getAllByText('Upload Skin')[2]);

    expect(screen.queryByText('Try an Example')).not.toBeInTheDocument();
    expect(
      screen.getByText('Select parts to preview your skin')
    ).toBeInTheDocument();
  });

  test('renders the merged skin viewer live once a texture exists', async () => {
    const mockUrl = 'data:image/png;base64,mock-merged-skin';
    mergeProject.mockReturnValue({ url: mockUrl });

    await renderPage();

    expect(screen.getByTestId('merged-skin-viewer')).toBeInTheDocument();
    expect(screen.getByText(mockUrl)).toBeInTheDocument();

    const viewer3d = screen.getByTestId('skin-viewer-3d');
    expect(viewer3d).toHaveAttribute('data-skinurl', mockUrl);
    expect(
      screen.queryByTestId('skin-preview-placeholder')
    ).not.toBeInTheDocument();
  });

  test('offers the paint/edit button only when a merged skin exists', async () => {
    await renderPage();
    expect(screen.queryByTestId('edit-skin-button')).not.toBeInTheDocument();

    mergeProject.mockReturnValue({
      url: 'data:image/png;base64,mock-merged-skin',
    });
    await renderPage();
    expect(screen.getByTestId('edit-skin-button')).toBeInTheDocument();
  });

  // Merge mock whose output names the painted Head, if any
  const mockMergeWithPaint = () =>
    mergeProject.mockImplementation(
      ({ skins, selectedParts, paint }, { withPaint = true } = {}) => {
        const source = skins[selectedParts.Head];
        if (!source) return { url: null };
        const painted = withPaint && paint[source]?.Head?.url;
        return { url: painted || `data:merged-${source}` };
      }
    );
  const previewUrl = () =>
    screen.getByTestId('skin-viewer-3d').getAttribute('data-skinurl');
  const paintHead = async () => {
    await click(screen.getByTestId('edit-skin-button'));
    await click(screen.getByText('Stroke'));
    await click(screen.getByText('Done'));
  };
  const upload = (index) => click(screen.getAllByText('Upload Skin')[index]);
  const ctrl = (key, options) =>
    fireEvent.keyDown(document.body, { key, ctrlKey: true, ...options });
  const editedUrl = 'data:image/png;base64,edited-skin';

  test('shows each stroke in both previews right away', async () => {
    mockMergeWithPaint();
    await renderPage();
    await upload(0);
    expect(screen.queryByTestId('skin-editor-modal')).not.toBeInTheDocument();

    await click(screen.getByTestId('edit-skin-button'));
    await click(screen.getByText('Stroke'));
    expect(previewUrl()).toBe(editedUrl);
    expect(screen.getByText(editedUrl)).toBeInTheDocument();
    await click(screen.getByText('Done'));
    expect(screen.queryByTestId('skin-editor-modal')).not.toBeInTheDocument();
    expect(previewUrl()).toBe(editedUrl);
  });

  test('the editor only undoes its own strokes; the page undoes them too', async () => {
    mockMergeWithPaint();
    await renderPage();
    await upload(0);
    await click(screen.getByTestId('edit-skin-button'));
    expect(screen.getByText('Undo Stroke')).toBeDisabled();
    await click(screen.getByText('Stroke'));
    await click(screen.getByText('Undo Stroke'));
    expect(previewUrl()).toBe('data:merged-data:mock-skin-0');
    expect(screen.getByText('Undo Stroke')).toBeDisabled();

    await click(screen.getByText('Stroke'));
    await click(screen.getByText('Done'));
    ctrl('z');
    expect(previewUrl()).toBe('data:merged-data:mock-skin-0');
    ctrl('z');
    expect(screen.queryByTestId('skin-viewer-3d')).not.toBeInTheDocument();
  });

  test('undoes replacing and deleting a painted skin without asking', async () => {
    mockMergeWithPaint();
    const confirmSpy = vi.spyOn(window, 'confirm');
    await renderPage();
    await upload(0);
    await paintHead();
    await upload(1);
    expect(previewUrl()).toBe(editedUrl);

    await click(screen.getByText('Delete Skin 0'));
    expect(screen.queryByTestId('skin-viewer-3d')).not.toBeInTheDocument();
    ctrl('z');
    expect(previewUrl()).toBe(editedUrl);
    ctrl('Z', { shiftKey: true });
    expect(screen.queryByTestId('skin-viewer-3d')).not.toBeInTheDocument();
    await click(screen.getByLabelText('Undo'));
    expect(previewUrl()).toBe(editedUrl);

    // The second skin, then the paint, which was a single step
    ctrl('z');
    ctrl('z');
    expect(previewUrl()).toBe('data:merged-data:mock-skin-0');
    ctrl('y');
    expect(previewUrl()).toBe(editedUrl);
    expect(confirmSpy).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  test('ignores undo shortcuts in text fields and behind the editor', async () => {
    mockMergeWithPaint();
    await renderPage();
    await upload(0);
    fireEvent.keyDown(screen.getByLabelText('Search'), {
      key: 'z',
      ctrlKey: true,
    });
    await click(screen.getByTestId('edit-skin-button'));
    ctrl('z');
    expect(previewUrl()).toBe('data:merged-data:mock-skin-0');
    await click(screen.getByText('Done'));
    ctrl('z');
    expect(screen.queryByTestId('skin-viewer-3d')).not.toBeInTheDocument();
  });

  test('restores skins and paint after a reload', async () => {
    mockMergeWithPaint();
    const { unmount } = await renderPage();
    await upload(0);
    await paintHead();
    unmount();

    await renderPage();
    expect(previewUrl()).toBe(editedUrl);
    expect(screen.queryByTestId('skin-editor-modal')).not.toBeInTheDocument();
  });

  test('displays error message when the merge fails', async () => {
    mergeProject.mockImplementation(() => {
      throw new Error('A skin image was not loaded');
    });

    await renderPage();

    expect(screen.getByText(/Error building merged skin/)).toBeInTheDocument();
  });
});
