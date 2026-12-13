import PropTypes from 'prop-types';
import { useSkinDownload } from '../hooks/useSkinDownload';
import SkinTexture2D from './SkinTexture2D';

const MergedSkinViewer = ({ skinUrl }) => {
  const handleDownload = useSkinDownload(skinUrl);

  return (
    <div className="mt-4">
      <div className="lg:w-1/2 lg:mx-auto">
        <SkinTexture2D skinUrl={skinUrl} onDownload={handleDownload} />
      </div>
    </div>
  );
};

MergedSkinViewer.propTypes = {
  skinUrl: PropTypes.string.isRequired,
};

export default MergedSkinViewer;
