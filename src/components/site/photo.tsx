import Image from "next/image";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { photos, type PhotoName } from "@/content/photos";

/**
 * A site photograph in a fixed-ratio frame, cropped to fill it. next/image
 * serves sizes for the screen, so the 2000px sources never reach phones whole.
 */
export function Photo({
  name,
  ratio = 16 / 10,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
}: {
  name: PhotoName;
  ratio?: number;
  sizes?: string;
  priority?: boolean;
}) {
  const photo = photos[name];
  return (
    <AspectRatio ratio={ratio} fit="cover">
      <Image
        src={photo.src}
        alt={photo.alt}
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover"
      />
    </AspectRatio>
  );
}
