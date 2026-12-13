import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as skinview3d from 'skinview3d';
import SkinViewer3D from '../components/SkinViewer3D';
import { loadImage } from '../lib/loadImage';

vi.mock('../lib/loadImage', () => ({ loadImage: vi.fn() }));
vi.mock('skinview3d', () => ({
  SkinViewer: vi.fn(),
  WalkingAnimation: vi.fn(),
}));

describe('SkinViewer3D', () => {
  let viewer;

  beforeEach(() => {
    window.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
    viewer = {
      camera: { position: { set: vi.fn() }, lookAt: vi.fn() },
      globalLight: {},
      cameraLight: {},
      loadSkin: vi.fn(),
      setSize: vi.fn(),
      dispose: vi.fn(),
    };
    // a regular function, because the component calls it with `new`
    skinview3d.SkinViewer.mockImplementation(function () {
      return viewer;
    });
    loadImage.mockImplementation(async (url) => url);
  });

  test('keeps one viewer (and its camera) when the skin changes', async () => {
    const { rerender, unmount } = render(
      <SkinViewer3D skinUrl="data:a" model="default" />
    );
    await waitFor(() =>
      expect(viewer.loadSkin).toHaveBeenLastCalledWith('data:a', {
        model: 'default',
      })
    );

    rerender(<SkinViewer3D skinUrl="data:b" model="slim" />);
    await waitFor(() =>
      expect(viewer.loadSkin).toHaveBeenLastCalledWith('data:b', {
        model: 'slim',
      })
    );
    expect(skinview3d.SkinViewer).toHaveBeenCalledTimes(1);
    expect(viewer.camera.position.set).toHaveBeenCalledTimes(1);
    expect(viewer.dispose).not.toHaveBeenCalled();

    unmount();
    expect(viewer.dispose).toHaveBeenCalledTimes(1);
  });

  test('ignores a skin that finishes loading after a newer one', async () => {
    let finishFirst;
    loadImage.mockImplementationOnce(
      () => new Promise((resolve) => (finishFirst = resolve))
    );
    const { rerender } = render(<SkinViewer3D skinUrl="data:a" />);
    rerender(<SkinViewer3D skinUrl="data:b" />);
    await waitFor(() => expect(viewer.loadSkin).toHaveBeenCalledTimes(1));
    finishFirst('data:a');
    await Promise.resolve();
    expect(viewer.loadSkin).toHaveBeenCalledTimes(1);
  });

  test('shows and changes the arm width', () => {
    const onModelChange = vi.fn();
    render(
      <SkinViewer3D
        skinUrl="data:a"
        model="default"
        onModelChange={onModelChange}
      />
    );
    expect(screen.getByRole('button', { name: 'Classic' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Slim' }));
    expect(onModelChange).toHaveBeenCalledWith('slim');
  });

  test('downloads the skin it shows', () => {
    let link;
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function () {
        link = this;
      });
    render(<SkinViewer3D skinUrl="data:a" />);
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(link.href).toBe('data:a');
    expect(link.download).toMatch(/^skin-anvil-\d+\.png$/);
    click.mockRestore();
  });
});
