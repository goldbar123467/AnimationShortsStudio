/** Wait for the bundled fonts (the caption font and Inter, the shorts' type), so the first frame drawn is in them. */
export async function fontsReady(): Promise<void> {
  try {
    await Promise.all(["20px 'Pixelify Sans'", "600 20px 'Pixelify Sans'", '700 20px Inter', '800 20px Inter', '900 20px Inter'].map((f) => document.fonts.load(f)));
  } catch {
    /* a system font then */
  }
}
