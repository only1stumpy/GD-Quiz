import Image, { type ImageProps } from "next/image";

type Props = Omit<ImageProps, "src" | "unoptimized" | "quality"> & {
    video: string;
    size?: "mqdefault" | "hqdefault";
};

/**
 * YouTube already serves these thumbnails pre-sized and compressed, so they skip Vercel
 * Image Optimization: passing them through only spends its quota (402 once it runs out).
 * Other images keep the optimizer.
 */
export function YouTubeThumb({ video, size = "hqdefault", ...props }: Props) {
    return <Image {...props} src={`https://img.youtube.com/vi/${video}/${size}.jpg`} unoptimized />;
}
