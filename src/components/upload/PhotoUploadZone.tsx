import React, { useRef, useState } from 'react';
import { Upload, Image as ImageIcon, ShieldCheck, AlertCircle, RefreshCw, X } from 'lucide-react';
import { formatFileSize } from '../../services/image/imageLoader';
import type { LoadedPhoto } from '../../types';

interface PhotoUploadZoneProps {
  currentPhoto: LoadedPhoto | null;
  isProcessing: boolean;
  error: string | null;
  onFileSelected: (file: File) => void;
  onRemovePhoto?: () => void;
  compact?: boolean;
}

export const PhotoUploadZone: React.FC<PhotoUploadZoneProps> = ({
  currentPhoto,
  isProcessing,
  error,
  onFileSelected,
  onRemovePhoto,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelected(files[0]);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {currentPhoto && compact ? (
        <div className="bg-white border border-[#E6E3DC] rounded-lg p-3 flex items-center gap-3">
          <img
            src={currentPhoto.objectUrl}
            alt={currentPhoto.name}
            className="w-12 h-12 rounded object-cover border border-[#E6E3DC] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#202020] truncate">{currentPhoto.name}</p>
            <p className="text-[11px] font-mono text-[#777772]">
              {currentPhoto.naturalWidth}×{currentPhoto.naturalHeight} · {formatFileSize(currentPhoto.size)}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              title="Replace photograph"
              className="p-1.5 rounded text-[#777772] hover:text-[#202020] hover:bg-[#F5F3EE] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            {onRemovePhoto && (
              <button
                type="button"
                onClick={onRemovePhoto}
                title="Remove photograph"
                className="p-1.5 rounded text-[#777772] hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => !isProcessing && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`group relative cursor-pointer rounded-lg border border-dashed transition-colors ${
            compact ? 'p-5' : 'p-8 sm:p-10'
          } ${
            isDragging
              ? 'border-[#8C9C7B] bg-[#8C9C7B]/10'
              : 'border-[#D8D4CB] bg-white hover:border-[#8C9C7B] hover:bg-[#FAF9F6]'
          }`}
        >
          <div className="flex flex-col items-center text-center">
            <div className="w-11 h-11 rounded-full bg-[#F5F3EE] border border-[#E6E3DC] flex items-center justify-center mb-3 group-hover:border-[#8C9C7B] transition-colors">
              {isProcessing ? (
                <RefreshCw className="w-5 h-5 text-[#8C9C7B] animate-spin" />
              ) : (
                <Upload className="w-5 h-5 text-[#202020]" />
              )}
            </div>
            <p className="text-sm font-medium text-[#202020]">
              {isProcessing ? 'Processing photograph & reading EXIF...' : 'Drop a photograph here, or browse'}
            </p>
            <p className="text-xs text-[#777772] mt-1">
              Supports JPG, JPEG, PNG, and WebP up to 50 MB
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#252622] text-white text-xs font-medium hover:bg-[#202020] transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Browse Files
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-start gap-2 text-[11px] text-[#777772] px-1">
        <ShieldCheck className="w-3.5 h-3.5 text-[#8C9C7B] shrink-0 mt-0.5" />
        <span>
          Your photographs stay on your device. EXIF extraction and image composition happen locally in your browser.
        </span>
      </div>
    </div>
  );
};
