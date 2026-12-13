import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';
import * as skinview3d from 'skinview3d';
import { MODELS } from '../constants/skinFaces';
import { loadImage } from '../lib/loadImage';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const ARM_BUTTONS = [
  { model: MODELS.CLASSIC, label: 'Classic' },
  { model: MODELS.SLIM, label: 'Slim' },
];

const SkinViewer3D = ({ skinUrl, model, onModelChange, onEdit }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const viewerRef = useRef(null);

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
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle>Interactive 3D Preview</CardTitle>
        {onEdit && (
          <Button size="sm" className="w-auto" onClick={onEdit}>
            Paint / Edit
          </Button>
        )}
      </CardHeader>
      <CardContent className="relative p-1 bg-black h-[calc(100%-2.5rem)]">
        <div
          ref={containerRef}
          className="w-full h-full flex items-center justify-center"
        >
          <canvas
            ref={canvasRef}
            data-testid="skin-viewer-canvas"
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
            }}
          />
        </div>
        {onModelChange && (
          <div
            className="absolute bottom-2 left-2 flex items-center gap-1"
            role="group"
            aria-label="Arm width"
          >
            {ARM_BUTTONS.map(({ model: option, label }) => (
              <Button
                key={option}
                size="sm"
                title={`${label} arms`}
                aria-pressed={model === option}
                className={cn(
                  'w-auto',
                  model === option && 'ring-2 ring-yellow-300'
                )}
                onClick={() => onModelChange(option)}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
      </CardContent>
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
