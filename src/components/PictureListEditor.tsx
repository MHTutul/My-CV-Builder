import { useRef, useState } from 'react';
import { makeId } from '../data';
import type { SectionPicture } from '../types';
import { resizeImageToDataUrl } from '../utils';

/** Add, caption, reorder and remove the pictures of a Pictures section. */
export function PictureListEditor({
  pictures,
  onChange,
}: {
  pictures: SectionPicture[];
  onChange: (pictures: SectionPicture[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= pictures.length) return;
    const next = [...pictures];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  return (
    <div className="picture-list-editor">
      {pictures.map((picture, index) => (
        <div className="picture-list-item" key={picture.id}>
          <img src={picture.dataUrl} alt="" />
          <input
            className="text-input"
            placeholder="Caption (optional)"
            value={picture.caption}
            aria-label={`Caption for picture ${index + 1}`}
            onChange={(event) =>
              onChange(
                pictures.map((item) =>
                  item.id === picture.id ? { ...item, caption: event.target.value } : item,
                ),
              )
            }
          />
          <div className="picture-list-actions">
            <button type="button" title="Move up" onClick={() => move(index, -1)} disabled={index === 0}>
              ↑
            </button>
            <button
              type="button"
              title="Move down"
              onClick={() => move(index, 1)}
              disabled={index === pictures.length - 1}
            >
              ↓
            </button>
            <button
              type="button"
              title="Remove picture"
              onClick={() => onChange(pictures.filter((item) => item.id !== picture.id))}
            >
              ✕
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="add-entry-button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? 'Adding pictures…' : '+ Add pictures'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="visually-hidden"
        onChange={async (event) => {
          const files = Array.from(event.target.files || []).filter((file) => file.type.startsWith('image/'));
          event.target.value = '';
          if (!files.length) return;
          setBusy(true);
          try {
            const added = await Promise.all(
              files.map(async (file) => ({
                id: makeId(),
                dataUrl: await resizeImageToDataUrl(file, 900),
                caption: '',
              })),
            );
            onChange([...pictures, ...added]);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
