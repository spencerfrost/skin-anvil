// SkinAnvil.test.jsx
import { fireEvent, render, screen } from '@testing-library/react';
import { exampleSkins } from '../constants/exampleSkins';
import { skinParts } from '../constants/skinParts';
import SkinAnvil from '../pages/SkinAnvil';
import { useMergedSkinTexture } from '../hooks/useMergedSkinTexture';
import { loadDraft, saveDraft } from '../lib/sessionStore';

// Mock child components
vi.mock('../components/SkinUploader', () => ({
  default: ({ index, onUpload }) => (
    <div data-testid={`skin-uploader-${index}`}>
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

// Mock the editor modal (pulls in skinview3d/three); expose save/cancel hooks
vi.mock('../components/SkinEditor/SkinEditorModal', () => ({
  default: ({ skinUrl, draftUrl, onSave, onCancel }) => (
    <div
      data-testid="skin-editor-modal"
      data-skinurl={skinUrl}
      data-drafturl={draftUrl}
    >
      <button
        data-testid="editor-save"
        onClick={() => onSave('data:image/png;base64,edited-skin', ['Head'])}
      >
        Save Changes
      </button>
      <button data-testid="editor-cancel" onClick={onCancel}>
        Cancel
      </button>
    </div>
  ),
}));

// Mock the live merge hook so we can control its output
vi.mock('../hooks/useMergedSkinTexture', () => ({
  useMergedSkinTexture: vi.fn(),
}));

describe('SkinAnvil', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useMergedSkinTexture.mockReturnValue({ mergedSkinUrl: null, error: null });
  });

  test('renders the component with initial state', () => {
    render(<SkinAnvil />);

    expect(screen.getByTestId('skin-anvil')).toBeInTheDocument();
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.getByAltText('Skin Anvil')).toBeInTheDocument();

    expect(
      screen.getByText(
        'Add up to 4 skins, choose which body parts to use, and forge them into a new skin.'
      )
    ).toBeInTheDocument();
  });

  test('renders skin uploaders', () => {
    render(<SkinAnvil />);

    const skinUploaders = screen.getAllByTestId(/skin-uploader-/);
    expect(skinUploaders).toHaveLength(4);
  });

  test('does not render the merged skin viewer without a merged texture', () => {
    render(<SkinAnvil />);

    expect(screen.queryByTestId('merged-skin-viewer')).not.toBeInTheDocument();
  });

  test('shows the preview placeholder instead of the 3D viewer without a merged texture', () => {
    render(<SkinAnvil />);

    expect(screen.getByTestId('skin-preview-placeholder')).toBeInTheDocument();
    expect(
      screen.getByText('Add a skin to get started, or see how it works first')
    ).toBeInTheDocument();
    expect(screen.queryByTestId('skin-viewer-3d')).not.toBeInTheDocument();
  });

  test('loads the example mix', () => {
    render(<SkinAnvil />);
    fireEvent.click(screen.getByText('Try an Example'));

    const [skins, parts] = useMergedSkinTexture.mock.lastCall;
    expect(skins).toEqual(exampleSkins);
    expect(skins.every((s) => s.startsWith('data:image/png'))).toBe(true);
    expect(Object.keys(parts).sort()).toEqual([...skinParts].sort());
  });

  test('offers the example only while no skins are loaded', () => {
    render(<SkinAnvil />);
    fireEvent.click(screen.getAllByText('Upload Skin')[2]);

    expect(screen.queryByText('Try an Example')).not.toBeInTheDocument();
    expect(
      screen.getByText('Select parts to preview your skin')
    ).toBeInTheDocument();
  });

  test('renders the merged skin viewer live once a texture exists', () => {
    const mockUrl = 'data:image/png;base64,mock-merged-skin';
    useMergedSkinTexture.mockReturnValue({
      mergedSkinUrl: mockUrl,
      error: null,
    });

    render(<SkinAnvil />);

    expect(screen.getByTestId('merged-skin-viewer')).toBeInTheDocument();
    expect(screen.getByText(mockUrl)).toBeInTheDocument();

    const viewer3d = screen.getByTestId('skin-viewer-3d');
    expect(viewer3d).toHaveAttribute('data-skinurl', mockUrl);
    expect(
      screen.queryByTestId('skin-preview-placeholder')
    ).not.toBeInTheDocument();
  });

  test('offers the paint/edit button only when a merged skin exists', () => {
    render(<SkinAnvil />);
    expect(screen.queryByTestId('edit-skin-button')).not.toBeInTheDocument();

    useMergedSkinTexture.mockReturnValue({
      mergedSkinUrl: 'data:image/png;base64,mock-merged-skin',
      error: null,
    });
    render(<SkinAnvil />);
    expect(screen.getByTestId('edit-skin-button')).toBeInTheDocument();
  });

  // Merge mock whose output names the painted Head, if any
  const mockMergeWithPaint = () =>
    useMergedSkinTexture.mockImplementation((skins, selectedParts, paint) => {
      const source = skins[selectedParts.Head];
      if (!source) return { mergedSkinUrl: null, error: null };
      return {
        mergedSkinUrl: paint?.[source]?.Head?.url ?? `data:merged-${source}`,
        error: null,
      };
    });
  const previewUrl = () =>
    screen.getByTestId('skin-viewer-3d').getAttribute('data-skinurl');
  const paintHead = () => {
    fireEvent.click(screen.getByTestId('edit-skin-button'));
    fireEvent.click(screen.getByTestId('editor-save'));
  };
  const upload = (index) =>
    fireEvent.click(screen.getAllByText('Upload Skin')[index]);
  const editedUrl = 'data:image/png;base64,edited-skin';

  test('opens the editor and routes saved edits into both previews', () => {
    mockMergeWithPaint();
    render(<SkinAnvil />);
    upload(0);
    expect(screen.queryByTestId('skin-editor-modal')).not.toBeInTheDocument();

    paintHead();
    expect(screen.queryByTestId('skin-editor-modal')).not.toBeInTheDocument();
    expect(previewUrl()).toBe(editedUrl);
    expect(screen.getByText(editedUrl)).toBeInTheDocument();
  });

  test('cancelling the editor keeps the merged skin untouched', () => {
    const mockUrl = 'data:image/png;base64,mock-merged-skin';
    useMergedSkinTexture.mockReturnValue({
      mergedSkinUrl: mockUrl,
      error: null,
    });

    render(<SkinAnvil />);
    fireEvent.click(screen.getByTestId('edit-skin-button'));
    fireEvent.click(screen.getByTestId('editor-cancel'));

    expect(screen.queryByTestId('skin-editor-modal')).not.toBeInTheDocument();
    expect(screen.getByTestId('skin-viewer-3d')).toHaveAttribute(
      'data-skinurl',
      mockUrl
    );
  });

  test('adding another skin keeps paint; replacing the painted one asks', () => {
    mockMergeWithPaint();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<SkinAnvil />);
    upload(0);
    paintHead();

    upload(1);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(previewUrl()).toBe(editedUrl);

    upload(0);
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(previewUrl()).toBe(editedUrl);

    confirmSpy.mockReturnValue(true);
    upload(0);
    expect(previewUrl()).toBe('data:merged-data:mock-skin-0');
    confirmSpy.mockRestore();
  });

  test('restores skins and paint after a reload', () => {
    mockMergeWithPaint();
    const { unmount } = render(<SkinAnvil />);
    upload(0);
    paintHead();
    unmount();

    render(<SkinAnvil />);
    expect(previewUrl()).toBe(editedUrl);
    expect(screen.queryByTestId('skin-editor-modal')).not.toBeInTheDocument();
  });

  test('reopens the editor on an unsaved draft, and drops stale ones', () => {
    mockMergeWithPaint();
    const { unmount } = render(<SkinAnvil />);
    upload(0);
    unmount();

    saveDraft({
      originalUrl: 'data:merged-data:mock-skin-0',
      dataUrl: 'data:draft',
    });
    const reloaded = render(<SkinAnvil />);
    expect(screen.getByTestId('skin-editor-modal')).toHaveAttribute(
      'data-drafturl',
      'data:draft'
    );
    fireEvent.click(screen.getByTestId('editor-cancel'));
    expect(loadDraft()).toBeNull();
    reloaded.unmount();

    saveDraft({ originalUrl: 'data:other', dataUrl: 'data:draft' });
    render(<SkinAnvil />);
    expect(screen.queryByTestId('skin-editor-modal')).not.toBeInTheDocument();
    expect(loadDraft()).toBeNull();
  });

  test('displays error message when the merge hook reports one', () => {
    useMergedSkinTexture.mockReturnValue({
      mergedSkinUrl: null,
      error: 'Error building merged skin: Failed to load skin image',
    });

    render(<SkinAnvil />);

    expect(screen.getByText(/Error building merged skin/)).toBeInTheDocument();
  });
});
