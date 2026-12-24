import type { ReceiptPhoto } from "./types";
import {
  ProtectedImage,
  openProtectedFile,
} from "../../components/ProtectedImage";

/** Galeria compacta de fotos de um item de recebimento. */
export default function ReceiptPhotoGallery({
  title,
  photos,
  emptyLabel,
}: {
  title: string;
  photos: ReceiptPhoto[];
  emptyLabel?: string;
}) {
  const validPhotos = (photos ?? []).filter((photo) => photo?.url);

  if (validPhotos.length === 0) {
    if (!emptyLabel) return null;
    return (
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
          {title}
        </p>
        <p className="text-xs text-gray-400">{emptyLabel}</p>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
        {title} ({validPhotos.length})
      </p>
      <div className="flex flex-wrap gap-2">
        {validPhotos.map((photo) => {
          if (!photo.url) return null;
          return (
            <button
              key={photo.id}
              type="button"
              onClick={() =>
                void openProtectedFile(photo.url).catch(() => undefined)
              }
              className="block overflow-hidden rounded-lg ring-1 ring-gray-300 transition hover:ring-blue-500 dark:ring-gray-600"
            >
              <ProtectedImage
                path={photo.url}
                alt={`Foto ${photo.photo_type}`}
                className="h-20 w-20 object-cover"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
