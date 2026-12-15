const LEGACY_PROJECT_IMAGES: Record<string, string> = {
  "/images/project-tower.jpg": "/images/project-tower.svg",
  "/images/project-bridge.jpg": "/images/project-bridge.svg",
  "/images/project-complex.jpg": "/images/project-complex.svg",
  "/images/project-hospital.jpg": "/images/project-hospital.svg",
};

export function projectImageSrc(imageUrl: string | null | undefined): string {
  if (!imageUrl) return "/images/project-tower.svg";
  return LEGACY_PROJECT_IMAGES[imageUrl] ?? imageUrl;
}
