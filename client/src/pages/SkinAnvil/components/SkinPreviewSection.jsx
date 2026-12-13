import PropTypes from 'prop-types';
import React from 'react';
import SkinViewer3D from '../../../components/SkinViewer3D';
import { Button } from '../../../components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card';

// `onLoadExample` is only given while no skins are loaded, so the example never
// replaces the user's own.
const SkinPreviewSection = ({
  skinUrl,
  model,
  onModelChange,
  onEdit,
  onLoadExample,
}) => (
  <div className="lg:col-span-1 order-1 lg:order-2">
    {skinUrl ? (
      <SkinViewer3D
        skinUrl={skinUrl}
        model={model}
        onModelChange={onModelChange}
        onEdit={onEdit}
      />
    ) : (
      <Card className="w-full h-full">
        <div className="flex h-full flex-col">
          <CardHeader>
            <CardTitle>Interactive 3D Preview</CardTitle>
          </CardHeader>
          <CardContent
            className="min-h-0 flex-1 p-1 bg-black"
            data-testid="skin-preview-placeholder"
          >
            <div className="w-full h-full flex flex-col items-center justify-center gap-4 py-6">
              <p className="font-minecraft text-white/70 text-center px-4">
                {onLoadExample
                  ? 'Add a skin to get started, or see how it works first'
                  : 'Select parts to preview your skin'}
              </p>
              {onLoadExample && (
                <Button
                  variant="success"
                  className="w-auto"
                  onClick={onLoadExample}
                >
                  Try an Example
                </Button>
              )}
            </div>
          </CardContent>
        </div>
      </Card>
    )}
  </div>
);

SkinPreviewSection.propTypes = {
  skinUrl: PropTypes.string,
  model: PropTypes.string,
  onModelChange: PropTypes.func,
  onEdit: PropTypes.func,
  onLoadExample: PropTypes.func,
};

export default React.memo(SkinPreviewSection);
