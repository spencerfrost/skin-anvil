import { useCallback, useEffect, useState } from 'react';
import { exampleParts, exampleSkins } from '../constants/exampleSkins';
import { skinParts } from '../constants/skinParts';
import { loadSession } from '../lib/sessionStore';

export const useSkinManagement = () => {
  const [skins, setSkins] = useState(() => loadSession().skins);
  const [selectedParts, setSelectedParts] = useState(
    () => loadSession().selectedParts
  );

  // Arm width picked by the user; null lets the source skins decide
  const [armModel, setArmModel] = useState(() => loadSession().armModel);

  const handleSkinUpload = useCallback((index, skin) => {
    setSkins((prevSkins) => {
      const newSkins = [...prevSkins];
      newSkins[index] = skin;
      return newSkins;
    });

    // Fill in parts that have no skin yet, keeping the choices already made
    setSelectedParts((prevParts) =>
      Object.fromEntries(
        skinParts.map((part) => [part, prevParts[part] ?? index])
      )
    );
  }, []);

  const handleSkinDelete = useCallback(
    (index) => {
      setSkins((prevSkins) => {
        const newSkins = [...prevSkins];
        newSkins[index] = null;
        return newSkins;
      });

      const isLastSkin = skins.every((skin, i) => i === index || skin === null);
      if (isLastSkin) setArmModel(null);

      setSelectedParts((prevParts) => {
        if (isLastSkin) {
          return {};
        } else {
          const updatedParts = { ...prevParts };
          Object.keys(updatedParts).forEach((part) => {
            if (updatedParts[part] === index) {
              updatedParts[part] = null;
            }
          });
          return updatedParts;
        }
      });
    },
    [skins]
  );

  // Replaces everything with the example skins, already mixed
  const loadExample = useCallback(() => {
    setSkins(exampleSkins);
    setSelectedParts(exampleParts);
    setArmModel(null);
  }, []);

  const handlePartSelection = useCallback((part, skinIndex) => {
    setSelectedParts((prevParts) => ({
      ...prevParts,
      [part]: skinIndex,
    }));
  }, []);

  useEffect(() => {
    if (
      skins.some((skin) => skin !== null) &&
      Object.keys(selectedParts).length === 0
    ) {
      const firstSkinIndex = skins.findIndex((skin) => skin !== null);
      const newSelectedParts = {};
      skinParts.forEach((part) => {
        newSelectedParts[part] = firstSkinIndex;
      });
      setSelectedParts(newSelectedParts);
    }
  }, [skins, selectedParts]);

  return {
    skins,
    selectedParts,
    armModel,
    setArmModel,
    handleSkinUpload,
    handleSkinDelete,
    handlePartSelection,
    loadExample,
  };
};
