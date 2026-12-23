/**
 * Photography used on the public site. All from Unsplash under the Unsplash
 * License (free for commercial use; credit is appreciated, not required).
 * Chosen to show work, not people: no faces, so nothing reads as our team or
 * our clients. Replace with real photos of the team and work when available.
 */
export const photos = {
  codeScreen: {
    src: "/images/code-screen.webp",
    alt: "Lines of source code on a dark editor screen",
    credit: "Markus Spiske",
    url: "https://unsplash.com/photos/cvBBO4PzWPg",
  },
  planningNotes: {
    src: "/images/planning-notes.webp",
    alt: "Sticky notes arranged on a whiteboard during planning",
    credit: "Akinyemi Gbadamosi",
    url: "https://unsplash.com/photos/OBOoohXBrD8",
  },
  analyticsLaptop: {
    src: "/images/analytics-laptop.webp",
    alt: "Laptop showing website analytics charts",
    credit: "Luke Chesser",
    url: "https://unsplash.com/photos/JKUTrJ4vK00",
  },
  deskNotebook: {
    src: "/images/desk-notebook.webp",
    alt: "Laptop, notebook and pencil on a white desk",
    credit: "Aliona Zahrai",
    url: "https://unsplash.com/photos/NKmOzkCZ1dg",
  },
  officeLounge: {
    src: "/images/office-lounge.webp",
    alt: "A bright, modern office with a lounge area",
    credit: "Aalo Lens",
    url: "https://unsplash.com/photos/QVVHV24DA_o",
  },
} as const;

export type PhotoName = keyof typeof photos;

/** The photo for each practice page. */
export const practicePhotos: Record<"development" | "growth-sales" | "marketing", PhotoName> = {
  development: "codeScreen",
  "growth-sales": "planningNotes",
  marketing: "analyticsLaptop",
};
