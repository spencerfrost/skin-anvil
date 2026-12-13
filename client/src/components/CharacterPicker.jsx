import { X } from 'lucide-react';
import PropTypes from 'prop-types';
import { useLayoutEffect, useRef } from 'react';
import { characters } from '../constants/characters';
import SkinThumbnail from './SkinThumbnail';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

// Dialog for choosing a ready-made skin. Being a native modal dialog, the
// browser handles Escape, keeps focus inside, and restores it on close.
const CharacterPicker = ({ onPick, onClose }) => {
  const dialogRef = useRef(null);

  // A layout effect, because focus is only restored if the dialog closes before
  // React removes it
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events -- clicking the backdrop closes it; the keyboard has Escape
    <dialog
      ref={dialogRef}
      aria-label="Choose a character"
      className="m-auto w-full max-w-2xl bg-transparent p-2 backdrop:bg-black/70"
      onCancel={(e) => {
        e.preventDefault(); // the parent unmounts it
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>Choose a Character</CardTitle>
          <Button size="icon" aria-label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="p-2">
          <ul className="mc-scroll grid max-h-[75vh] grid-cols-2 gap-2 overflow-y-auto overscroll-contain sm:grid-cols-4">
            {characters.map(({ name, url }) => (
              <li key={name}>
                <button
                  type="button"
                  className="flex w-full flex-col items-center gap-2 border-2 border-black bg-neutral-800 p-3 font-minecraft text-white hover:border-white hover:bg-neutral-700 focus-visible:border-white focus-visible:outline-none"
                  onClick={() => onPick(url)}
                >
                  <SkinThumbnail skinUrl={url} className="h-32 w-16" />
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </dialog>
  );
};

CharacterPicker.propTypes = {
  onPick: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default CharacterPicker;
