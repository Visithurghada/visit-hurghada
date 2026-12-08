import { defineConfig } from 'astro/config';

// A separate source directory keeps booking, legacy trip and editorial entrypoints out of this build.
export default defineConfig({ srcDir: './src/phase-a', outDir: './dist-phase-a' });
