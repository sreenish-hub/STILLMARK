import React, { useState } from 'react';
import { Camera, MapPin, ShieldAlert, List, Grid } from 'lucide-react';
import { StudioPageHeader } from '../../components/common/StudioUI';
import { PhotoUploadZone } from '../../components/upload/PhotoUploadZone';
import { formatCameraDisplay } from '../../services/exif/exifService';
import { formatFileSize } from '../../services/image/imageLoader';
import type { LoadedPhoto } from '../../types';

interface InspectorPageProps {
  photo: LoadedPhoto | null;
  isProcessingUpload: boolean;
  uploadError: string | null;
  onFileSelected: (file: File) => void;
  onOpenInEditor: () => void;
}

export const InspectorPage: React.FC<InspectorPageProps> = ({
  photo,
  isProcessingUpload,
  uploadError,
  onFileSelected,
  onOpenInEditor,
}) => {
  const [viewMode, setViewMode] = useState<'simple' | 'detailed'>('simple');
  const [revealGps, setRevealGps] = useState(false);

  const exif = photo?.exif;
  const cameraDisplay = exif ? formatCameraDisplay(exif) : null;

  const simpleCards = exif
    ? [
        { label: 'Camera', value: cameraDisplay },
        { label: 'Lens', value: exif.lensModel },
        { label: 'Lens Make', value: exif.lensMake },
        { label: 'Aperture', value: exif.aperture },
        { label: 'Shutter Speed', value: exif.shutterSpeed },
        { label: 'ISO', value: exif.iso ? exif.iso.replace(/^ISO\s+/i, '') : null },
        { label: 'Focal Length', value: exif.focalLength },
        { label: '35mm Equiv.', value: exif.focalLength35mm },
        { label: 'Exposure Comp', value: exif.exposureCompensation },
        { label: 'White Balance', value: exif.whiteBalance },
        { label: 'Date Taken', value: exif.dateTaken },
        {
          label: 'Dimensions',
          value:
            exif.width && exif.height
              ? `${exif.width} × ${exif.height} px`
              : `${photo.naturalWidth} × ${photo.naturalHeight} px`,
        },
      ]
    : [];

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <StudioPageHeader
          eyebrow="LOCAL METADATA"
          title="EXIF Inspector"
          description="Inspect embedded camera, lens, and exposure metadata locally in your browser."
          actions={
            photo ? (
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-md border border-[#E6E3DC] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('simple')}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                      viewMode === 'simple' ? 'bg-[#8C9C7B] text-white' : 'text-[#777772]'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5" />
                    Simple
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('detailed')}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                      viewMode === 'detailed' ? 'bg-[#8C9C7B] text-white' : 'text-[#777772]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    Detailed
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onOpenInEditor}
                  className="min-h-[40px] px-3.5 py-2 rounded-md bg-[#8C9C7B] text-white text-xs font-medium hover:bg-[#7A8A6A]"
                >
                  Frame Photo
                </button>
              </div>
            ) : undefined
          }
        />

        <PhotoUploadZone
          currentPhoto={photo}
          compact={Boolean(photo)}
          isProcessing={isProcessingUpload}
          error={uploadError}
          onFileSelected={onFileSelected}
        />

        {photo && exif && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Image Preview */}
            <div className="lg:col-span-4 bg-white border border-[#E6E3DC] rounded-lg p-4 space-y-3 self-start">
              <div className="aspect-[4/3] stillmark-stage-bg border border-[#E6E3DC] rounded overflow-hidden flex items-center justify-center">
                <img
                  src={photo.objectUrl}
                  alt={photo.name}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div className="text-xs space-y-1 font-mono">
                <p className="font-sans font-medium text-[#202020] truncate">{photo.name}</p>
                <p className="text-[#777772]">
                  {photo.naturalWidth} × {photo.naturalHeight} px · {formatFileSize(photo.size)}
                </p>
                <p className="text-[#777772] uppercase">{photo.mimeType}</p>
              </div>
            </div>

            {/* Metadata Display */}
            <div className="lg:col-span-8 space-y-4">
              {!exif.hasExif && (
                <div className="bg-white border border-[#E6E3DC] rounded-lg p-6 text-center space-y-2">
                  <Camera className="w-6 h-6 text-[#777772] mx-auto" />
                  <p className="text-sm font-medium text-[#202020]">
                    No camera metadata found for this image.
                  </p>
                  <p className="text-xs text-[#777772]">
                    Social downloads, screenshots, or stripped exports often remove EXIF headers. You can still enter custom details in the Photo Editor.
                  </p>
                </div>
              )}

              {viewMode === 'simple' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {simpleCards.map((item) => (
                    <div
                      key={item.label}
                      className="bg-white border border-[#E6E3DC] rounded-lg p-3.5"
                    >
                      <span className="block text-[11px] uppercase tracking-wider text-[#777772]">
                        {item.label}
                      </span>
                      <span
                        className={`block mt-1 font-mono text-xs font-medium ${
                          item.value ? 'text-[#202020]' : 'text-[#777772]/60'
                        }`}
                      >
                        {item.value ?? 'Unavailable'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white border border-[#E6E3DC] rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[#E6E3DC] bg-[#FAF9F6] text-xs font-medium text-[#202020]">
                    All Extracted EXIF Tags ({Object.keys(exif.rawTags).length})
                  </div>
                  {Object.keys(exif.rawTags).length === 0 ? (
                    <p className="p-6 text-xs text-[#777772] text-center">
                      No raw EXIF tags were found in this file.
                    </p>
                  ) : (
                    <div className="max-h-96 overflow-y-auto divide-y divide-[#E6E3DC]">
                      {Object.entries(exif.rawTags).map(([tag, val]) => (
                        <div
                          key={tag}
                          className="px-4 py-2 flex items-center justify-between gap-4 text-xs font-mono"
                        >
                          <span className="text-[#777772]">{tag}</span>
                          <span className="text-[#202020] text-right truncate max-w-[60%]">
                            {String(val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* GPS Privacy Section */}
              {exif.gps && (
                <div className="bg-white border border-[#E6E3DC] rounded-lg p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#202020]">
                      <MapPin className="w-4 h-4 text-[#8C9C7B]" />
                      <span>Embedded GPS Coordinates Detected</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevealGps((v) => !v)}
                      className="px-3 py-1 rounded border border-[#E6E3DC] text-xs font-medium hover:bg-[#F5F3EE]"
                    >
                      {revealGps ? 'Hide Coordinates' : 'Reveal Coordinates'}
                    </button>
                  </div>
                  <div className="flex items-start gap-2 text-[11px] text-[#777772]">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D6B99A]" />
                    <span>
                      Coordinates are never sent to external servers or automatically added to exported frames.
                    </span>
                  </div>
                  {revealGps && (
                    <div className="p-2.5 rounded bg-[#F5F3EE] font-mono text-xs text-[#202020]">
                      Latitude: {exif.gps.latitude.toFixed(6)}° · Longitude:{' '}
                      {exif.gps.longitude.toFixed(6)}°
                      {exif.gps.altitude !== null ? ` · Altitude: ${exif.gps.altitude} m` : ''}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
