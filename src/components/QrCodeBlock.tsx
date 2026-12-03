import { useEffect, useState } from 'react';

export function QrCodeBlock({ value }: { value: string }) {
  const [source, setSource] = useState('');
  useEffect(() => {
    let cancelled = false;
    import('qrcode')
      .then((module) => module.default.toDataURL(value, { width: 220, margin: 1, errorCorrectionLevel: 'M' }))
      .then((url) => {
        if (!cancelled) setSource(url);
      })
      .catch(() => {
        if (!cancelled) setSource('');
      });
    return () => {
      cancelled = true;
    };
  }, [value]);
  return source ? (
    <img className="qr-code-image" src={source} alt={`QR code for ${value}`} />
  ) : (
    <span className="qr-code-fallback">
      QR
      <br />
      {value}
    </span>
  );
}
