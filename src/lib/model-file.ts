// Downloads the first 3D model alongside the 3D code instead of after it. A preload link would do
// the same, but Safari ignores it for models and downloads the file a second time.
const files = new Map<string, Promise<string>>();

/** Starts the download. If it fails, the 3D code tries the normal address itself. */
export function fetchModelEarly(model: string) {
  if (files.has(model)) return;
  files.set(
    model,
    fetch(model)
      .then((response) => {
        if (!response.ok) throw new Error(`${model} answered ${response.status}`);
        return response.blob();
      })
      .then((blob) => URL.createObjectURL(blob))
      .catch(() => model),
  );
}

/** The downloaded file, or undefined for a model that was not fetched early. */
export const earlyModelFile = (model: string) => files.get(model);
