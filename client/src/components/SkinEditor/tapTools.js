import { faceAtPixel } from '../../constants/skinFaces';
import { TOOLS } from '../../hooks/useSkinEditor';

// Handles presses that act once rather than starting a stroke: bucket, stamp,
// eyedropper, choosing the part to adjust, and Alt+press to pick a color with any tool. Returns true when
// the press was consumed.
export const applyTapTool = (editor, { x, y }, event) => {
  if (event.altKey || editor.tool === TOOLS.EYEDROPPER) {
    editor.pickColorAt(x, y, {
      keepTool: editor.tool !== TOOLS.EYEDROPPER,
    });
    return true;
  }
  if (editor.tool === TOOLS.ADJUST) {
    const face = faceAtPixel(x, y, editor.model);
    if (face?.layer === editor.activeLayer && face.part !== editor.adjustPart) {
      editor.setAdjustPart(face.part);
    }
    return true;
  }
  if (editor.tool === TOOLS.BUCKET || editor.tool === TOOLS.STAMP) {
    editor.beginStroke();
    editor.fillAt(x, y);
    editor.commitStroke();
    return true;
  }
  return false;
};
