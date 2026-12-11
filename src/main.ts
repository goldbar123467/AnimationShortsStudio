import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import { boot } from './studio/boot';

boot().catch((e: unknown) => {
  (window as unknown as { __error: string }).__error = String((e as Error)?.stack ?? e);
  console.error(e);
  document.body.textContent = String(e);
});
