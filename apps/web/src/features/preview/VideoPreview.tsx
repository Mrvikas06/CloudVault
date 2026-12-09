interface VideoPreviewProps {
  src: string;
  title: string;
}

export function VideoPreview({ src, title }: VideoPreviewProps) {
  return (
    <video
      src={src}
      controls
      preload="metadata"
      aria-label={title}
      className="max-h-[62vh] w-full rounded-md bg-black"
    >
      Your browser does not support HTML5 video playback.
    </video>
  );
}
