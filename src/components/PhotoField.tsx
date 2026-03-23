import { useRef, useState } from "react";
import { Camera, X, Compass } from "lucide-react";

interface Props {
  value: string;
  onUpload: (base64: string, fileName: string) => void;
  uploading: boolean;
  label: string;
  helpText?: string;
  error?: string;
  required?: boolean;
  showAngleGuide?: boolean;
  previousPhoto?: string;
  previousAngleNote?: string;
}

export default function PhotoField({
  value, onUpload, uploading, label, helpText, error, required,
  showAngleGuide, previousPhoto, previousAngleNote,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string>("");

  const readAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  };

  const convertHeicIfNeeded = async (file: File): Promise<File> => {
    const isHeic = /image\/hei(c|f)/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
    if (!isHeic) return file;

    try {
      const mod = await import("heic2any");
      const heic2any = (mod.default || mod) as unknown as (args: {
        blob: Blob;
        toType: string;
        quality: number;
      }) => Promise<Blob | Blob[]>;

      const converted = await heic2any({
        blob: file,
        toType: "image/jpeg",
        quality: 0.85,
      });

      const blob = Array.isArray(converted) ? converted[0] : converted;
      if (!blob) return file;

      const normalizedName = file.name.replace(/\.(heic|heif)$/i, ".jpg");
      return new File([blob], normalizedName || `photo_${Date.now()}.jpg`, { type: "image/jpeg" });
    } catch (err) {
      console.error("HEIC conversion failed:", err);
      return file;
    }
  };

  const compressImage = async (file: File): Promise<string> => {
    const preparedFile = await convertHeicIfNeeded(file);
    const sourceDataUrl = await readAsDataUrl(preparedFile);
    if (!sourceDataUrl) return "";

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 640;
        const MAX_HEIGHT = 640;

        let w = img.width;
        let h = img.height;

        if (w > MAX_WIDTH) {
          h = (h * MAX_WIDTH) / w;
          w = MAX_WIDTH;
        }
        if (h > MAX_HEIGHT) {
          w = (w * MAX_HEIGHT) / h;
          h = MAX_HEIGHT;
        }

        canvas.width = Math.max(1, Math.round(w));
        canvas.height = Math.max(1, Math.round(h));

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve("");
          return;
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let quality = 0.4;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        const MAX_DATA_URL_LENGTH = 220_000;

        while (dataUrl.length > MAX_DATA_URL_LENGTH && quality > 0.18) {
          quality -= 0.05;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        resolve(dataUrl);
      };

      img.onerror = () => resolve("");
      img.src = sourceDataUrl;
    });
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError("");

    const compressed = await compressImage(file);
    if (!compressed) {
      setPhotoError("This photo format is not supported on your phone. Please retake and try again.");
      return;
    }

    setPreview(compressed);
    const uploadFileName = file.name.replace(/\.(heic|heif)$/i, ".jpg");
    onUpload(compressed, uploadFileName);
  };

  const clearPhoto = () => {
    setPreview(null);
    setPhotoError("");
    onUpload("", "");
    if (inputRef.current) inputRef.current.value = "";
  };

  const activeError = photoError || error;

  return (
    <div className="mb-4">
      <label className="block text-sm font-semibold text-foreground mb-1">
        {label}
        {required && <span className="text-accent ml-1">*</span>}
      </label>
      {helpText && <p className="text-xs text-muted-foreground mb-2">{helpText}</p>}

      {/* Angle guidance overlay */}
      {showAngleGuide && (
        <div className="mb-3 p-3 rounded-lg bg-info/10 border border-info/30 text-sm">
          <div className="flex items-center gap-2 font-semibold text-info mb-1">
            <Compass size={16} /> Photo Angle Guide
          </div>
          <ul className="text-xs text-foreground space-y-1 ml-5 list-disc">
            <li>Stand in the same place as before</li>
            <li>Keep tree at center of frame</li>
            <li>Take photo from same angle</li>
          </ul>
          {previousAngleNote && (
            <p className="mt-2 text-xs font-medium text-info">
              Previous angle: {previousAngleNote}
            </p>
          )}
        </div>
      )}

      {/* Previous photo reference for follow-up */}
      {previousPhoto && (
        <div className="mb-3">
          <p className="text-xs font-semibold text-muted-foreground mb-1">Original planting photo (match this angle):</p>
          <img src={previousPhoto} alt="Original" className="w-full max-h-40 object-cover rounded-lg border opacity-80" />
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
        capture="environment"
        className="hidden"
        onChange={handleFile}
      />

      {!preview && !value ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full py-6 border-2 border-dashed border-muted-foreground/30 rounded-lg flex flex-col items-center gap-2 text-muted-foreground hover:border-primary hover:text-primary transition-colors"
          disabled={uploading}
        >
          <Camera size={32} />
          <span className="text-sm font-medium">
            {uploading ? "Uploading..." : "Tap to take or select photo"}
          </span>
        </button>
      ) : (
        <div className="relative">
          <img src={preview || value} alt="Tree photo" className="w-full max-h-64 object-cover rounded-lg border" />
          <button
            type="button"
            onClick={clearPhoto}
            className="absolute top-2 right-2 bg-destructive text-destructive-foreground rounded-full p-1.5 shadow-lg"
          >
            <X size={16} />
          </button>
          {uploading && (
            <div className="absolute inset-0 bg-foreground/30 rounded-lg flex items-center justify-center">
              <div className="bg-card px-4 py-2 rounded-lg text-sm font-medium">Uploading...</div>
            </div>
          )}
        </div>
      )}
      {activeError && <p className="validation-error">{activeError}</p>}
    </div>
  );
}
