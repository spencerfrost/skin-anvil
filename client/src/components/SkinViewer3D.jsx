import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';
import * as skinview3d from 'skinview3d';
import { MODELS } from '../constants/skinFaces';
import { useSkinDownload } from '../hooks/useSkinDownload';
import { loadImage } from '../lib/loadImage';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const ARM_OPTIONS = [
  { model: MODELS.CLASSIC, label: 'Classic' },
  { model: MODELS.SLIM, label: 'Slim' },
];

const SkinViewer3D = ({ skinUrl, model, onModelChange, onEdit }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const handleDownload = useSkinDownload(skinUrl);

  // One viewer for the component's lifetime, so changing the skin keeps the
  // camera where the user left it.
  useEffect(() => {
    const container = containerRef.current;
    const getSize = () =>
      Math.max(Math.min(container.offsetWidth, container.offsetHeight), 1);

    const viewer = new skinview3d.SkinViewer({
      canvas: canvasRef.current,
      width: getSize(),
      height: getSize(),
    });
    viewerRef.current = viewer;
    viewer.animation = new skinview3d.WalkingAnimation();
    viewer.animation.speed = 0.6;
    viewer.camera.position.set(0, 0, 60);
    viewer.camera.lookAt(0, 0, 0);
    viewer.autoRotate = false;
    viewer.zoom = 0.9;
    viewer.globalLight.intensity = 2.8;
    viewer.cameraLight.intensity = 2;
    viewer.background = '#000000';

    const resizeObserver = new ResizeObserver(() =>
      viewer.setSize(getSize(), getSize())
    );
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      viewer.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadImage(skinUrl)
      .then((img) => {
        if (!cancelled) viewerRef.current.loadSkin(img, { model });
      })
      .catch((error) => console.error('Could not preview the skin:', error));
    return () => {
      cancelled = true;
    };
  }, [skinUrl, model]);

  return (
    <Card className="w-full h-full">
      <div className="flex h-full flex-col">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Interactive 3D Preview</CardTitle>
          {onEdit && (
            <Button size="sm" className="w-auto shrink-0" onClick={onEdit}>
              Paint / Edit
            </Button>
          )}
        </CardHeader>
        <CardContent className="relative min-h-0 flex-1 p-1 bg-black">
          {/* Sized without the canvas, which is sized to fit it: by width when
            stacked, by the neighbouring columns at lg */}
          <div
            ref={containerRef}
            className="relative w-full aspect-square max-h-[70vh] lg:aspect-auto lg:h-full lg:max-h-none"
          >
            <canvas
              ref={canvasRef}
              data-testid="skin-viewer-canvas"
              className="absolute inset-0 m-auto"
            />
          </div>
          {onModelChange && (
            <div
              className="absolute bottom-2 left-2 flex h-6 border-2 border-black divide-x-2 divide-black outline outline-1 outline-white/30"
              role="group"
              aria-label="Arm width"
            >
              {ARM_OPTIONS.map(({ model: option, label }) => (
                <button
                  key={option}
                  type="button"
                  title={`${label} arms`}
                  aria-pressed={model === option}
                  className={cn(
                    'flex items-center px-2 font-minecraft text-sm leading-none transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white',
                    model === option
                      ? 'bg-neutral-500 text-white'
                      : 'bg-neutral-800/70 text-white/60 hover:bg-neutral-700 hover:text-white'
                  )}
                  onClick={() => onModelChange(option)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <Button
            variant="success"
            size="sm"
            className="absolute bottom-2 right-2 w-auto"
            onClick={handleDownload}
          >
            Download
          </Button>
        </CardContent>
      </div>
    </Card>
  );
};

SkinViewer3D.propTypes = {
  skinUrl: PropTypes.string.isRequired,
  model: PropTypes.oneOf(Object.values(MODELS)),
  onModelChange: PropTypes.func,
  onEdit: PropTypes.func,
};

export default SkinViewer3D;
