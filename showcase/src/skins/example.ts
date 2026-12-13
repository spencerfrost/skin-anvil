import { useEffect, useState } from "react";
import { continueRender, delayRender, cancelRender } from "remotion";
import { exampleParts, exampleSkins } from "../../../client/src/constants/exampleSkins";
import { Part } from "./layout";
import { Pixels, SIZE, merge } from "./pixels";

const loadPixels = async (url: string): Promise<Pixels> => {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, SIZE, SIZE).data;
};

/** The app's own "Try an Example" mix, or null until its skins have loaded. */
export const useExampleSkin = (): Pixels | null => {
  const [pixels, setPixels] = useState<Pixels | null>(null);
  const [handle] = useState(() => delayRender("Loading the example skins"));
  useEffect(() => {
    Promise.all((exampleSkins as string[]).map(loadPixels))
      .then((skins) => {
        setPixels(merge(skins, exampleParts as Record<Part, number>));
        continueRender(handle);
      })
      .catch(cancelRender);
  }, [handle]);
  return pixels;
};
