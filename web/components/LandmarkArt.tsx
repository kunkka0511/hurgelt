import { landmarkArt, type Landmark } from "@/lib/landmarks";

/** Алдартай барилгын 3D зураг (lib/landmarks дотор геометрээр зурсан) */
export default function LandmarkArt({ id, ...rest }: { id: Landmark["id"] } & React.SVGProps<SVGSVGElement>) {
  const { viewBox, body } = landmarkArt(id);
  return <svg viewBox={viewBox} aria-hidden {...rest} dangerouslySetInnerHTML={{ __html: body }} />;
}
