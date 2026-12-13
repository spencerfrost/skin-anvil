import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as skinview3d from 'skinview3d';
import {
  CanvasTexture,
  MOUSE,
  NearestFilter,
  Raycaster,
  TOUCH,
  Vector2,
} from 'three';
import mirrorIcon from '../../assets/optimized/mirror.png';
import { faceAtPixel } from '../../constants/skinFaces';
import { TEXTURE_SIZE, uvToTexel } from '../../lib/paintTools';
import PartVisibility, { BODY_PART_IDS } from './PartVisibility';
import { applyTapTool } from './tapTools';

// Fast drags are raycast at intermediate points at most this many screen
// pixels apart, so strokes follow the model's surface across box edges.
const SAMPLE_SPACING = 6;
const MAX_SAMPLES = 32;

// Interactive 3D viewport for the skin editor. Owns its own skinview3d
// viewer (static pose, no walking animation) whose texture is a live
// CanvasTexture showing the document canvas plus the brush preview. Left-drag paints via UV
// raycasting; right-drag (or Space + left-drag) orbits; wheel zooms.
const PaintViewport3D = ({ editor }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const textureRef = useRef(null);
  const displayCanvasRef = useRef(null);
  const raycasterRef = useRef(null);
  const paintingRef = useRef(false);
  const lastTexelRef = useRef(null);
  const lastPointRef = useRef(null);
  const spaceHeldRef = useRef(false);
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const [ready, setReady] = useState(false);

  // Raycasts a client-space point against the player model and returns the
  // hit texel on the active layer, or null.
  const raycastPoint = useCallback((clientX, clientY) => {
    const viewer = viewerRef.current;
    if (!viewer) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = raycasterRef.current;
    raycaster.setFromCamera(ndc, viewer.camera);
    // The raycaster ignores `visible`, so leave hidden parts out explicitly
    const { skin } = viewer.playerObject;
    const hits = raycaster.intersectObjects(
      BODY_PART_IDS.map((id) => skin[id]).filter((part) => part.visible),
      true
    );
    // The overlay material is DoubleSide, so the ray also reports the
    // interior back walls of the overlay boxes (raycasting ignores alpha).
    // Only accept faces pointing toward the camera so paint always lands on
    // the surface the user is looking at.
    const hit = hits.find((h) => {
      if (h.object.name !== editorRef.current.activeLayer || !h.uv || !h.face) {
        return false;
      }
      const worldNormal = h.face.normal
        .clone()
        .transformDirection(h.object.matrixWorld);
      return worldNormal.dot(raycaster.ray.direction) < 0;
    });
    return hit ? uvToTexel(hit.uv) : null;
  }, []);

  // Create the viewer once for the lifetime of the modal.
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const size = Math.max(
      Math.min(container.offsetWidth, container.offsetHeight),
      1
    );
    const viewer = new skinview3d.SkinViewer({
      canvas,
      width: size,
      height: size,
    });
    viewerRef.current = viewer;
    raycasterRef.current = new Raycaster();

    viewer.animation = null;
    viewer.autoRotate = false;
    viewer.camera.position.set(0, 0, 60);
    viewer.camera.lookAt(0, 0, 0);
    viewer.zoom = 0.9;
    viewer.globalLight.intensity = 2.8;
    viewer.cameraLight.intensity = 2;
    viewer.background = '#000000';

    // Synchronous when given a canvas. The arm width is the editor's call, so
    // the rendered model always matches its face map.
    viewer.loadSkin(editorRef.current.getDocumentCanvas(), {
      model: editorRef.current.model,
    });

    // Replace the viewer's internal texture copy with our display canvas,
    // mirroring skinview3d's own texture settings.
    const displayCanvas = document.createElement('canvas');
    displayCanvas.width = TEXTURE_SIZE;
    displayCanvas.height = TEXTURE_SIZE;
    displayCanvasRef.current = displayCanvas;
    const texture = new CanvasTexture(displayCanvas);
    texture.magFilter = NearestFilter;
    texture.minFilter = NearestFilter;
    viewer.playerObject.skin.map = texture;
    textureRef.current = texture;

    // Left button is reserved for painting; right-drag orbits, wheel zooms.
    viewer.controls.mouseButtons = {
      LEFT: -1,
      MIDDLE: MOUSE.DOLLY,
      RIGHT: MOUSE.ROTATE,
    };
    // One finger paints, two fingers orbit/zoom.
    viewer.controls.touches = { ONE: -1, TWO: TOUCH.DOLLY_ROTATE };

    const resizeObserver = new ResizeObserver(() => {
      const s = Math.max(
        Math.min(container.offsetWidth, container.offsetHeight),
        1
      );
      viewer.setSize(s, s);
    });
    resizeObserver.observe(container);

    const handleKeyDown = (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      // Don't hijack Space when typing in a form control
      if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT'].includes(e.target.tagName))
        return;
      e.preventDefault();
      spaceHeldRef.current = true;
      viewer.controls.mouseButtons.LEFT = MOUSE.ROTATE;
    };
    const handleKeyUp = (e) => {
      if (e.code !== 'Space') return;
      spaceHeldRef.current = false;
      viewer.controls.mouseButtons.LEFT = -1;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    setReady(true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      resizeObserver.disconnect();
      texture.dispose();
      viewer.dispose();
      viewerRef.current = null;
      textureRef.current = null;
      setReady(false);
    };
  }, []);

  // Refresh the GPU texture whenever the document (edits from either view,
  // undo/redo, init) or the brush preview changes.
  const { renderTo, version } = editor;
  useEffect(() => {
    if (!textureRef.current) return;
    renderTo(displayCanvasRef.current.getContext('2d'));
    textureRef.current.needsUpdate = true;
  }, [renderTo, version]);

  // Hide the overlay while painting the base layer so the brush lands on
  // what the user sees.
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !ready) return;
    viewer.playerObject.skin.setOuterLayerVisible(
      editor.activeLayer === 'outer'
    );
  }, [editor.activeLayer, ready]);

  const { hiddenParts } = editor.options;
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !ready) return;
    for (const id of BODY_PART_IDS) {
      viewer.playerObject.skin[id].visible = !hiddenParts.includes(id);
    }
  }, [hiddenParts, ready]);

  const handlePointerDown = useCallback(
    (e) => {
      if (e.button !== 0 || spaceHeldRef.current) return;
      const texel = raycastPoint(e.clientX, e.clientY);
      if (!texel) return;
      const ed = editorRef.current;
      e.currentTarget.setPointerCapture(e.pointerId);

      if (applyTapTool(ed, texel, e)) return;
      ed.setHover(null);
      paintingRef.current = true;
      lastTexelRef.current = texel;
      lastPointRef.current = { x: e.clientX, y: e.clientY };
      ed.beginStroke();
      ed.paintLine(texel.x, texel.y, texel.x, texel.y);
    },
    [raycastPoint]
  );

  // Extends the stroke to a texel. Lines are only drawn within a face: in the
  // unwrapped texture, a line between two faces can cross unrelated ones.
  const paintTo = useCallback((texel) => {
    const { model, paintLine } = editorRef.current;
    const last = lastTexelRef.current;
    lastTexelRef.current = texel;
    if (!texel || (last && last.x === texel.x && last.y === texel.y)) return;
    const sameFace =
      last &&
      faceAtPixel(last.x, last.y, model) ===
        faceAtPixel(texel.x, texel.y, model);
    const from = sameFace ? last : texel;
    paintLine(from.x, from.y, texel.x, texel.y);
  }, []);

  const handlePointerMove = useCallback(
    (e) => {
      if (!paintingRef.current) {
        // No preview while a button is held: that's an orbit
        const texel = e.buttons ? null : raycastPoint(e.clientX, e.clientY);
        editorRef.current.setHover(texel);
        return;
      }
      const start = lastPointRef.current;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const samples = Math.min(
        Math.max(Math.ceil(Math.hypot(dx, dy) / SAMPLE_SPACING), 1),
        MAX_SAMPLES
      );
      for (let i = 1; i <= samples; i++) {
        const t = i / samples;
        paintTo(raycastPoint(start.x + dx * t, start.y + dy * t));
      }
      lastPointRef.current = { x: e.clientX, y: e.clientY };
    },
    [paintTo, raycastPoint]
  );

  const endStroke = useCallback(() => {
    if (!paintingRef.current) return;
    paintingRef.current = false;
    lastTexelRef.current = null;
    lastPointRef.current = null;
    editorRef.current.commitStroke();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full items-center justify-center bg-black"
    >
      <canvas
        ref={canvasRef}
        data-testid="paint-viewport-canvas"
        className="max-h-full max-w-full cursor-crosshair"
        style={{ touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        onLostPointerCapture={endStroke}
        onPointerLeave={() => editorRef.current.setHover(null)}
        onContextMenu={(e) => e.preventDefault()}
      />
      {editor.options.mirror && (
        <img
          src={mirrorIcon}
          alt="Mirroring is on"
          title="Mirroring is on (M to turn off)"
          className="absolute left-2 top-2 h-8 w-8"
          style={{ imageRendering: 'pixelated' }}
        />
      )}
      <div className="absolute right-2 top-2">
        <PartVisibility
          hiddenParts={hiddenParts}
          onChange={(parts) => editor.updateOptions({ hiddenParts: parts })}
        />
      </div>
      <div className="pointer-events-none absolute bottom-2 left-2 hidden font-minecraft text-[10px] text-white/60 sm:block">
        <div>Left-drag to paint</div>
        <div>Right-drag to rotate</div>
        <div>Scroll to zoom</div>
      </div>
    </div>
  );
};

PaintViewport3D.propTypes = {
  editor: PropTypes.shape({
    getDocumentCanvas: PropTypes.func.isRequired,
    renderTo: PropTypes.func.isRequired,
    setHover: PropTypes.func.isRequired,
    model: PropTypes.string.isRequired,
    version: PropTypes.number.isRequired,
    activeLayer: PropTypes.string.isRequired,
    options: PropTypes.shape({
      hiddenParts: PropTypes.arrayOf(PropTypes.string).isRequired,
      mirror: PropTypes.bool.isRequired,
    }).isRequired,
    updateOptions: PropTypes.func.isRequired,
    tool: PropTypes.string.isRequired,
    beginStroke: PropTypes.func.isRequired,
    commitStroke: PropTypes.func.isRequired,
    paintLine: PropTypes.func.isRequired,
    fillAt: PropTypes.func.isRequired,
    pickColorAt: PropTypes.func.isRequired,
  }).isRequired,
};

export default PaintViewport3D;
