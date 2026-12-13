import { Upload } from 'lucide-react';
import PropTypes from 'prop-types';
import { useState } from 'react';

import CharacterPicker from './CharacterPicker';
import PartSelector from './PartSelector';

import searchIcon from '../assets/search.svg';
import { useToast } from '../hooks/useToast';
import { loadImage } from '../lib/loadImage';
import { getSkinScale, pixelsToUrl, readSkinPixels } from '../lib/skinPixels';
import { getServerOrigin } from '../lib/utils';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';

const SEARCH_ERROR = 'Error searching for skin. Please try again.';
const SEARCH_ERRORS = {
  400: 'Enter a valid username or UUID.',
  404: 'No player found with that name or UUID.',
  504: 'The skin service is taking too long. Please try again.',
};

const readAsDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () =>
      reject(new Error('Unable to read the selected file.'));
    reader.readAsDataURL(blob);
  });

const SkinUploader = ({
  index,
  skin,
  onUpload,
  onDelete,
  selectedParts,
  onPartSelection,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const serverOrigin = getServerOrigin();
  const showToast = useToast();

  // Stores the skin as a data URL in the standard 64x64 layout
  const addSkin = async (blob) => {
    const url = await readAsDataUrl(blob);
    const img = await loadImage(url);
    const scale = getSkinScale(img);
    const isStandard = img.width === 64 && img.height === 64;
    await onUpload(index, isStandard ? url : pixelsToUrl(readSkinPixels(img)));
    if (scale > 1) {
      showToast({
        title: 'HD Skin Resized',
        description: 'It was scaled down to 64x64, so some detail is lost.',
      });
    }
  };

  const handleSkinUpload = async (event) => {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    setError(null);
    try {
      await addSkin(file);
    } catch (error) {
      console.error('Error in handleSkinUpload:', error);
      setError(error.message);
    }
    input.value = ''; // so picking the same file again is noticed
  };

  const handleCharacterPick = async (url) => {
    setIsPickerOpen(false);
    setError(null);
    try {
      await onUpload(index, url);
    } catch (error) {
      console.error('Error in handleCharacterPick:', error);
      setError(error.message);
    }
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    const name = searchTerm.trim();
    if (!name) return;
    setError(null);
    try {
      const url = `${serverOrigin}/api/fetch-skin/${encodeURIComponent(name)}`;
      const response = await fetch(url);
      if (!response.ok) {
        setError(SEARCH_ERRORS[response.status] ?? SEARCH_ERROR);
        return;
      }
      await addSkin(await response.blob());
    } catch (error) {
      console.error('Error in handleSearch:', error);
      setError(SEARCH_ERROR);
    }
  };

  const handleDelete = () => {
    try {
      onDelete(index);
    } catch (error) {
      console.error('Error in handleDelete:', error);
    }
  };

  const handleSearchInputChange = (event) => {
    try {
      setSearchTerm(event.target.value);
      if (error) {
        setError(null);
      }
    } catch (error) {
      console.error('Error in handleSearchInputChange:', error);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Skin {index + 1}</CardTitle>
        {skin && (
          <Button
            onClick={handleDelete}
            aria-label="Delete skin"
            variant="danger"
            size="icon"
          >
            X
          </Button>
        )}
      </CardHeader>
      <CardContent className="p-2">
        <form onSubmit={handleSearch} className="mb-4">
          <div className="flex">
            <Input
              type="text"
              placeholder="Search by name or UUID..."
              value={searchTerm}
              onChange={handleSearchInputChange}
            />
            <Button
              type="submit"
              size="icon-lg"
              aria-label="Search skin"
              className="ml-2"
            >
              <img src={searchIcon} alt="" className="h-4 w-4" />
            </Button>
          </div>
          {/* Error message from fetchskin */}
          <div role="alert" className="mt-2 text-sm">
            {error && (
              <p className="border-2 border-black bg-red-900 px-2 py-1 text-white">
                {error}
              </p>
            )}
          </div>
        </form>
        {skin ? (
          <div className="flex items-center justify-center">
            <PartSelector
              skinUrl={skin}
              skinIndex={index}
              selectedParts={selectedParts}
              onPartSelection={onPartSelection}
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 h-32 minecraft-card-content">
            <label className="cursor-pointer flex flex-col items-center">
              <input
                type="file"
                accept="image/*"
                onChange={handleSkinUpload}
                className="hidden"
              />
              <Upload className="w-8 h-8 text-text-white mb-2" />
              <span className="font-minecraft text-text-white text-shadow-minecraft">
                Upload Skin
              </span>
            </label>
            <Button
              size="sm"
              className="w-auto"
              onClick={() => setIsPickerOpen(true)}
            >
              Choose a Character
            </Button>
            {isPickerOpen && (
              <CharacterPicker
                onPick={handleCharacterPick}
                onClose={() => setIsPickerOpen(false)}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

SkinUploader.propTypes = {
  index: PropTypes.number.isRequired,
  skin: PropTypes.string,
  onUpload: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  selectedParts: PropTypes.object.isRequired,
  onPartSelection: PropTypes.func.isRequired,
};

export default SkinUploader;
